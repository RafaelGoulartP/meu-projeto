import mail from '@adonisjs/mail/services/main'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import User from '#models/user'
import type Course from '#models/course'
import AvisoNovoCurso from '#mails/aviso_novo_curso'
import { DateTime } from 'luxon'

export async function notificarNovoCurso(autor: User, curso: Course, ocorridoEm: string) {
  if (curso.userId !== autor.id) throw new Error('O curso não pertence ao autor informado.')
  const instante = DateTime.fromISO(ocorridoEm, { setZone: true }).toUTC()
  if (!instante.isValid) throw new Error('Instante do evento inválido.')
  const limiteInscricao = instante.toSQL({ includeOffset: false })!

  // A consulta externa por usuário evita duplicar quem possui várias inscrições.
  const alunos = await User.query()
    .select('id', 'full_name', 'email')
    .whereNot('id', autor.id)
    .whereIn('id', db.from('enrollments')
      .join('courses', 'courses.id', 'enrollments.course_id')
      .where('courses.user_id', autor.id)
      .where('courses.id', '<', curso.id)
      .where('enrollments.created_at', '<=', limiteInscricao)
      .select('enrollments.user_id'))

  let enviados = 0
  let falharam = 0
  for (const aluno of alunos) {
    try {
      await mail.send(new AvisoNovoCurso(aluno, autor, curso))
      enviados++
    } catch (erro) {
      falharam++
      logger.error({ err: erro, alunoId: aluno.id, cursoId: curso.id },
        'Não foi possível enviar o aviso de novo curso.')
    }
  }
  return { enviados, falharam }
}
