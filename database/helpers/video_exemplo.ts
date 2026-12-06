import app from '@adonisjs/core/services/app'
import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, unlink } from 'node:fs/promises'
import Video from '#models/video'

export async function salvarVideoExemplo(
  identificacao: { courseId: number; name: string },
  dados: { userId: number; descricao: string }
) {
  const video = await Video.firstOrNew(identificacao)
  video.merge(dados)

  // Reexecutar um seeder preserva o arquivo próprio já atribuído à aula.
  if (video.caminhoVideo && video.caminhoVideo !== '/videos/cursos/demonstracao.mp4') {
    await video.save()
    return video
  }

  const caminho = `/videos/cursos/${randomUUID()}.mp4`
  const destino = app.publicPath(caminho.slice(1))
  await copyFile(app.publicPath('videos/cursos/demonstracao.mp4'), destino, constants.COPYFILE_EXCL)
  try {
    video.caminhoVideo = caminho
    await video.save()
    return video
  } catch (erro) {
    await unlink(destino).catch(() => {})
    throw erro
  }
}
