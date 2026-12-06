import { BaseMail } from '@adonisjs/mail'
import env from '#start/env'
import type User from '#models/user'
import type Course from '#models/course'

export default class AvisoNovoCurso extends BaseMail {
  constructor(
    private aluno: User,
    private autor: User,
    private curso: Course
  ) {
    super()
  }

  prepare() {
    const nomeAutor = this.autor.fullName || 'Um autor que você acompanha'
    const link = new URL(`/explorar/cursos/${this.curso.id}`, env.get('APP_URL')).href

    this.message
      .to(this.aluno.email)
      .subject(`Novo curso de ${nomeAutor}`)
      .text(
        `Olá, ${this.aluno.fullName || 'aluno'}!\n\n` +
        `${nomeAutor} publicou um novo curso: "${this.curso.name}".\n\n` +
        'Você está recebendo este aviso porque já está inscrito em um curso desse autor.\n\n' +
        `Conheça o novo curso: ${link}`
      )
  }
}
