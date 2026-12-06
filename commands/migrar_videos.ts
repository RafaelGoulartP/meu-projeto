import { BaseCommand } from '@adonisjs/core/ace'
import { migrarArquivosVideo } from '#services/migrar_arquivos_video'

export default class MigrarVideos extends BaseCommand {
  static commandName = 'videos:migrar-arquivos'
  static description = 'Transfere os vídeos públicos para o armazenamento privado'
  static options = { startApp: true }

  async run() {
    const quantidade = await migrarArquivosVideo()
    this.logger.success(`${quantidade} vídeo(s) transferido(s) para storage/videos.`)
  }
}
