import redis from '@adonisjs/redis/services/main'
import logger from '@adonisjs/core/services/logger'
import { randomUUID } from 'node:crypto'
import type Course from '#models/course'
import { CANAL_CURSO_CRIADO, type CursoCriado } from '../types/curso_criado.js'

export async function publicarCursoCriado(curso: Course) {
  if (!curso.userId) throw new Error('O curso precisa de um autor para ser publicado.')
  const evento: CursoCriado = {
    eventId: randomUUID(), tipo: 'curso.criado', versao: 1,
    cursoId: curso.id, autorId: curso.userId, ocorridoEm: new Date().toISOString(),
  }
  const assinantes = await redis.publish(CANAL_CURSO_CRIADO, JSON.stringify(evento))
  if (assinantes === 0) {
    logger.warn({ eventId: evento.eventId, cursoId: curso.id },
      'Curso criado sem consumidor conectado; o Pub/Sub não guarda o aviso para envio posterior.')
  } else {
    logger.info({ eventId: evento.eventId, cursoId: curso.id, assinantes }, 'Evento de curso criado publicado.')
  }
  return { evento, assinantes }
}
