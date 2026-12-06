import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import SessionController from '#controllers/session_controller'
import { loginValidator } from '#validators/user'

test.group('Destino após login', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('administrador abre o back office e usuário comum abre o dashboard', async ({ assert }) => {
    for (const isAdmin of [true, false]) {
      const usuario = await User.create({
        email: `login-destino-${isAdmin}@example.com`, password: 'SenhaTeste123!', isAdmin,
      })
      let autenticado: number | undefined
      const ctx = {
        request: { validateUsing: () => loginValidator.validate({
          email: usuario.email, password: 'SenhaTeste123!',
        }) },
        auth: { use: () => ({ login: async (user: User) => { autenticado = user.id } }) },
        response: { redirect: () => ({ toRoute: (rota: string) => rota }) },
      } as unknown as HttpContext

      assert.equal(await new SessionController().store(ctx), isAdmin ? 'admin.index' : 'dashboard')
      assert.equal(autenticado, usuario.id)
    }
  })
})
