export const CANAL_CURSO_CRIADO = 'meu-curso:cursos:criados'

export type CursoCriado = {
  eventId: string
  tipo: 'curso.criado'
  versao: 1
  cursoId: number
  autorId: number
  ocorridoEm: string
}
