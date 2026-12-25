import { z } from 'zod';
const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(254);
const password = z
  .string()
  .min(8, 'Password must contain at least 8 characters.')
  .refine(
    (v) => Buffer.byteLength(v, 'utf8') <= 72,
    'Password must be no more than 72 UTF-8 bytes.'
  );
export const registerSchema = z
  .object({ name: z.string().trim().min(1, 'Name is required.').max(100), email, password })
  .strict();
export const loginSchema = z
  .object({
    email,
    password: z
      .string()
      .min(1)
      .refine((v) => Buffer.byteLength(v, 'utf8') <= 72, 'Password is too long.'),
  })
  .strict();
