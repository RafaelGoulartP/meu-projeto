import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import mail from '@adonisjs/mail/services/main'
import { MultipartFileFactory } from '@adonisjs/bodyparser/factories'
import type { HttpContext } from '@adonisjs/core/http'
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import env from '#start/env'
import User from '#models/user'
import Course from '#models/course'
import CursosController from '#controllers/cursos_controller'
import AvisoNovoCurso from '#mails/aviso_novo_curso'
import { notificarNovoCurso } from '#services/notificar_novo_curso'
import { criarCursoValidator } from '#validators/curso'

let mailerFalso: ReturnType<typeof mail.fake>

async function preparar() {
  const autor = await User.create({ fullName: 'Ana Silva', email: 'aviso-autor@example.com', password: 'senha-de-teste' })
  const aluno = await User.create({ fullName: 'João Pedro', email: 'aviso-aluno@example.com', password: 'senha-de-teste' })
  const outroAluno = await User.create({ email: 'aviso-segundo@example.com', password: 'senha-de-teste' })
  const anterior = await Course.create({ name: 'Primeiro curso', userId: autor.id })
  await anterior.related('inscritos').attach([aluno.id, outroAluno.id])
  return { autor, aluno, outroAluno, anterior }
}

async function formulario(autor: User) {
  const pasta = await mkdtemp(join(tmpdir(), 'aviso-curso-'))
  const imagem = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64')
  const capa = new MultipartFileFactory().merge({
    fieldName: 'capa', clientName: 'capa.png', extname: 'png',
    type: 'image', subtype: 'png', size: imagem.length,
  }).create()
  capa.tmpPath = join(pasta, 'capa.png')
  await writeFile(capa.tmpPath, imagem)
  const ctx = {
    auth: { getUserOrFail: () => autor },
    request: { validateUsing: () => criarCursoValidator.validate({
      nome: 'Curso anunciado pelo formulário', descricao: 'Descrição do curso anunciado.', capa,
    }) },
    response: { redirect: () => ({ toRoute: (rota: string) => rota }) },
  } as unknown as HttpContext
  return { ctx, capa, pasta, imagem }
}

test.group('Aviso de novo curso por e-mail', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => { mailerFalso = mail.fake() })
  group.each.teardown(() => { mail.restore() })

  test('envia uma vez por aluno e exclui o autor e alunos de outros autores ou só do curso novo', async ({ assert }) => {
    const { autor, aluno, outroAluno, anterior } = await preparar()
    const segundo = await Course.create({ name: 'Segundo curso anterior', userId: autor.id })
    await segundo.related('inscritos').attach([aluno.id, autor.id])
    const outroAutor = await User.create({ email: 'aviso-outro-autor@example.com', password: 'senha-de-teste' })
    const semVinculo = await User.create({ email: 'aviso-sem-vinculo@example.com', password: 'senha-de-teste' })
    const outroCurso = await Course.create({ name: 'Curso de outro autor', userId: outroAutor.id })
    await outroCurso.related('inscritos').attach([semVinculo.id])
    const novo = await Course.create({ name: 'Novo curso anunciado', userId: autor.id })
    const soNovo = await User.create({ email: 'aviso-so-novo@example.com', password: 'senha-de-teste' })
    await novo.related('inscritos').attach([soNovo.id])

    const resultado = await notificarNovoCurso(autor, novo)
    assert.deepEqual(resultado, { enviados: 2, falharam: 0 })
    const mensagens = capturarEnviadas()
    mensagens.assertSentCount(AvisoNovoCurso, 2)
    mensagens.assertSent(AvisoNovoCurso, (aviso) => aviso.message.hasTo(aluno.email))
    mensagens.assertSent(AvisoNovoCurso, (aviso) => aviso.message.hasTo(outroAluno.email))
    for (const mensagem of mensagens.sent()) {
      mensagem.message.assertSubject('Novo curso de Ana Silva')
      mensagem.message.assertTextIncludes('Novo curso anunciado')
      mensagem.message.assertTextIncludes(new URL(`/explorar/cursos/${novo.id}`, env.get('APP_URL')).href)
    }
    assert.exists(await Course.find(anterior.id))
  })

  test('primeiro curso não envia mensagens e autor incorreto é rejeitado', async ({ assert }) => {
    const autor = await User.create({ email: 'aviso-primeiro@example.com', password: 'senha-de-teste' })
    const curso = await Course.create({ name: 'Primeiro curso', userId: autor.id })
    assert.deepEqual(await notificarNovoCurso(autor, curso), { enviados: 0, falharam: 0 })
    capturarEnviadas().assertNoneSent()
    const outro = await User.create({ email: 'aviso-autor-incorreto@example.com', password: 'senha-de-teste' })
    await assert.rejects(() => notificarNovoCurso(outro, curso))
    capturarEnviadas().assertNoneSent()
  })

  test('falha em um destinatário não impede o envio ao próximo', async ({ assert }) => {
    const { autor } = await preparar()
    const novo = await Course.create({ name: 'Novo curso', userId: autor.id })
    const fake = mailerFalso
    const enviar = fake.send.bind(fake)
    let tentativas = 0
    fake.send = async (...args) => {
      tentativas++
      if (tentativas === 1) throw new Error('Falha SMTP simulada')
      return enviar(...args)
    }
    assert.deepEqual(await notificarNovoCurso(autor, novo), { enviados: 1, falharam: 1 })
    assert.equal(tentativas, 2)
    fake.mails.assertSentCount(1)
  })

  test('cadastro do curso dispara o aviso e mantém a capa e o redirecionamento', async ({ assert }) => {
    const { autor } = await preparar()
    const { ctx, capa, pasta, imagem } = await formulario(autor)
    try {
      assert.equal(await new CursosController().store(ctx), 'meusCursos')
      const curso = await Course.query().where('name', 'Curso anunciado pelo formulário').firstOrFail()
      assert.equal(curso.userId, autor.id)
      assert.deepEqual(await readFile(capa.filePath!), imagem)
      capturarEnviadas().assertSentCount(AvisoNovoCurso, 2)
    } finally {
      if (capa.filePath) await rm(capa.filePath, { force: true })
      await rm(pasta, { recursive: true, force: true })
    }
  })

  test('falha de envio ou de consulta dos destinatários preserva o curso e sua capa', async ({ assert }) => {
    const { autor } = await preparar()
    const fake = mailerFalso
    fake.send = async () => { throw new Error('Servidor SMTP indisponível no teste') }
    for (const falharConsulta of [false, true]) {
      const { ctx, capa, pasta, imagem } = await formulario(autor)
      const consulta = User.query
      try {
        if (falharConsulta) User.query = () => { throw new Error('Falha simulada na consulta') }
        assert.equal(await new CursosController().store(ctx), 'meusCursos')
        const curso = await Course.query().where('caminho_capa', `/imagens/cursos/${capa.fileName}`).firstOrFail()
        assert.equal(curso.userId, autor.id)
        assert.deepEqual(await readFile(capa.filePath!), imagem)
      } finally {
        User.query = consulta
        if (capa.filePath) await rm(capa.filePath, { force: true })
        await rm(pasta, { recursive: true, force: true })
      }
    }
  })
})

function capturarEnviadas() {
  return mailerFalso.mails
}
