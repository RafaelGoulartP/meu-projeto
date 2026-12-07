import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { posix } from 'node:path'

export default class CapasSvgMiddleware {
  async handle({ request, response }: HttpContext, next: NextFn) {
    const caminho = posix.normalize(decodeURIComponent(request.url().split('?')[0]).replaceAll('\\', '/'))
    if (/^\/imagens\/cursos\/[^/]+\.svg$/i.test(caminho)) {
      // Permite exibir a capa, mas impede scripts e recursos externos se o SVG for aberto diretamente.
      response.header('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'")
      response.header('X-Content-Type-Options', 'nosniff')
    }
    return next()
  }
}
