import { z } from 'zod';

const email = z.string().trim().toLowerCase().email('Enter a valid email');
const password = z
  .string()
  .min(8, 'At least 8 characters')
  .max(128, 'At most 128 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number');

export const registerSchema = z
  .object({
    email,
    password,
    displayName: z.string().trim().min(2, 'At least 2 characters').max(80),
    accountType: z.enum(['listener', 'artist']).default('listener'),
    artistName: z.string().trim().min(1).max(100).optional(),
  })
  .refine((v) => v.accountType !== 'artist' || !!v.artistName, {
    path: ['artistName'],
    message: 'Artist name is required',
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});
export type LoginInput = z.infer<typeof loginSchema>;
