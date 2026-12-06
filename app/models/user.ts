import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'

/**
 * User model represents a user in the application.
 * It extends UserSchema and includes authentication capabilities
 * through the withAuthFinder mixin.
 */
export default class User extends compose(UserSchema, withAuthFinder(hash)) {
  /**
   * Get the user's initials from their full name or email.
   * Returns the first letter of first and last name if available,
   * otherwise returns the first two characters of the email username.
   */
  get initials() {
    const partes = (this.fullName?.trim() || this.email).split(/\s+/)
    const primeira = partes[0]
    return (partes.length > 1
      ? primeira.charAt(0) + partes[partes.length - 1].charAt(0)
      : primeira.slice(0, 2)).toUpperCase()
  }
}
