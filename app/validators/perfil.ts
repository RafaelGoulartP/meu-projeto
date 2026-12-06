import vine, { SimpleMessagesProvider } from '@vinejs/vine'

export const atualizarNomeValidator = vine.create({
  fullName: vine.string().trim().minLength(2).maxLength(255),
})

atualizarNomeValidator.messagesProvider = new SimpleMessagesProvider({
  'fullName.required': 'Informe seu nome.',
  'fullName.string': 'Informe um nome válido.',
  'fullName.minLength': 'O nome precisa ter pelo menos 2 caracteres.',
  'fullName.maxLength': 'O nome pode ter no máximo 255 caracteres.',
})
