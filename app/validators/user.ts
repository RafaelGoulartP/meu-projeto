import vine from '@vinejs/vine'
import { mensagensEmPortugues } from '#validators/mensagens'

/**
 * Shared rules for email and password.
 */
const email = () => vine.string().email().maxLength(254)
const password = () => vine.string().minLength(8).maxLength(32)

/**
 * Validator to use when performing self-signup
 */
export const signupValidator = vine.create({
  fullName: vine.string().nullable(),
  email: email().unique({ table: 'users', column: 'email' }),
  password: password(),
  passwordConfirmation: password().sameAs('password'),
})

/**
 * Validator to use before validating user credentials
 * during login
 */
export const loginValidator = vine.create({
  email: email(),
  password: vine.string(),
})

const mensagens = mensagensEmPortugues({
  'email.required': 'Informe seu e-mail.',
  'email.database.unique': 'Este endereço de e-mail já está cadastrado.',
  'email.maxLength': 'O e-mail pode ter no máximo 254 caracteres.',
  'password.required': 'Informe sua senha.',
  'password.minLength': 'A senha precisa ter pelo menos 8 caracteres.',
  'password.maxLength': 'A senha pode ter no máximo 32 caracteres.',
  'passwordConfirmation.required': 'Confirme sua senha.',
  'passwordConfirmation.minLength': 'A confirmação de senha precisa ter pelo menos 8 caracteres.',
  'passwordConfirmation.maxLength': 'A confirmação de senha pode ter no máximo 32 caracteres.',
  'passwordConfirmation.sameAs': 'A confirmação de senha não confere com a senha informada.',
})

signupValidator.messagesProvider = mensagens
loginValidator.messagesProvider = mensagens
