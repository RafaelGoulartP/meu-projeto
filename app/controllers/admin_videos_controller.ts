import type { HttpContext } from '@adonisjs/core/http'
import Video from '#models/video'

export default class AdminVideosController {
  async index({ request, view }: HttpContext) {
    const termo = request.input('busca', '')
    const busca = typeof termo === 'string' ? termo.trim().slice(0, 100) : ''
    const paginaInformada = Number(request.input('page', 1))
    const pagina = Number.isSafeInteger(paginaInformada) && paginaInformada > 0
      ? paginaInformada
      : 1

    const videos = await Video.query()
      .select('id', 'name', 'descricao', 'course_id')
      .whereHas('curso', () => {})
      .preload('curso', (consulta) => consulta.select('id', 'name'))
      .if(busca.length > 0, (consulta) => consulta.where('name', 'like', `%${busca}%`))
      .orderBy('id', 'desc')
      .paginate(pagina, 10)

    videos.baseUrl('/admin/videos')
    videos.queryString(busca ? { busca } : {})

    return view.render('pages/admin/videos', { videos, busca })
  }
}
