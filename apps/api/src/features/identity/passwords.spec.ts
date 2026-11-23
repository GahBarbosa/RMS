import { expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './passwords.js';
it('gera salts únicos para a mesma senha e verifica sem aceitar senha diferente', async () => {
  const first = await hashPassword('abc'), second = await hashPassword('abc');
  expect(first).not.toBe(second);
  expect(first).toMatch(/^[a-f0-9]{32}:[a-f0-9]{128}$/);
  expect(await verifyPassword('abc', first)).toBe(true);
  expect(await verifyPassword('abcd', first)).toBe(false);
});
