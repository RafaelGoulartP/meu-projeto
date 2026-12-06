import { BaseSchema } from '@adonisjs/lucid/schema'
import app from '@adonisjs/core/services/app'
import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, unlink } from 'node:fs/promises'
import { extname } from 'node:path'

export default class extends BaseSchema {
  async up() {
    this.defer(async (db) => {
      const copias: string[] = []
      try {
        const compartilhados = await db.from('videos')
          .select('caminho_video')
          .whereNotNull('caminho_video')
          .groupBy('caminho_video')
          .havingRaw('count(*) > 1')

        for (const { caminho_video: caminho } of compartilhados) {
          if (!/^\/videos\/cursos\/[^/]+\.(mp4|webm)$/.test(caminho)) {
            throw new Error(`Não é possível separar o arquivo compartilhado: ${caminho}`)
          }
          const videos = await db.from('videos').select('id').where('caminho_video', caminho)
          for (const video of videos) {
            const novoCaminho = `/videos/cursos/${randomUUID()}${extname(caminho)}`
            const destino = app.publicPath(novoCaminho.slice(1))
            await copyFile(app.publicPath(caminho.slice(1)), destino, constants.COPYFILE_EXCL)
            copias.push(destino)
            await db.from('videos').where('id', video.id).update({ caminho_video: novoCaminho })
          }
        }

        await db.schema.alterTable('videos', (table) => {
          table.unique(['caminho_video'], 'videos_caminho_video_unique')
        })
      } catch (erro) {
        // O banco reverte a transação; as cópias também precisam ser desfeitas.
        await Promise.all(copias.map((caminho) => unlink(caminho).catch(() => {})))
        throw erro
      }
    })
  }

  async down() {
    this.schema.alterTable('videos', (table) => {
      table.dropUnique(['caminho_video'], 'videos_caminho_video_unique')
    })
  }
}
