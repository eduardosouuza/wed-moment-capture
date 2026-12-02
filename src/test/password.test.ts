// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { hashEventPassword, verifyEventPassword } from '../../supabase/functions/_shared/password';
describe('event password hashing', () => {
  it('uses independent salts and rejects wrong passwords', async () => {
    const first = await hashEventPassword('a good password');
    const second = await hashEventPassword('a good password');
    expect(first).not.toBe(second);
    expect(await verifyEventPassword('a good password', first)).toBe(true);
    expect(await verifyEventPassword('wrong', first)).toBe(false);
  });
  it('rejects malformed or excessive work factors', async () => {
    expect(await verifyEventPassword('x', 'pbkdf2:999999999:00:00')).toBe(false);
    expect(await verifyEventPassword('x', null)).toBe(false);
  });
});
