import { SimpleMessagesProvider } from '@vinejs/vine'
import type { ValidationMessages } from '@vinejs/vine/types'

export function mensagensEmPortugues(mensagens: ValidationMessages = {}) {
  return new SimpleMessagesProvider({
    'required': 'Informe {{ field }}.',
    'string': 'O campo {{ field }} deve ser um texto válido.',
    'email': 'Informe um endereço de e-mail válido.',
    'minLength': 'O campo {{ field }} deve ter pelo menos {{ min }} caracteres.',
    'maxLength': 'O campo {{ field }} deve ter no máximo {{ max }} caracteres.',
    'sameAs': 'O campo {{ field }} não confere.',
    'database.unique': 'O valor informado para {{ field }} já está em uso.',
    'database.exists': 'O registro informado em {{ field }} não foi encontrado.',
    'file': 'Selecione um arquivo válido para {{ field }}.',
    'file.size': 'O arquivo enviado em {{ field }} excede o tamanho permitido.',
    'file.extname': 'O formato do arquivo enviado em {{ field }} não é permitido.',
    ...mensagens,
  }, {
    fullName: 'nome', email: 'e-mail', password: 'senha', passwordConfirmation: 'confirmação de senha',
    nome: 'nome', descricao: 'descrição', capa: 'capa', video: 'vídeo', foto: 'foto',
  })
}
