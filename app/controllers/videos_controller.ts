import type { HttpContext } from '@adonisjs/core/http'
import Course from '#models/course'
import Video from '#models/video'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import { criarVideoValidator } from '#validators/video'
import { abrirArquivoVideo, caminhoArquivoVideo, diretorioVideos, excluirArquivoVideo, novoCaminhoVideo, prepararDiretorioVideos } from '#services/arquivos_video'
import { interpretarIntervalo, TAMANHO_MAXIMO_TRECHO_VIDEO } from '#services/intervalo_video'
import { Readable } from 'node:stream'

export default class VideosController {
  async store({ auth, params, request, response }: HttpContext) {
    const usuario = auth.getUserOrFail()
    const curso = await Course.query()
      .select('id')
      .where('id', params.cursoId)
      .where('user_id', usuario.id)
      .firstOrFail()

    const { nome, descricao, video } = await request.validateUsing(criarVideoValidator)
    const caminho = novoCaminhoVideo(video.extname!)
    const nomeArquivo = caminho.slice(7)

    await prepararDiretorioVideos()
    await video.move(diretorioVideos(), { name: nomeArquivo, overwrite: false })

    let videoCriado
    try {
      videoCriado = await Video.create({
        name: nome,
        descricao,
        caminhoVideo: caminho,
        courseId: curso.id,
        userId: usuario.id,
      })
    } catch (erro) {
      await excluirArquivoVideo(caminho).catch(() => {})
      throw erro
    }

    return response.redirect().toRoute('videos.detalhar', { cursoId: curso.id, id: videoCriado.id })
  }

  async criar({ auth, params, view }: HttpContext) {
    const usuario = auth.getUserOrFail()
    const curso = await Course.query()
      .select('id', 'name', 'caminho_capa')
      .where('id', params.cursoId)
      .where('user_id', usuario.id)
      .firstOrFail()

    return view.render('pages/videos/criar', { curso })
  }

  async stream({ auth, params, request, response }: HttpContext) {
    const usuario = auth.getUserOrFail()
    const curso = await Course.acessiveisPara(usuario.id).select('id')
      .where('id', params.cursoId).firstOrFail()
    const video = await curso.related('videos').query().select('id', 'caminho_video')
      .where('id', params.id).firstOrFail()

    if (!video.caminhoVideo) return response.status(404).send('Vídeo não encontrado.')
    let arquivo
    try {
      caminhoArquivoVideo(video.caminhoVideo)
    } catch {
      return response.status(404).send('Vídeo não encontrado.')
    }
    try {
      arquivo = await abrirArquivoVideo(video.caminhoVideo)
    } catch (erro) {
      if (['ENOENT', 'ENOTDIR', 'ELOOP'].includes((erro as NodeJS.ErrnoException).code!)) {
        return response.status(404).send('Vídeo não encontrado.')
      }
      throw erro
    }

    let tamanho: number
    try {
      const dados = await arquivo.stat()
      if (!dados.isFile()) {
        await arquivo.close()
        return response.status(404).send('Vídeo não encontrado.')
      }
      tamanho = dados.size
    } catch (erro) {
      await arquivo.close()
      throw erro
    }

    response.header('Accept-Ranges', 'bytes')
    response.header('Cache-Control', 'private, no-store')
    response.header('Content-Type', video.caminhoVideo.endsWith('.webm') ? 'video/webm' : 'video/mp4')

    const intervalo = request.method() === 'HEAD' || request.header('if-range')
      ? 'ignorar'
      : interpretarIntervalo(request.header('range'), tamanho)
    if (intervalo === 'insatisfazivel') {
      await arquivo.close()
      response.header('Content-Range', `bytes */${tamanho}`)
      return response.status(416).send('Intervalo não disponível.')
    }

    const parcial = typeof intervalo === 'object'
    const inicio = parcial ? intervalo.inicio : 0
    // Mesmo um pedido aberto (bytes=N-) recebe apenas um bloco por resposta.
    const fim = parcial
      ? Math.min(intervalo.fim, inicio + TAMANHO_MAXIMO_TRECHO_VIDEO - 1)
      : tamanho - 1
    response.status(parcial ? 206 : 200)
    response.header('Content-Length', parcial ? fim - inicio + 1 : tamanho)
    if (parcial) response.header('Content-Range', `bytes ${inicio}-${fim}/${tamanho}`)
    if (request.method() === 'HEAD' || tamanho === 0) {
      await arquivo.close()
      return response.stream(Readable.from([]))
    }

    return response.stream(arquivo.createReadStream({ start: inicio, end: fim, autoClose: true }))
  }

  async detalhar({ auth, params, view }: HttpContext) {
    const usuario = auth.getUserOrFail()
    const curso = await Course.acessiveisPara(usuario.id)
      .select('id', 'name', 'caminho_capa', 'user_id')
      .where('id', params.cursoId)
      .firstOrFail()

    const video = await curso.related('videos').query()
      .select('id', 'name', 'descricao', 'caminho_video', 'views', 'likes')
      .where('id', params.id)
      .firstOrFail()

    const responsavel = curso.userId === usuario.id
    if (!responsavel) {
      await Video.query().where('id', video.id).increment('views', 1)
      video.views++
    }

    const curtiu = responsavel ? null : await db
      .from('video_likes')
      .where('user_id', usuario.id)
      .where('video_id', video.id)
      .first()

    return view.render('pages/videos/detalhes', { curso, video, curtiu: Boolean(curtiu), responsavel })
  }

  async curtir({ auth, params, response }: HttpContext) {
    const usuario = auth.getUserOrFail()
    const curso = await Course.acessiveisPara(usuario.id)
      .select('id', 'user_id')
      .where('id', params.cursoId)
      .firstOrFail()

    const video = await curso.related('videos').query()
      .select('id')
      .where('id', params.id)
      .firstOrFail()

    if (curso.userId === usuario.id) {
      return response.forbidden('Você não pode curtir vídeos do seu próprio curso.')
    }

    await db.transaction(async (trx) => {
      const removidas = await trx
        .from('video_likes')
        .where('user_id', usuario.id)
        .where('video_id', video.id)
        .delete()

      if (Number(removidas) === 0) {
        await trx
          .table('video_likes')
          .insert({ user_id: usuario.id, video_id: video.id, created_at: new Date() })
          .onConflict(['user_id', 'video_id'])
          .ignore()
      }

      
      const [{ total }] = await trx
        .from('video_likes')
        .where('video_id', video.id)
        .count('* as total')
      await trx.from('videos').where('id', video.id).update({ likes: Number(total) })
    })

    return response.redirect().back()
  }
  async remover({ auth, params, response, session }: HttpContext) {
    const usuario = auth.getUserOrFail()

    const curso = await Course.query()
      .where('id', params.cursoId)
      .where('user_id', usuario.id)
      .firstOrFail()

    const video = await curso.related('videos').query()
      .where('id', params.id)
      .firstOrFail()

    const caminho = video.caminhoVideo
    await video.delete()

    if (caminho) {
      try {
        await excluirArquivoVideo(caminho)
      } catch (erro) {
        if ((erro as NodeJS.ErrnoException).code !== 'ENOENT') {
          logger.warn({ err: erro, videoId: video.id }, 'Não foi possível excluir o arquivo do vídeo removido.')
        }
      }
    }

    session.flash('success', 'Vídeo removido.')
    return response.redirect().toRoute('cursos.detalhar', { id: curso.id })
  }
}
