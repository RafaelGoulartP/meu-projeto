import { BaseCommand } from '@adonisjs/core/ace'
import { ConsumidorAvisosCursos } from '#services/consumidor_avisos_cursos'

export default class ConsumirAvisosCursos extends BaseCommand {
  static commandName = 'cursos:consumir-avisos'
  static description = 'Escuta eventos de cursos no Redis Pub/Sub e envia os avisos por e-mail'
  static options = { startApp: true, staysAlive: true }

  private consumidor = new ConsumidorAvisosCursos()

  prepare() {
    this.app.terminating(async () => {
      this.logger.info('Encerrando assinatura e aguardando os avisos recebidos...')
      await this.consumidor.parar()
    })
    if (!this.app.managedByPm2) this.app.listen('SIGINT', () => this.terminate())
  }

  async run() {
    try {
      await this.consumidor.iniciar()
    } catch (erro) {
      this.logger.error(erro instanceof Error ? erro : String(erro))
      this.exitCode = 1
      await this.terminate()
    }
  }
}
