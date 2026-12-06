import { constants } from 'node:fs'
import { copyFile, unlink } from 'node:fs/promises'
import Video from '#models/video'
import { caminhoArquivoVideo, novoCaminhoVideo, prepararDiretorioVideos, videoExemplo } from '#services/arquivos_video'

export async function salvarVideoExemplo(
  identificacao: { courseId: number; name: string },
  dados: { userId: number; descricao: string }
) {
  const video = await Video.firstOrNew(identificacao)
  video.merge(dados)

  // Reexecutar um seeder preserva o arquivo próprio já atribuído à aula.
  if (video.caminhoVideo) {
    caminhoArquivoVideo(video.caminhoVideo)
    await video.save()
    return video
  }

  const caminho = novoCaminhoVideo('mp4')
  const destino = caminhoArquivoVideo(caminho)
  await prepararDiretorioVideos()
  await copyFile(videoExemplo(), destino, constants.COPYFILE_EXCL)
  try {
    video.caminhoVideo = caminho
    await video.save()
    return video
  } catch (erro) {
    await unlink(destino).catch(() => {})
    throw erro
  }
}
