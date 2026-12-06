/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import router from '@adonisjs/core/services/router'

router
  .get('/', ({ auth, response }) => {
    if (!auth.isAuthenticated) return response.redirect().toRoute('session.create')
    return response.redirect().toRoute(auth.user?.isAdmin ? 'admin.index' : 'dashboard')
  })
  .as('home')


router
  .group(() => {
    router.get('signup', [controllers.NewAccount, 'create'])
    router.post('signup', [controllers.NewAccount, 'store'])

    router.get('login', [controllers.Session, 'create'])
    router.post('login', [controllers.Session, 'store'])
  })
  .use(middleware.guest())

router
  .group(() => {
    router.get('/dashboard', [controllers.Inscricoes, 'index']).as('dashboard')
    router.get('/perfil', [controllers.Perfil, 'index']).as('perfil.index')
    router.get('/perfil/editar', [controllers.Perfil, 'editar']).as('perfil.editar')
    router.post('/perfil/nome', [controllers.Perfil, 'atualizarNome']).as('perfil.nome.salvar')
    router.post('/perfil/foto', [controllers.Perfil, 'salvarFoto']).as('perfil.foto.salvar')
    router.post('/perfil/foto/remover', [controllers.Perfil, 'removerFoto']).as('perfil.foto.remover')
    router.get('/explorar/cursos/:cursoId', [controllers.Inscricoes, 'detalhar']).as('inscricoes.detalhar')
    router.post('/cursos/:cursoId/inscricoes', [controllers.Inscricoes, 'store']).as('inscricoes.salvar')
    router.post('logout', [controllers.Session, 'destroy'])
    router.get('/meusCursos', [controllers.Cursos, 'index']).as('meusCursos')
    router.on('/cursos/criar').render('pages/cursos/criar').as('cursos.criar')
    router.get('/cursos/:id', [controllers.Cursos, 'detalhar']).as('cursos.detalhar')
    router
      .get('/cursos/:cursoId/videos/criar', [controllers.Videos, 'criar'])
      .as('videos.criar')
    router.post('/cursos/:cursoId/videos', [controllers.Videos, 'store']).as('videos.salvar')
    router.get('/cursos/:cursoId/videos/:id/stream', [controllers.Videos, 'stream']).as('videos.stream')
    router
      .get('/cursos/:cursoId/videos/:id', [controllers.Videos, 'detalhar'])
      .as('videos.detalhar')
    router
      .post('/cursos/:cursoId/videos/:id/curtir', [controllers.Videos, 'curtir'])
      .as('videos.curtir')
    router.post('/cursos', [controllers.Cursos, 'store']).as('cursos.salvar')
  })
  .use(middleware.auth())



router
  .group(() => {
    router
      .get('/', ({ response }) => {
        return response.redirect().toRoute('admin.users.index')
      })
      .as('index')

    router
      .get('/usuarios', [controllers.AdminUsers, 'index'])
      .as('users.index')

    router.get('/videos', [controllers.AdminVideos, 'index']).as('videos.index')
  })
  .prefix('/admin')
  .as('admin')
  .use([middleware.auth(), middleware.admin()])

router
  .delete('/cursos/:cursoId/videos/:id', [controllers.Videos, 'remover'])
  .as('videos.remover')
  .use(middleware.auth())
