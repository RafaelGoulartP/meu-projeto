import type { CursoCriado } from '../types/curso_criado.js'

export function validarCursoCriado(mensagem: string): CursoCriado {
  if (mensagem.length > 4096) throw new Error('Evento de curso excede o tamanho permitido.')
  const dados: unknown = JSON.parse(mensagem)
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw new Error('Evento inválido.')
  const evento = dados as Record<string, unknown>
  if (evento.tipo !== 'curso.criado' || evento.versao !== 1
    || typeof evento.eventId !== 'string'
    || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(evento.eventId)
    || typeof evento.cursoId !== 'number' || !Number.isSafeInteger(evento.cursoId) || evento.cursoId <= 0
    || typeof evento.autorId !== 'number' || !Number.isSafeInteger(evento.autorId) || evento.autorId <= 0
    || typeof evento.ocorridoEm !== 'string' || !Number.isFinite(Date.parse(evento.ocorridoEm))
    || new Date(evento.ocorridoEm).toISOString() !== evento.ocorridoEm) {
    throw new Error('Campos inválidos no evento de criação de curso.')
  }
  return {
    eventId: evento.eventId, tipo: 'curso.criado', versao: 1,
    cursoId: evento.cursoId, autorId: evento.autorId, ocorridoEm: evento.ocorridoEm,
  }
}
