import { describe, it, expect } from 'vitest';
import { loginSchema, registerSchema } from './authSchema';
describe('authentication validation', () => {
  it('validates basic registration', () => {
    expect(
      registerSchema.safeParse({ name: 'K', email: ' K@EXAMPLE.COM ', password: 'testpass' })
        .success
    ).toBe(true);
  });
  it('rejects malformed email and bcrypt overlong UTF8 input', () => {
    expect(loginSchema.safeParse({ email: 'wrong', password: 'password' }).success).toBe(false);
    expect(
      registerSchema.safeParse({ name: 'K', email: 'a@b.com', password: '🧪'.repeat(19) }).success
    ).toBe(false);
  });
});
