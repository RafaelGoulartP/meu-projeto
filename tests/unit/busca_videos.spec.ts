import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import type { HttpContext } from '@adonisjs/core/http'
import type { ModelPaginatorContract } from '@adonisjs/lucid/types/model'
import edge from 'edge.js'
import AdminVideosController from '#controllers/admin_videos_controller'
import AdminMiddleware from '#middleware/admin_middleware'
import User from '#models/user'
import Course from '#models/course'
import Video from '#models/video'

type Dados = { videos: ModelPaginatorContract<Video>; busca: string }

async function consultar(parametros: Record<string, unknown>): Promise<Dados> {
  let resultado!: Dados
  await new AdminVideosController().index({
    request: { input: (nome: string, padrao: unknown) => parametros[nome] ?? padrao },
    view: { render: (_template: string, dados: Dados) => {
      resultado = dados
      return ''
    } },
  } as unknown as HttpContext)
  return resultado
}

test.group('Busca paginada de vídeos', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('middleware administrativo permite somente administradores', async ({ assert }) => {
    for (const usuario of [undefined, { isAdmin: false }, { isAdmin: true }]) {
      let autorizado = false
      const resultado = await new AdminMiddleware().handle({
        auth: { user: usuario },
        response: { forbidden: () => 'proibido' },
      } as unknown as HttpContext, async () => {
        autorizado = true
      })
      assert.equal(autorizado, usuario?.isAdmin === true)
      if (!autorizado) assert.equal(resultado, 'proibido')
    }
  })

  test('layout mantém a listagem de usuários e habilita o menu de vídeos', async ({ assert }) => {
    const html = await edge.createRenderer().share({
      request: { url: () => '/admin/usuarios' },
    }).render('pages/admin/index', {
      users: [], totalUsers: 0, totalAdmins: 0, totalRegularUsers: 0,
    })
    assert.include(html, 'Nenhum usuário cadastrado.')
    assert.include(html, 'href="/admin/videos"')
    assert.include(html, 'class="nav-count">0</span>')
    assert.notInclude(html, 'Em breve')
  })

  test('filtra vídeos de diferentes autores e preserva a busca entre páginas', async ({ assert }) => {
    const usuarios = await User.createMany([
      { email: 'busca-autor@example.com', password: 'senha-de-teste' },
      { email: 'busca-outro@example.com', password: 'senha-de-teste' },
    ])
    const cursos = await Course.createMany(usuarios.map((usuario) => ({
      name: 'Curso de teste', userId: usuario.id,
    })))
    const criados = await Video.createMany(Array.from({ length: 12 }, (_, indice) => ({
      name: `zz-busca HTML & CSS ${indice}`, courseId: cursos[indice % 2].id,
      userId: usuarios[indice % 2].id,
    })))
    await Video.create({ name: 'Outra aula', courseId: cursos[0].id })
    await Video.create({ name: 'zz-busca HTML & CSS sem curso' })

    const primeira = await consultar({ busca: '  zz-busca HTML & CSS  ' })
    assert.equal(primeira.busca, 'zz-busca HTML & CSS')
    assert.equal(primeira.videos.total, 12)
    assert.lengthOf(primeira.videos.all(), 10)
    assert.deepEqual(primeira.videos.all().map((video) => video.id),
      criados.slice(2).reverse().map((video) => video.id))
    assert.equal(primeira.videos.all()[0].curso.name, 'Curso de teste')
    assert.isUndefined(primeira.videos.all()[0].caminhoVideo)
    const proxima = new URL(primeira.videos.getNextPageUrl()!, 'http://localhost')
    assert.equal(proxima.pathname, '/admin/videos')
    assert.equal(proxima.searchParams.get('busca'), primeira.busca)
    assert.equal(proxima.searchParams.get('page'), '2')

    const segunda = await consultar({ busca: primeira.busca, page: 2 })
    assert.deepEqual(segunda.videos.all().map((video) => video.id),
      criados.slice(0, 2).reverse().map((video) => video.id))
    assert.isNull(segunda.videos.getNextPageUrl())
  })

  test('lista sem busca e trata páginas e termos inválidos', async ({ assert }) => {
    const usuario = await User.create({ email: 'busca-paginas@example.com', password: 'senha-de-teste' })
    const curso = await Course.create({ name: 'Curso pesquisável', userId: usuario.id })
    const video = await Video.create({ name: 'Aula pesquisável', courseId: curso.id })

    for (const page of [undefined, 'abc', 0, -1, 1.5, 'Infinity']) {
      const dados = await consultar({ page, busca: ['termo inválido'] })
      assert.equal(dados.videos.currentPage, 1)
      assert.equal(dados.busca, '')
      assert.include(dados.videos.all().map((item) => item.id), video.id)
    }
    const vazia = await consultar({ busca: 'zz-sem-resultados-busca' })
    assert.equal(vazia.videos.total, 0)
    assert.isEmpty(vazia.videos.all())
  })

  test('renderiza resultados, paginação, texto escapado e página fora do intervalo', async ({ assert }) => {
    const usuario = await User.create({ email: 'busca-tela@example.com', password: 'senha-de-teste' })
    const curso = await Course.create({ name: 'Curso da busca', userId: usuario.id })
    await Video.createMany(Array.from({ length: 11 }, () => ({
      name: 'zz-tela <script>teste</script>', courseId: curso.id,
    })))
    const renderer = edge.createRenderer().share({
      auth: { user: usuario }, request: { url: () => '/admin/videos' }, csrfField: () => '',
    })
    const dados = await consultar({ busca: 'zz-tela <script>teste</script>' })
    const html = await renderer.render('pages/admin/videos', dados)
    assert.include(html, 'Próxima')
    assert.include(html, 'Curso da busca')
    assert.include(html, 'href="/admin/videos"')
    assert.notInclude(html, 'Em breve')
    assert.include(html, 'Página 1 de 2')
    assert.notInclude(html, '<script>teste</script>')

    const fora = await consultar({ busca: dados.busca, page: 3 })
    const htmlFora = await renderer.render('pages/admin/videos', fora)
    assert.include(htmlFora, 'Não há vídeos nesta página.')
    assert.include(htmlFora, 'Voltar à primeira página')

    const vazia = await consultar({ busca: 'zz-sem-resultados-busca' })
    assert.include(await renderer.render('pages/admin/videos', vazia), 'Nenhum vídeo encontrado.')
  })
})
