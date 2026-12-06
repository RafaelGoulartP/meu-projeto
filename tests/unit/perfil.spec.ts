import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import type { HttpContext } from '@adonisjs/core/http'
import { MultipartFileFactory } from '@adonisjs/bodyparser/factories'
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import edge from 'edge.js'
import PerfilController from '#controllers/perfil_controller'
import AdminUsersController from '#controllers/admin_users_controller'
import User from '#models/user'
import { fotoPerfilValidator } from '#validators/foto_perfil'
import { atualizarNomeValidator } from '#validators/perfil'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64')

async function prepararFoto() {
  const pasta = await mkdtemp(join(tmpdir(), 'foto-perfil-'))
  const caminho = join(pasta, 'foto.png')
  await writeFile(caminho, png)
  const foto = new MultipartFileFactory().merge({
    fieldName: 'foto', clientName: '../../foto.png', extname: 'png',
    type: 'image', subtype: 'png', size: png.length,
  }).create()
  foto.tmpPath = caminho
  return { pasta, foto }
}

function contexto(usuario: User, dados: Record<string, unknown> = {}) {
  return {
    auth: { getUserOrFail: () => usuario },
    request: { validateUsing: () => fotoPerfilValidator.validate(dados) },
    session: { flash: () => {} },
    response: { redirect: () => ({ toRoute: (rota: string) => rota }) },
  } as unknown as HttpContext
}

test.group('Foto de perfil', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('altera somente o nome do usuário conectado e remove espaços nas pontas', async ({ assert }) => {
    const usuario = await User.create({ email: 'nome-perfil@example.com', fullName: 'Nome anterior', password: 'senha-de-teste' })
    const outro = await User.create({ email: 'nome-outro@example.com', fullName: 'Outro usuário', password: 'senha-de-teste' })
    const ctx = contexto(usuario)
    ctx.request = { validateUsing: () => atualizarNomeValidator.validate({
      fullName: '  João da Silva  ', userId: outro.id, isAdmin: true, email: outro.email,
    }) } as unknown as HttpContext['request']
    assert.equal(await new PerfilController().atualizarNome(ctx), 'perfil.index')
    await usuario.refresh()
    assert.equal(usuario.fullName, 'João da Silva')
    assert.equal(usuario.initials, 'JS')
    assert.equal(usuario.email, 'nome-perfil@example.com')
    assert.isFalse(Boolean(usuario.isAdmin))
    assert.equal((await User.findOrFail(outro.id)).fullName, 'Outro usuário')
  })

  test('rejeita nomes ausentes, vazios, curtos e longos sem modificar a conta', async ({ assert }) => {
    const usuario = await User.create({ email: 'nome-invalido@example.com', fullName: 'Nome atual', password: 'senha-de-teste' })
    for (const fullName of [undefined, null, '', '   ', 'A', 'A'.repeat(256), ['Nome']]) {
      const ctx = contexto(usuario)
      ctx.request = { validateUsing: () => atualizarNomeValidator.validate({ fullName }) } as unknown as HttpContext['request']
      await assert.rejects(() => new PerfilController().atualizarNome(ctx))
      assert.equal((await User.findOrFail(usuario.id)).fullName, 'Nome atual')
    }
  })

  test('envia, substitui e remove a foto somente do usuário da sessão', async ({ assert }) => {
    const usuario = await User.create({ email: 'foto@example.com', password: 'senha-de-teste' })
    const outro = await User.create({ email: 'foto-outro@example.com', password: 'senha-de-teste' })
    const primeira = await prepararFoto()
    const segunda = await prepararFoto()
    const controller = new PerfilController()
    try {
      assert.equal(await controller.salvarFoto(contexto(usuario, {
        foto: primeira.foto, userId: outro.id, user_id: outro.id, isAdmin: true,
      })), 'perfil.index')
      await usuario.refresh()
      assert.match(usuario.caminhoFoto!, /^\/imagens\/usuarios\/[a-f0-9-]+\.png$/)
      assert.deepEqual(await readFile(primeira.foto.filePath!), png)
      assert.isNull((await User.findOrFail(outro.id)).caminhoFoto)
      assert.isFalse(Boolean(usuario.isAdmin))

      await controller.salvarFoto(contexto(usuario, { foto: segunda.foto }))
      await usuario.refresh()
      assert.equal(usuario.caminhoFoto, `/imagens/usuarios/${segunda.foto.fileName}`)
      await assert.rejects(() => readFile(primeira.foto.filePath!))
      assert.deepEqual(await readFile(segunda.foto.filePath!), png)

      await controller.removerFoto(contexto(usuario))
      await usuario.refresh()
      assert.isNull(usuario.caminhoFoto)
      await assert.rejects(() => readFile(segunda.foto.filePath!))
      await controller.removerFoto(contexto(usuario))
    } finally {
      for (const item of [primeira, segunda]) {
        if (item.foto.filePath) await rm(item.foto.filePath, { force: true })
        await rm(item.pasta, { recursive: true, force: true })
      }
    }
  })

  test('rejeita arquivo ausente, grande, extensão inválida e conteúdo disfarçado', async ({ assert }) => {
    const { pasta, foto } = await prepararFoto()
    try {
      const grande = new MultipartFileFactory().merge({
        fieldName: 'foto', extname: 'png', size: 2 * 1024 * 1024 + 1,
      }).create()
      const svg = new MultipartFileFactory().merge({ fieldName: 'foto', extname: 'svg' }).create()
      for (const dados of [{}, { foto: grande }, { foto: svg }]) {
        await assert.rejects(() => fotoPerfilValidator.validate(dados))
      }
      await writeFile(foto.tmpPath!, '<html>não é imagem</html>')
      await assert.rejects(() => fotoPerfilValidator.validate({ foto }))
    } finally {
      await rm(pasta, { recursive: true, force: true })
    }
  })

  test('remove o novo arquivo e preserva o anterior se a atualização falhar', async ({ assert }) => {
    const usuario = await User.create({ email: 'foto-falha@example.com', password: 'senha-de-teste' })
    const controller = new PerfilController()
    const primeira = await prepararFoto()
    const segunda = await prepararFoto()
    try {
      await controller.salvarFoto(contexto(usuario, { foto: primeira.foto }))
      const caminhoAnterior = usuario.caminhoFoto
      const salvar = usuario.save
      usuario.save = async () => { throw new Error('Falha simulada ao salvar') }
      try {
        await assert.rejects(() => controller.salvarFoto(contexto(usuario, { foto: segunda.foto })))
      } finally {
        usuario.save = salvar
      }
      assert.equal((await User.findOrFail(usuario.id)).caminhoFoto, caminhoAnterior)
      assert.deepEqual(await readFile(primeira.foto.filePath!), png)
      await assert.rejects(() => readFile(segunda.foto.filePath!))
    } finally {
      for (const item of [primeira, segunda]) {
        if (item.foto.filePath) await rm(item.foto.filePath, { force: true })
        await rm(item.pasta, { recursive: true, force: true })
      }
    }
  })

  test('recusa operações sem usuário autenticado antes de processar o arquivo', async ({ assert }) => {
    const controller = new PerfilController()
    const ctx = {
      auth: { getUserOrFail: () => { throw new Error('Sem autenticação') } },
      request: { validateUsing: () => assert.fail('Não deve validar sem autenticação') },
    } as unknown as HttpContext
    for (const acao of ['index', 'editar', 'atualizarNome', 'salvarFoto', 'removerFoto'] as const) {
      await assert.rejects(() => controller[acao](ctx), 'Sem autenticação')
    }
  })

  test('perfil, saudação e administração exibem a foto ou as iniciais', async ({ assert }) => {
    const usuario = await User.create({
      email: 'foto-tela@example.com', fullName: 'Ana Maria Silva', password: 'senha-de-teste',
    })
    const renderer = edge.createRenderer().share({
      auth: { user: usuario }, request: { url: () => '/perfil' }, csrfField: () => '',
      flashMessages: { has: () => false },
      old: (_campo: string, padrao: unknown) => padrao,
    })
    assert.equal(usuario.initials, 'AS')
    const semFoto = await renderer.render('pages/perfil/index', { usuario })
    assert.include(semFoto, 'Meu perfil')
    assert.include(semFoto, 'AS')
    assert.notInclude(semFoto, 'src="/imagens/usuarios/')

    usuario.caminhoFoto = '/imagens/usuarios/foto-teste.png'
    await usuario.save()
    const comFoto = await renderer.render('pages/perfil/index', { usuario })
    assert.include(comFoto, 'src="/imagens/usuarios/foto-teste.png"')
    const editar = await renderer.render('pages/perfil/editar', { usuario })
    assert.include(editar, 'enctype="multipart/form-data"')
    assert.include(editar, 'data-foto-previa')
    assert.include(editar, 'action="/perfil/nome"')
    assert.include(editar, 'value="Ana Maria Silva"')
    assert.include(editar, 'action="/perfil/foto/remover"')

    await new AdminUsersController().index({
      view: { render: async (template: string, dados: Record<string, unknown>) => {
        assert.include(await renderer.render(template, dados), 'src="/imagens/usuarios/foto-teste.png"')
        return ''
      } },
    } as unknown as HttpContext)
  })
})
