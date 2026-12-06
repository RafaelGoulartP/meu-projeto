import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { randomUUID } from 'node:crypto'
import { readFile, rm, copyFile, mkdir } from 'node:fs/promises'
import User from '#models/user'
import Course from '#models/course'
import Video from '#models/video'
import { salvarVideoExemplo } from '#database/helpers/video_exemplo'
import { caminhoArquivoVideo, videoExemplo } from '#services/arquivos_video'
import SepararArquivos from '../../database/migrations/1796500000001_tornar_caminho_video_unico.js'

test.group('Arquivo exclusivo por vídeo', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('banco impede caminhos repetidos na criação e na atualização', async ({ assert }) => {
    const caminho = `videos/${randomUUID()}.mp4`
    const primeiro = await Video.create({ name: 'Primeiro vídeo', caminhoVideo: caminho })
    await assert.rejects(() => Video.create({ name: 'Segundo vídeo', caminhoVideo: caminho }))
    const segundo = await Video.create({ name: 'Segundo vídeo' })
    await assert.rejects(() => db.from('videos').where('id', segundo.id).update({ caminho_video: caminho }))
    assert.equal((await Video.findOrFail(primeiro.id)).caminhoVideo, caminho)
    assert.isNull((await Video.findOrFail(segundo.id)).caminhoVideo)
  })

  test('seeder cria arquivos próprios e preserva o caminho ao ser reexecutado', async ({ assert }) => {
    const usuario = await User.create({ email: 'arquivo-exclusivo@example.com', password: 'senha-de-teste' })
    const curso = await Course.create({ name: 'Curso de teste', userId: usuario.id })
    const caminhos: string[] = []
    try {
      const primeiro = await salvarVideoExemplo({ courseId: curso.id, name: 'Primeira aula' }, {
        userId: usuario.id, descricao: 'Descrição da primeira aula.',
      })
      caminhos.push(primeiro.caminhoVideo!)
      const segundo = await salvarVideoExemplo({ courseId: curso.id, name: 'Segunda aula' }, {
        userId: usuario.id, descricao: 'Descrição da segunda aula.',
      })
      caminhos.push(segundo.caminhoVideo!)
      assert.notEqual(primeiro.caminhoVideo, segundo.caminhoVideo)
      const original = await readFile(videoExemplo())
      for (const caminho of caminhos) {
        assert.match(caminho, /^videos\/[a-f0-9-]+\.mp4$/)
        assert.deepEqual(await readFile(caminhoArquivoVideo(caminho)), original)
      }
      const reexecutado = await salvarVideoExemplo({ courseId: curso.id, name: 'Primeira aula' }, {
        userId: usuario.id, descricao: 'Descrição atualizada.',
      })
      assert.equal(reexecutado.id, primeiro.id)
      assert.equal(reexecutado.caminhoVideo, primeiro.caminhoVideo)
      assert.equal(reexecutado.descricao, 'Descrição atualizada.')
    } finally {
      await Promise.all(caminhos.map((caminho) => rm(caminhoArquivoVideo(caminho), { force: true })))
    }
  })

  test('migration separa registros antigos sem perder o conteúdo dos arquivos', async ({ assert }) => {
    await mkdir(app.publicPath('videos/cursos'), { recursive: true })
    await copyFile(videoExemplo(), app.publicPath('videos/cursos/demonstracao.mp4'))
    // A transação do teste restaura o índice original ao terminar.
    await db.connection().schema.alterTable('videos', (table) => {
      table.dropUnique(['caminho_video'], 'videos_caminho_video_unique')
    })
    const videos = await Video.createMany([
      { name: 'Antigo A', caminhoVideo: '/videos/cursos/demonstracao.mp4' },
      { name: 'Antigo B', caminhoVideo: '/videos/cursos/demonstracao.mp4' },
    ])
    const caminhos: string[] = []
    try {
      await new SepararArquivos(db.connection(), 'teste-separar-videos').execUp()
      const original = await readFile(app.publicPath('videos/cursos/demonstracao.mp4'))
      for (const video of videos) {
        await video.refresh()
        caminhos.push(video.caminhoVideo!)
        assert.notEqual(video.caminhoVideo, '/videos/cursos/demonstracao.mp4')
        assert.deepEqual(await readFile(app.publicPath(video.caminhoVideo!.slice(1))), original)
      }
      assert.notEqual(caminhos[0], caminhos[1])
      await assert.rejects(() => Video.create({ name: 'Duplicado', caminhoVideo: caminhos[0] }))
    } finally {
      await rm(app.publicPath('videos/cursos/demonstracao.mp4'), { force: true })
      await Promise.all(caminhos.map((caminho) => rm(app.publicPath(caminho.slice(1)), { force: true })))
    }
  })
})
