import vine from '@vinejs/vine'
import { mensagensEmPortugues } from '#validators/mensagens'

export const atualizarNomeValidator = vine.create({
  fullName: vine.string().trim().minLength(2).maxLength(255),
})

atualizarNomeValidator.messagesProvider = mensagensEmPortugues({
  'fullName.required': 'Informe seu nome.',
  'fullName.string': 'Informe um nome válido.',
  'fullName.minLength': 'O nome precisa ter pelo menos 2 caracteres.',
  'fullName.maxLength': 'O nome pode ter no máximo 255 caracteres.',
})
