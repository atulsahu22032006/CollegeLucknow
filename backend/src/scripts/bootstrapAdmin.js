import { z } from 'zod';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User } from '../models/index.js';
import { hashPassword } from '../utils/password.js';

const adminEnvSchema = z.object({
  ADMIN_NAME: z
    .string({ error: 'ADMIN_NAME is required.' })
    .trim()
    .min(2, 'ADMIN_NAME must be at least 2 characters.')
    .max(100, 'ADMIN_NAME cannot exceed 100 characters.'),
  ADMIN_EMAIL: z
    .string({ error: 'ADMIN_EMAIL is required.' })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'ADMIN_EMAIL must be a valid email address.' })),
  ADMIN_PASSWORD: z
    .string({ error: 'ADMIN_PASSWORD is required.' })
    .min(12, 'ADMIN_PASSWORD must be at least 12 characters.')
    .max(128, 'ADMIN_PASSWORD cannot exceed 128 characters.')
    .regex(/[a-z]/, 'ADMIN_PASSWORD must contain a lowercase letter.')
    .regex(/[A-Z]/, 'ADMIN_PASSWORD must contain an uppercase letter.')
    .regex(/\d/, 'ADMIN_PASSWORD must contain a number.'),
  ADMIN_PHONE: z
    .string()
    .trim()
    .max(20, 'ADMIN_PHONE cannot exceed 20 characters.')
    .optional(),
});

const bootstrapAdmin = async () => {
  const parsed = adminEnvSchema.safeParse({
    ADMIN_NAME: process.env.ADMIN_NAME,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ADMIN_PHONE: process.env.ADMIN_PHONE || undefined,
  });

  if (!parsed.success) {
    console.error('Admin bootstrap validation failed:');
    for (const issue of parsed.error.issues) {
      console.error(`- ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }

  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_PHONE } = parsed.data;

  await connectDatabase();

  try {
    const existing = await User.findOne({ email: ADMIN_EMAIL });
    if (existing) {
      if (existing.role === 'admin') {
        console.log(`Admin account already exists for ${ADMIN_EMAIL}. No changes made.`);
        return;
      }

      console.error(
        `Refusing to overwrite existing non-admin user (${ADMIN_EMAIL}). Use a dedicated admin email.`
      );
      process.exitCode = 1;
      return;
    }

    const hashedPassword = await hashPassword(ADMIN_PASSWORD);

    const admin = await User.create({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      password: hashedPassword,
      phone: ADMIN_PHONE || null,
      role: 'admin',
      isActive: true,
    });

    console.log(`Admin account created successfully: ${admin.email} (id: ${admin._id})`);
  } finally {
    await disconnectDatabase();
  }
};

bootstrapAdmin().catch((error) => {
  console.error(`Admin bootstrap failed: ${error.message}`);
  process.exit(1);
});
