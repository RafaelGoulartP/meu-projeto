import redis from '@adonisjs/redis/services/main'
import logger from '@adonisjs/core/services/logger'
import Course from '#models/course'
import User from '#models/user'
import { notificarNovoCurso } from '#services/notificar_novo_curso'
import { validarCursoCriado } from '#validators/curso_criado'
import { CANAL_CURSO_CRIADO } from '../types/curso_criado.js'

export async function processarAvisoCurso(mensagem: string) {
  const evento = validarCursoCriado(mensagem)
  const curso = await Course.find(evento.cursoId)
  if (!curso || curso.userId !== evento.autorId) {
    logger.warn({ eventId: evento.eventId, cursoId: evento.cursoId }, 'Evento ignorado: curso ausente ou autor divergente.')
    return
  }
  const autor = await User.find(evento.autorId)
  if (!autor) {
    logger.warn({ eventId: evento.eventId }, 'Evento ignorado: autor não encontrado.')
    return
  }
  const resultado = await notificarNovoCurso(autor, curso, evento.ocorridoEm)
  logger.info({ eventId: evento.eventId, cursoId: curso.id, ...resultado }, 'Avisos do curso processados.')
  return resultado
}

export class ConsumidorAvisosCursos {
  private pendentes: Promise<void> = Promise.resolve()
  private parando = false
  private iniciou = false

  private receber = (mensagem: string) => {
    if (this.parando) return
    // Espera somente em memória: Pub/Sub não oferece persistência nem reentrega.
    this.pendentes = this.pendentes.then(async () => {
      try {
        await processarAvisoCurso(mensagem)
      } catch (erro) {
        logger.error({ err: erro }, 'Falha ao processar evento de curso; consumidor continuará ativo.')
      }
    })
  }

  async iniciar() {
    if (this.iniciou) throw new Error('Consumidor já iniciado.')
    this.iniciou = true
    const conexao = redis.connection()
    conexao.on('subscriber:close', () => {
      if (!this.parando) logger.warn('Assinatura Redis desconectada; eventos publicados nesse período podem ser perdidos.')
    })
    conexao.on('subscriber:ready', () => {
      if (!this.parando) logger.info('Conexão de assinatura Redis pronta.')
    })
    await new Promise<void>((resolve, reject) => {
      conexao.subscribe(CANAL_CURSO_CRIADO, this.receber, {
        onSubscription: () => resolve(),
        onError: (erro) => reject(erro),
      })
    })
    logger.info({ canal: CANAL_CURSO_CRIADO }, 'Consumidor de avisos conectado. Execute apenas uma instância.')
  }

  async parar() {
    this.parando = true
    if (this.iniciou) {
      try {
        await redis.connection().unsubscribe(CANAL_CURSO_CRIADO, this.receber)
      } catch (erro) {
        logger.warn({ err: erro }, 'Não foi possível cancelar a assinatura Redis durante o encerramento.')
      }
    }
    await this.pendentes
  }
}
