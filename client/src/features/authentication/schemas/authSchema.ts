import { z } from 'zod';
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email.').max(254),
  password: z
    .string()
    .min(1, 'Enter your password.')
    .refine((v) => new TextEncoder().encode(v).byteLength <= 72, 'Password is too long.'),
});
export const registerSchema = loginSchema.extend({
  name: z.string().trim().min(1, 'Enter your name.').max(100),
  password: z
    .string()
    .min(8, 'Use at least eight characters.')
    .refine(
      (v) => new TextEncoder().encode(v).byteLength <= 72,
      'Password must be no more than 72 UTF-8 bytes.'
    ),
});
export type User = { id: string; name: string; email: string; role: string };
export type AuthSession = { user: User; accessToken: string };
