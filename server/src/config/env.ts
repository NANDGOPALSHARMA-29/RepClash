import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const allowedOrigins = parsed.data.CLIENT_ORIGIN.split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);
if (parsed.data.NODE_ENV === 'production') {
  if (parsed.data.COOKIE_SECURE === false)
    throw new Error('Production requires secure cookies. Set COOKIE_SECURE=true.');
  if (parsed.data.JWT_SECRET.startsWith('replace-with-'))
    throw new Error('Set a private JWT_SECRET before starting production.');
  if (
    !allowedOrigins.length ||
    allowedOrigins.some(
      (origin) =>
        !URL.canParse(origin) ||
        !origin.startsWith('https://') ||
        new URL(origin).origin !== origin,
    )
  )
    throw new Error('CLIENT_ORIGIN must list HTTPS origins without paths in production.');
}

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  cookieSecure: parsed.data.COOKIE_SECURE ?? parsed.data.NODE_ENV === 'production',
  allowedOrigins,
};
