import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { request, chromium, type APIRequestContext } from 'playwright'
import { copyFile, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { caminhoArquivoVideo, novoCaminhoVideo, prepararDiretorioVideos, videoExemplo } from '#services/arquivos_video'
import User from '#models/user'
import Course from '#models/course'
import Video from '#models/video'

const baseURL = () => `http://127.0.0.1:${process.env.PORT || 3333}`
const senha = 'Streaming123!'

async function entrar(cliente: APIRequestContext, usuario: User) {
  const html = await (await cliente.get('/login')).text()
  const token = /name=['"]_csrf['"] value=['"]([^'"]+)/.exec(html)![1]
  const resposta = await cliente.post('/login', {
    form: { email: usuario.email, password: senha, _csrf: token }, maxRedirects: 0,
  })
  if (resposta.status() !== 302) throw new Error(`Login falhou: ${resposta.status()}`)
}

test.group('Streaming HTTP autenticado', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  const arquivos: string[] = []
  group.each.teardown(async () => {
    await Promise.all(arquivos.splice(0).map((arquivo) => rm(arquivo, { force: true })))
  })

  async function preparar(extensao = 'mp4') {
    const dono = await User.create({ email: 'stream-dono@example.com', password: senha })
    const aluno = await User.create({ email: 'stream-aluno@example.com', password: senha })
    const outro = await User.create({ email: 'stream-outro@example.com', password: senha })
    const curso = await Course.create({ name: 'Curso de streaming', userId: dono.id })
    await curso.related('inscritos').attach([aluno.id])
    const caminho = novoCaminhoVideo(extensao)
    const arquivo = caminhoArquivoVideo(caminho)
    await prepararDiretorioVideos()
    await copyFile(videoExemplo(), arquivo)
    arquivos.push(arquivo)
    const video = await Video.create({ name: 'Aula em streaming', courseId: curso.id, userId: dono.id, caminhoVideo: caminho })
    return { dono, aluno, outro, curso, video, arquivo, url: `/cursos/${curso.id}/videos/${video.id}/stream` }
  }

  test('entrega bytes corretos, metadados HTTP e intervalos sem aumentar visualizações', async ({ assert }) => {
    const { dono, video, arquivo, url } = await preparar()
    const cliente = await request.newContext({ baseURL: baseURL() })
    try {
      await entrar(cliente, dono)
      const dados = await readFile(arquivo)
      const completo = await cliente.get(url)
      assert.equal(completo.status(), 200)
      assert.deepEqual(await completo.body(), dados)
      assert.equal(completo.headers()['accept-ranges'], 'bytes')
      assert.equal(completo.headers()['content-type'], 'video/mp4')
      assert.equal(completo.headers()['cache-control'], 'private, no-store')

      for (const [range, inicio, fim] of [
        ['bytes=0-1023', 0, 1023], ['bytes=1024-', 1024, dados.length - 1],
        ['bytes=-100', dados.length - 100, dados.length - 1],
        [`bytes=${dados.length - 10}-999999999999999999`, dados.length - 10, dados.length - 1],
      ] as const) {
        const resposta = await cliente.get(url, { headers: { Range: range } })
        assert.equal(resposta.status(), 206)
        assert.equal(resposta.headers()['content-range'], `bytes ${inicio}-${fim}/${dados.length}`)
        assert.equal(resposta.headers()['content-length'], String(fim - inicio + 1))
        assert.deepEqual(await resposta.body(), dados.subarray(inicio, fim + 1))
      }
      const impossivel = await cliente.get(url, { headers: { Range: `bytes=${dados.length}-` } })
      assert.equal(impossivel.status(), 416)
      assert.equal(impossivel.headers()['content-range'], `bytes */${dados.length}`)
      for (const range of ['bytes=abc', 'bytes=0-1,4-5']) {
        assert.equal((await cliente.get(url, { headers: { Range: range } })).status(), 200)
      }
      assert.equal((await cliente.get(url, { headers: { Range: 'bytes=0-9', 'If-Range': 'outro-validador' } })).status(), 200)
      const head = await cliente.head(url, { headers: { Range: 'bytes=0-9' } })
      assert.equal(head.status(), 200)
      assert.equal(head.headers()['content-length'], String(dados.length))
      assert.equal((await head.body()).length, 0)
      assert.isUndefined(head.headers()['content-range'])
      assert.equal((await Video.findOrFail(video.id)).views, 0)
    } finally {
      await cliente.dispose()
    }
  })

  test('autoriza dono e inscrito e bloqueia visitantes, terceiros e URLs públicas', async ({ assert }) => {
    const { dono, aluno, outro, curso, video, arquivo, url } = await preparar()
    const cliente = await request.newContext({ baseURL: baseURL() })
    try {
      const visitante = await cliente.get(url, { maxRedirects: 0 })
      assert.equal(visitante.status(), 302)
      assert.equal(visitante.headers().location, '/login')
      for (const usuario of [dono, aluno, outro]) {
        await cliente.clearCookies()
        await entrar(cliente, usuario)
        assert.equal((await cliente.get(url, { headers: { Range: 'bytes=0-9' } })).status(), usuario.id === outro.id ? 404 : 206)
      }
      await cliente.clearCookies()
      await entrar(cliente, dono)
      const segundo = await Course.create({ name: 'Outro curso do dono', userId: dono.id })
      assert.equal((await cliente.get(`/cursos/${segundo.id}/videos/${video.id}/stream`)).status(), 404)
      assert.equal((await cliente.get(`/cursos/${curso.id}/videos/-1/stream`)).status(), 404)
      for (const caminho of ['/videos/cursos/demonstracao.mp4', '/videos//cursos/demonstracao.mp4', '/videos/%63ursos/demonstracao.mp4']) {
        assert.equal((await cliente.get(caminho)).status(), 404)
      }
      for (const caminho of [`/storage/${video.caminhoVideo}`, `/@fs${arquivo}`]) {
        assert.include([403, 404], (await cliente.get(caminho)).status())
      }
    } finally {
      await cliente.dispose()
    }
  })

  test('trata arquivo ausente, vazio, caminho inválido, symlink e tipo WebM', async ({ assert }) => {
    const { dono, video, arquivo, url } = await preparar('webm')
    const cliente = await request.newContext({ baseURL: baseURL() })
    try {
      await entrar(cliente, dono)
      assert.equal((await cliente.get(url, { headers: { Range: 'bytes=0-9' } })).headers()['content-type'], 'video/webm')
      await writeFile(arquivo, '')
      const vazio = await cliente.get(url)
      assert.equal(vazio.status(), 200)
      assert.equal((await vazio.body()).length, 0)
      assert.equal((await cliente.get(url, { headers: { Range: 'bytes=0-' } })).status(), 416)
      await rm(arquivo)
      assert.equal((await cliente.get(url)).status(), 404)
      await symlink(videoExemplo(), arquivo)
      assert.equal((await cliente.get(url)).status(), 404)
      video.caminhoVideo = 'videos/../../.env'
      await video.save()
      assert.equal((await cliente.get(url)).status(), 404)
      video.caminhoVideo = null
      await video.save()
      assert.equal((await cliente.get(url)).status(), 404)
    } finally {
      await cliente.dispose()
    }
  })

  test('player reproduz e avança no vídeo pelo endpoint de streaming', async ({ assert }) => {
    const { dono, curso, video } = await preparar()
    const navegador = await chromium.launch({
      headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    })
    try {
      const pagina = await navegador.newPage({ baseURL: baseURL() })
      const parciais: number[] = []
      pagina.on('response', (resposta) => {
        if (resposta.url().endsWith('/stream')) parciais.push(resposta.status())
      })
      await pagina.goto('/login')
      await pagina.locator('#email').fill(dono.email)
      await pagina.locator('#password').fill(senha)
      await Promise.all([pagina.waitForURL('**/dashboard'), pagina.getByRole('button', { name: 'Entrar', exact: true }).click()])
      await pagina.goto(`/cursos/${curso.id}/videos/${video.id}`)
      await pagina.waitForFunction("document.querySelector('video').readyState >= 1 && document.querySelector('video').duration > 0")
      await pagina.locator('video').evaluate(async (player) => {
        player.muted = true
        await player.play()
      })
      await pagina.waitForFunction("document.querySelector('video').currentTime > 0")
      await pagina.locator('video').evaluate((player) => { player.currentTime = player.duration * 0.7 })
      await pagina.waitForFunction("!document.querySelector('video').seeking && document.querySelector('video').currentTime >= document.querySelector('video').duration * 0.65")
      assert.include(parciais, 206)
      assert.equal((await Video.findOrFail(video.id)).views, 1)
    } finally {
      await navegador.close()
    }
  }).timeout(30000)
})
