import { z } from 'zod';

export const loginSchema = z.object({
  username: z
    .string('Username is required.')
    .trim()
    .toLowerCase()
    .min(1, 'Username is required.')
    .max(60),
  password: z.string('Password is required.').min(1, 'Password is required.').max(200),
});
