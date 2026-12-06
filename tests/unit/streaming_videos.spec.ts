import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import app from '@adonisjs/core/services/app'
import { randomUUID, createHash } from 'node:crypto'
import { mkdir, writeFile, readFile, rm, copyFile } from 'node:fs/promises'
import { interpretarIntervalo } from '#services/intervalo_video'
import { caminhoArquivoVideo, prepararDiretorioVideos } from '#services/arquivos_video'
import { migrarArquivosVideo } from '#services/migrar_arquivos_video'
import Video from '#models/video'

test.group('Intervalos HTTP de vídeo', () => {
  test('interpreta intervalos fechados, abertos e sufixos e limita o final ao tamanho', ({ assert }) => {
    for (const [entrada, inicio, fim] of [
      ['bytes=0-9', 0, 9], ['bytes=10-', 10, 99], ['bytes=-10', 90, 99],
      ['bytes=90-999', 90, 99], ['bytes=-999', 0, 99],
      ['bytes=0-999999999999999999999999', 0, 99],
    ] as const) {
      assert.deepEqual(interpretarIntervalo(entrada, 100), { inicio, fim })
    }
  })

  test('distingue intervalos insatisfazíveis de cabeçalhos ignorados', ({ assert }) => {
    for (const entrada of ['bytes=100-', 'bytes=100-110', 'bytes=-0', 'bytes=999999999999999999999999-']) {
      assert.equal(interpretarIntervalo(entrada, 100), 'insatisfazivel')
    }
    assert.equal(interpretarIntervalo('bytes=0-', 0), 'insatisfazivel')
    for (const entrada of [undefined, '', 'bytes=-', 'items=0-10', 'bytes=20-10', 'bytes=a-b', 'bytes=0-1,4-5']) {
      assert.equal(interpretarIntervalo(entrada, 100), 'ignorar')
    }
  })
})

test.group('Transferência para armazenamento privado', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  const conteudo = Buffer.from('conteúdo de teste da transferência')
  const diario = app.makePath('storage/migracao-videos.json')

  test('transfere com integridade, remove o público e permite reexecução', async ({ assert }) => {
    const nome = `${randomUUID()}.mp4`
    const origem = app.publicPath(`videos/cursos/${nome}`)
    const destino = caminhoArquivoVideo(`videos/${nome}`)
    await mkdir(app.publicPath('videos/cursos'), { recursive: true })
    await writeFile(origem, conteudo)
    const video = await Video.create({ name: 'Vídeo legado', caminhoVideo: `/videos/cursos/${nome}` })
    try {
      assert.equal(await migrarArquivosVideo(), 1)
      await video.refresh()
      assert.equal(video.caminhoVideo, `videos/${nome}`)
      assert.deepEqual(await readFile(destino), conteudo)
      await assert.rejects(() => readFile(origem))
      assert.equal(await migrarArquivosVideo(), 0)
    } finally {
      await Promise.all([origem, destino, diario].map((arquivo) => rm(arquivo, { force: true })))
    }
  })

  test('retoma após cópia e após commit sem precisar da origem já removida', async ({ assert }) => {
    await prepararDiretorioVideos()
    const nome = `${randomUUID()}.mp4`
    const anterior = `/videos/cursos/${nome}`
    const novo = `videos/${nome}`
    const origem = app.publicPath(anterior.slice(1))
    const destino = caminhoArquivoVideo(novo)
    await mkdir(app.publicPath('videos/cursos'), { recursive: true })
    await writeFile(origem, conteudo)
    await copyFile(origem, destino)
    const video = await Video.create({ name: 'Transferência interrompida', caminhoVideo: anterior })
    const transferencia = [{ id: video.id, anterior, novo, hash: createHash('sha256').update(conteudo).digest('hex') }]
    try {
      await writeFile(diario, JSON.stringify(transferencia))
      assert.equal(await migrarArquivosVideo(), 1)
      assert.equal((await Video.findOrFail(video.id)).caminhoVideo, novo)
      // Simula interrupção após atualizar o banco e remover a origem.
      await writeFile(diario, JSON.stringify(transferencia))
      assert.equal(await migrarArquivosVideo(), 1)
      assert.deepEqual(await readFile(destino), conteudo)
    } finally {
      await Promise.all([origem, destino, diario].map((arquivo) => rm(arquivo, { force: true })))
    }
  })

  test('não altera o banco nem apaga a origem se houver conflito no destino', async ({ assert }) => {
    await prepararDiretorioVideos()
    const nome = `${randomUUID()}.mp4`
    const anterior = `/videos/cursos/${nome}`
    const origem = app.publicPath(anterior.slice(1))
    const destino = caminhoArquivoVideo(`videos/${nome}`)
    await mkdir(app.publicPath('videos/cursos'), { recursive: true })
    await writeFile(origem, conteudo)
    await writeFile(destino, 'conteúdo diferente')
    const video = await Video.create({ name: 'Conflito', caminhoVideo: anterior })
    try {
      await assert.rejects(() => migrarArquivosVideo())
      assert.equal((await Video.findOrFail(video.id)).caminhoVideo, anterior)
      assert.deepEqual(await readFile(origem), conteudo)
      assert.equal(await readFile(destino, 'utf8'), 'conteúdo diferente')
    } finally {
      await Promise.all([origem, destino, diario].map((arquivo) => rm(arquivo, { force: true })))
    }
  })
})
