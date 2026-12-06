import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { createHash, randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { copyFile, readFile, writeFile, rename, unlink } from 'node:fs/promises'
import { caminhoArquivoVideo, prepararDiretorioVideos } from '#services/arquivos_video'

type Transferencia = { id: number; anterior: string; novo: string; hash: string }

async function hashArquivo(caminho: string) {
  const hash = createHash('sha256')
  for await (const trecho of createReadStream(caminho)) hash.update(trecho)
  return hash.digest('hex')
}

function origem(caminho: string) {
  if (!/^\/videos\/cursos\/(?:[a-f0-9-]+|demonstracao)\.(mp4|webm)$/.test(caminho)) {
    throw new Error(`Caminho público de vídeo inválido: ${caminho}`)
  }
  return app.publicPath(caminho.slice(1))
}

export async function migrarArquivosVideo() {
  await prepararDiretorioVideos()
  const diario = app.makePath('storage/migracao-videos.json')
  let transferencias: Transferencia[]
  try {
    transferencias = JSON.parse(await readFile(diario, 'utf8'))
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== 'ENOENT') throw erro
    const videos = await db.from('videos').select('id', 'caminho_video')
      .where('caminho_video', 'like', '/videos/cursos/%')
    transferencias = []
    for (const video of videos) {
      const anterior = video.caminho_video as string
      const nome = anterior.split('/').pop()!
      const novo = `videos/${nome === 'demonstracao.mp4' ? `${randomUUID()}.mp4` : nome}`
      caminhoArquivoVideo(novo)
      transferencias.push({ id: video.id, anterior, novo, hash: await hashArquivo(origem(anterior)) })
    }
    if (!transferencias.length) return 0
    await writeFile(`${diario}.tmp`, JSON.stringify(transferencias, null, 2))
    await rename(`${diario}.tmp`, diario)
  }

  // O diário permite retomar após uma interrupção, inclusive depois do commit no banco.
  for (const item of transferencias) {
    const destino = caminhoArquivoVideo(item.novo)
    try {
      if (await hashArquivo(destino) !== item.hash) throw new Error(`Arquivo de destino diferente para o vídeo ${item.id}.`)
      continue
    } catch (erro) {
      if ((erro as NodeJS.ErrnoException).code !== 'ENOENT') throw erro
    }
    const temporario = `${destino}.migrando`
    await copyFile(origem(item.anterior), temporario)
    if (await hashArquivo(temporario) !== item.hash) {
      throw new Error(`A cópia do vídeo ${item.id} não confere com o arquivo original.`)
    }
    await rename(temporario, destino)
  }

  await db.transaction(async (trx) => {
    for (const item of transferencias) {
      const video = await trx.from('videos').where('id', item.id).first()
      if (!video) continue
      if (video.caminho_video !== item.anterior && video.caminho_video !== item.novo) {
        throw new Error(`O caminho do vídeo ${item.id} foi alterado durante a transferência.`)
      }
      await trx.from('videos').where('id', item.id).update({ caminho_video: item.novo })
    }
  })

  for (const item of transferencias) {
    try {
      const arquivo = origem(item.anterior)
      if (await hashArquivo(arquivo) !== item.hash) throw new Error('Arquivo público alterado durante a transferência.')
      await unlink(arquivo)
    } catch (erro) {
      if ((erro as NodeJS.ErrnoException).code !== 'ENOENT') throw erro
    }
  }
  await unlink(diario)
  return transferencias.length
}
