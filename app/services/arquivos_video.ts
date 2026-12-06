import app from '@adonisjs/core/services/app'
import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { mkdir, open, unlink } from 'node:fs/promises'

const nomeValido = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(mp4|webm)$/

export function diretorioVideos() {
  return app.makePath('storage/videos')
}

export async function prepararDiretorioVideos() {
  await mkdir(diretorioVideos(), { recursive: true })
}

export function novoCaminhoVideo(extensao: string) {
  if (!['mp4', 'webm'].includes(extensao)) throw new Error('Formato de vídeo inválido.')
  return `videos/${randomUUID()}.${extensao}`
}

export function caminhoArquivoVideo(caminho: string) {
  const nome = caminho.startsWith('videos/') ? caminho.slice(7) : ''
  if (!nomeValido.test(nome)) throw new Error('Caminho de vídeo inválido.')
  return app.makePath('storage', caminho)
}

export async function abrirArquivoVideo(caminho: string) {
  // Não permite seguir um link simbólico no lugar de um vídeo.
  return open(caminhoArquivoVideo(caminho), constants.O_RDONLY | constants.O_NOFOLLOW)
}

export async function excluirArquivoVideo(caminho: string) {
  try {
    await unlink(caminhoArquivoVideo(caminho))
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== 'ENOENT') throw erro
  }
}

export function videoExemplo() {
  return app.makePath('resources/videos/demonstracao.mp4')
}
