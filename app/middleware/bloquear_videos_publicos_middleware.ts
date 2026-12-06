import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { posix } from 'node:path'

export default class BloquearVideosPublicosMiddleware {
  async handle({ request, response }: HttpContext, next: NextFn) {
    let caminho: string
    try {
      caminho = posix.normalize(decodeURIComponent(request.url().split('?')[0]).replaceAll('\\', '/'))
    } catch {
      return response.status(400).send('URL inválida.')
    }
    if (caminho === '/videos/cursos' || caminho.startsWith('/videos/cursos/')) {
      return response.status(404).send('Arquivo não encontrado.')
    }
    return next()
  }
}
