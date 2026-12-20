import { z } from 'zod';

const emailSchema = z
  .string({ error: 'Email is required.' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Please provide a valid email address.' }));

const passwordStrengthSchema = z
  .string({ error: 'Password is required.' })
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password cannot exceed 128 characters.')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
  .regex(/\d/, 'Password must contain at least one number.');

const optionalPhoneSchema = z
  .union([z.string().trim().max(20, 'Phone number cannot exceed 20 characters.'), z.null()])
  .optional()
  .transform((value) => (value === '' ? null : value));

export const registerSchema = z.object({
  name: z
    .string({ error: 'Name is required.' })
    .trim()
    .min(2, 'Name must be at least 2 characters long.')
    .max(100, 'Name cannot exceed 100 characters.'),
  email: emailSchema,
  password: passwordStrengthSchema,
  phone: optionalPhoneSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: 'Password is required.' })
    .min(1, 'Password is required.')
    .max(128, 'Password cannot exceed 128 characters.'),
});

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters long.')
      .max(100, 'Name cannot exceed 100 characters.')
      .optional(),
    phone: optionalPhoneSchema,
  })
  .refine((data) => data.name !== undefined || data.phone !== undefined, {
    message: 'At least one updatable field (name or phone) must be provided.',
  });
