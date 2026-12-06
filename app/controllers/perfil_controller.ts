import type { HttpContext } from '@adonisjs/core/http'
import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import { randomUUID } from 'node:crypto'
import { unlink } from 'node:fs/promises'
import { fotoPerfilValidator } from '#validators/foto_perfil'
import { atualizarNomeValidator } from '#validators/perfil'

export default class PerfilController {
  async index({ auth, view }: HttpContext) {
    const usuario = auth.getUserOrFail()
    return view.render('pages/perfil/index', { usuario })
  }

  async editar({ auth, view }: HttpContext) {
    const usuario = auth.getUserOrFail()
    return view.render('pages/perfil/editar', { usuario })
  }

  async atualizarNome({ auth, request, response, session }: HttpContext) {
    const usuario = auth.getUserOrFail()
    const { fullName } = await request.validateUsing(atualizarNomeValidator)
    usuario.fullName = fullName
    await usuario.save()
    session.flash('success', 'Nome atualizado.')
    return response.redirect().toRoute('perfil.index')
  }

  async salvarFoto({ auth, request, response, session }: HttpContext) {
    const usuario = auth.getUserOrFail()
    const { foto } = await request.validateUsing(fotoPerfilValidator)
    const nomeArquivo = `${randomUUID()}.${foto.extname}`
    const caminhoNovo = `/imagens/usuarios/${nomeArquivo}`
    const caminhoAnterior = usuario.caminhoFoto

    await foto.move(app.publicPath('imagens/usuarios'), { name: nomeArquivo, overwrite: false })
    if (foto.state !== 'moved') {
      session.flash('error', 'Não foi possível salvar a foto. Tente novamente.')
      return response.redirect().toRoute('perfil.editar')
    }

    try {
      usuario.caminhoFoto = caminhoNovo
      await usuario.save()
    } catch (erro) {
      await this.excluirArquivo(caminhoNovo)
      throw erro
    }

    await this.excluirArquivo(caminhoAnterior)
    session.flash('success', 'Foto de perfil atualizada.')
    return response.redirect().toRoute('perfil.index')
  }

  async removerFoto({ auth, response, session }: HttpContext) {
    const usuario = auth.getUserOrFail()
    const caminhoAnterior = usuario.caminhoFoto
    usuario.caminhoFoto = null
    await usuario.save()
    await this.excluirArquivo(caminhoAnterior)
    session.flash('success', 'Foto de perfil removida.')
    return response.redirect().toRoute('perfil.index')
  }

  private async excluirArquivo(caminho: string | null) {
    if (!caminho || !/^\/imagens\/usuarios\/[a-f0-9-]+\.(jpg|jpeg|png|webp)$/.test(caminho)) return
    try {
      await unlink(app.publicPath(caminho.slice(1)))
    } catch (erro) {
      if ((erro as NodeJS.ErrnoException).code !== 'ENOENT') {
        logger.warn({ err: erro }, 'Não foi possível excluir uma foto de perfil antiga.')
      }
    }
  }
}
