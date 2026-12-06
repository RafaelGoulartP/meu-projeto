import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import app from '@adonisjs/core/services/app'
import type { HttpContext } from '@adonisjs/core/http'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import edge from 'edge.js'
import User from '#models/user'
import Course from '#models/course'
import Video from '#models/video'
import VideosController from '#controllers/videos_controller'
import { caminhoArquivoVideo, diretorioVideos } from '#services/arquivos_video'

function contexto(usuario: User, cursoId: number, id: number, mensagens: string[] = []) {
  return {
    auth: { getUserOrFail: () => usuario }, params: { cursoId, id },
    session: { flash: (_chave: string, mensagem: string) => mensagens.push(mensagem) },
    response: { redirect: () => ({ toRoute: (rota: string, params: unknown) => ({ rota, params }) }) },
  } as unknown as HttpContext
}

async function preparar() {
  const usuario = await User.create({ email: 'remover-dono@example.com', password: 'senha-de-teste' })
  const curso = await Course.create({ name: 'Curso para remover aula', userId: usuario.id })
  const caminho = `videos/${randomUUID()}.mp4`
  const arquivo = caminhoArquivoVideo(caminho)
  await mkdir(diretorioVideos(), { recursive: true })
  await writeFile(arquivo, 'arquivo exclusivo do teste de exclusão')
  const video = await Video.create({ name: 'Aula para remover', courseId: curso.id, userId: usuario.id, caminhoVideo: caminho })
  return { usuario, curso, video, arquivo }
}

test.group('Remoção de vídeo pelo dono do curso', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('remove registro e arquivo e redireciona com mensagem de sucesso', async ({ assert }) => {
    const { usuario, curso, video, arquivo } = await preparar()
    try {
      const mensagens: string[] = []
      const resultado = await new VideosController().remover(contexto(usuario, curso.id, video.id, mensagens))
      assert.isNull(await Video.find(video.id))
      await assert.rejects(() => readFile(arquivo))
      assert.deepEqual(mensagens, ['Vídeo removido.'])
      assert.deepEqual(resultado, { rota: 'cursos.detalhar', params: { id: curso.id } })
      assert.exists(await Course.find(curso.id))
    } finally {
      await rm(arquivo, { force: true })
    }
  })

  test('nega outro usuário, administrador alheio, inscrito e vídeo de outro curso', async ({ assert }) => {
    const { usuario, curso, video, arquivo } = await preparar()
    try {
      const outro = await User.create({ email: 'remover-outro@example.com', password: 'senha-de-teste' })
      const admin = await User.create({ email: 'remover-admin@example.com', password: 'senha-de-teste', isAdmin: true })
      await curso.related('inscritos').attach([outro.id])
      const segundo = await Course.create({ name: 'Segundo curso do dono', userId: usuario.id })
      for (const [pessoa, cursoId, videoId] of [
        [outro, curso.id, video.id], [admin, curso.id, video.id],
        [usuario, segundo.id, video.id], [usuario, -1, video.id], [usuario, curso.id, -1],
      ] as const) {
        try {
          await new VideosController().remover(contexto(pessoa, cursoId, videoId))
          assert.fail('Era esperado 404.')
        } catch (erro) {
          assert.propertyVal(erro, 'status', 404)
        }
      }
      assert.exists(await Video.find(video.id))
      assert.include(await readFile(arquivo, 'utf8'), 'arquivo exclusivo')
    } finally {
      await rm(arquivo, { force: true })
    }
  })

  test('permite remover vídeo sem arquivo ou cujo arquivo já não existe', async ({ assert }) => {
    const { usuario, curso, video, arquivo } = await preparar()
    try {
      await rm(arquivo)
      await new VideosController().remover(contexto(usuario, curso.id, video.id))
      assert.isNull(await Video.find(video.id))
      const semArquivo = await Video.create({ name: 'Sem arquivo', courseId: curso.id })
      await new VideosController().remover(contexto(usuario, curso.id, semArquivo.id))
      assert.isNull(await Video.find(semArquivo.id))
    } finally {
      await rm(arquivo, { force: true })
    }
  })

  test('preserva o arquivo quando a exclusão do banco falha', async ({ assert }) => {
    const { usuario, curso, video, arquivo } = await preparar()
    const excluir = Video.prototype.delete
    Video.prototype.delete = async () => { throw new Error('Falha simulada no banco') }
    try {
      await assert.rejects(() => new VideosController().remover(contexto(usuario, curso.id, video.id)))
      assert.exists(await Video.find(video.id))
      assert.include(await readFile(arquivo, 'utf8'), 'arquivo exclusivo')
    } finally {
      Video.prototype.delete = excluir
      await rm(arquivo, { force: true })
    }
  })

  test('não apaga caminhos fora da pasta e do padrão dos uploads', async ({ assert }) => {
    const { usuario, curso, video, arquivo } = await preparar()
    const protegido = app.tmpPath(`${randomUUID()}.mp4`)
    try {
      await writeFile(protegido, 'arquivo protegido')
      video.caminhoVideo = `/videos/cursos/../../../tmp/${protegido.split('/').pop()}`
      await video.save()
      await new VideosController().remover(contexto(usuario, curso.id, video.id))
      assert.isNull(await Video.find(video.id))
      assert.equal(await readFile(protegido, 'utf8'), 'arquivo protegido')
    } finally {
      await rm(arquivo, { force: true })
      await rm(protegido, { force: true })
    }
  })

  test('tela mostra formulário DELETE com CSRF apenas ao responsável e exibe sucesso', async ({ assert }) => {
    const { usuario, curso, video, arquivo } = await preparar()
    try {
      await curso.load('videos')
      const renderer = edge.createRenderer().share({
        auth: { user: usuario }, request: { url: () => `/cursos/${curso.id}` },
        csrfField: () => 'campo-csrf-teste',
        flashMessages: { has: () => true, get: () => 'Vídeo removido.' },
      })
      const dono = await renderer.render('pages/cursos/detalhes', { curso, responsavel: true, podeAssistir: true })
      assert.include(dono, `action="/cursos/${curso.id}/videos/${video.id}?_method=DELETE"`)
      assert.include(dono, 'campo-csrf-teste')
      assert.include(dono, 'data-remover-video')
      assert.include(dono, 'Vídeo removido.')
      assert.isBelow(dono.indexOf('</a>', dono.indexOf('Assistir →')), dono.indexOf('data-remover-video'))
      const aluno = await renderer.render('pages/cursos/detalhes', { curso, responsavel: false, podeAssistir: true })
      assert.notInclude(aluno, 'data-remover-video')
      assert.notInclude(aluno, '?_method=DELETE')
    } finally {
      await rm(arquivo, { force: true })
    }
  })

  test('confirmação no cliente cancela o envio quando o usuário desiste', async ({ assert }) => {
    const script = await readFile(app.makePath('resources/js/remover_video.js'), 'utf8')
    for (const confirmar of [false, true]) {
      let cancelado = false
      let mensagem = ''
      runInNewContext(script, {
        document: { querySelectorAll: () => [{
          dataset: { nomeVideo: 'Minha aula' },
          addEventListener: (_evento: string, callback: (evento: unknown) => void) => {
            callback({ preventDefault: () => { cancelado = true } })
          },
        }] },
        window: { confirm: (texto: string) => { mensagem = texto; return confirmar } },
      })
      assert.equal(cancelado, !confirmar)
      assert.include(mensagem, 'Minha aula')
    }
  })
})
