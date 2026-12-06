import Course from '#models/course'
import type { HttpContext } from '@adonisjs/core/http'
import { randomUUID } from 'node:crypto'
import { unlink } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import { criarCursoValidator } from '#validators/curso'
import { notificarNovoCurso } from '#services/notificar_novo_curso'
import logger from '@adonisjs/core/services/logger'

export default class CursosController {
  async index({ auth, view }: HttpContext) {
    const usuario = auth.getUserOrFail()

    const cursos = await Course.query()
      .select('id', 'name', 'caminho_capa', 'descricao')
      .where('user_id', usuario.id)
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')

    return view.render('pages/meusCursos', { cursos })
  }

  async detalhar({ auth, params, view }: HttpContext) {
    const usuario = auth.getUserOrFail()
    const curso = await Course.acessiveisPara(usuario.id)
      .select('id', 'name', 'descricao', 'caminho_capa', 'user_id')
      .where('id', params.id)
      .preload('responsavel', (consulta) => consulta.select('id', 'full_name'))
      .preload('videos', (consulta) => {
        consulta.select('id', 'name', 'descricao', 'course_id').orderBy('id', 'asc')
      })
      .firstOrFail()

    return view.render('pages/cursos/detalhes', {
      curso, responsavel: curso.userId === usuario.id, podeAssistir: true,
    })
  }

  async store({ auth, request, response }: HttpContext) {
    const usuario = auth.getUserOrFail()
    const { nome, descricao, capa } = await request.validateUsing(criarCursoValidator)
    const nomeArquivo = `${randomUUID()}.${capa.extname}`
    const caminhoArquivo = app.publicPath(`imagens/cursos/${nomeArquivo}`)

    await capa.move(app.publicPath('imagens/cursos'), {
      name: nomeArquivo,
      overwrite: false,
    })

    let curso: Course
    try {
      curso = await Course.create({
        name: nome,
        descricao,
        caminhoCapa: `/imagens/cursos/${nomeArquivo}`,
        userId: usuario.id,
      })
    } catch (erro) {
      // O arquivo não deve permanecer sem um curso se a gravação no banco falhar.
      await unlink(caminhoArquivo).catch(() => {})
      throw erro
    }

    try {
      await notificarNovoCurso(usuario, curso)
    } catch (erro) {
      // Falhas nas notificações não desfazem o curso nem removem sua capa.
      logger.error({ err: erro, cursoId: curso.id },
        'O curso foi criado, mas não foi possível preparar as notificações.')
    }

    return response.redirect().toRoute('meusCursos')
  }
}
