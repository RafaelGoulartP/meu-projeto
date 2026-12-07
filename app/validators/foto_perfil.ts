import vine from '@vinejs/vine'
import { mensagensEmPortugues } from '#validators/mensagens'
import type { MultipartFile } from '@adonisjs/core/bodyparser'
import { fileTypeFromFile } from 'file-type'

const conteudoDeImagem = vine.createRule(async (valor: unknown, _opcoes, campo) => {
  if (!campo.isValid) return

  const arquivo = valor as MultipartFile
  let formato
  try {
    if (arquivo.tmpPath) formato = await fileTypeFromFile(arquivo.tmpPath)
  } catch {
    // Arquivos ilegíveis também devem ser rejeitados.
  }

  const extensao = arquivo.extname === 'jpeg' ? 'jpg' : arquivo.extname
  if (!formato || !['image/jpeg', 'image/png', 'image/webp'].includes(formato.mime)
    || formato.ext !== extensao) {
    campo.report('Envie uma imagem JPG, PNG ou WebP válida.', 'conteudoDeImagem', campo)
  }
})

export const fotoPerfilValidator = vine.create({
  foto: vine.file({ size: '2mb', extnames: ['jpg', 'jpeg', 'png', 'webp'] }).use(conteudoDeImagem()),
})

fotoPerfilValidator.messagesProvider = mensagensEmPortugues({
  'foto.required': 'Selecione uma foto.',
  'foto.file': 'Selecione um arquivo de imagem.',
  'foto.file.size': 'A foto deve ter no máximo 2 MB.',
  'foto.file.extname': 'A foto deve estar no formato JPG, PNG ou WebP.',
})
