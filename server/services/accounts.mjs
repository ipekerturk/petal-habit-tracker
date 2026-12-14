import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { AppError, notFound } from '../errors.mjs';
import * as validate from '../validation.mjs';

const INVALID_LOGIN = 'Email or password is incorrect.';

export function createAccountService(repository, bcryptCost) {
  // Compare against a generated hash when the email is unknown, too.
  const dummyHash = bcrypt.hash(randomUUID(), bcryptCost);

  async function get(userId) {
    const account = await repository.getAccount(userId);
    if (!account) throw notFound('Account');
    return account;
  }

  return {
    get,

    async register(body) {
      const address = validate.email(body?.email);
      const displayName = validate.text(body?.displayName, 'Display name', 60);
      const password = validate.password(body?.password, true);
      const timeZone = validate.timeZone(body?.timeZone ?? 'UTC');
      const passwordHash = await bcrypt.hash(password, bcryptCost);

      const account = await repository.createAccount({
        id: randomUUID(), email: address, displayName, passwordHash, timeZone
      });
      if (!account) throw new AppError(409, 'EMAIL_IN_USE', 'An account already uses that email.');
      return account;
    },

    async login(body) {
      const address = validate.email(body?.email);
      const password = validate.password(body?.password, false);
      const existing = await repository.findLogin(address);
      const valid = await bcrypt.compare(password, existing?.passwordHash ?? await dummyHash);
      if (!existing || !valid) throw new AppError(401, 'INVALID_CREDENTIALS', INVALID_LOGIN);
      return get(existing.id);
    },

    async updateProfile(userId, body) {
      const displayName = validate.text(body?.displayName, 'Display name', 60);
      await repository.updateProfile(userId, displayName);
      return get(userId);
    },

    async updatePreferences(userId, body) {
      await repository.updatePreferences(userId, validate.preferences(body));
      return get(userId);
    }
  };
}
