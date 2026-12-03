import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),

  DATABASE_HOST: z.string().min(1),
  DATABASE_PORT: z.coerce.number().default(5432),
  DATABASE_USERNAME: z.string().min(1),
  DATABASE_PASSWORD: z.string().min(1),
  DATABASE_NAME: z.string().min(1),

  JWT_SECRET: z.string().min(32),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),

  CORS_ORIGIN: z.string().url().default('http://localhost:3001'),

  THROTTLER_TTL: z.coerce.number().default(60000),
  THROTTLER_LIMIT: z.coerce.number().default(100),
  THROTTLER_AUTH_LIMIT: z.coerce.number().default(10),
  THROTTLER_CHAT_LIMIT: z.coerce.number().default(20),

  LLM_PROVIDER: z.enum(['mock', 'openai']).default('mock'),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().default('gpt-4'),
  LLM_MAX_TOKENS: z.coerce.number().default(2000),
  LLM_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.3),

  CHAT_DAILY_LIMIT_PER_USER: z.coerce.number().default(50),
  CHAT_GLOBAL_DAILY_SPEND_CAP_USD: z.coerce.number().default(100),

  OFFICIAL_SOURCE_HOSTS: z.string().default('gov.nl.ca,canada.ca,immigration.ca,ircc.gc.ca'),

  OBSERVE_APP_KEY: z.string().optional(),
  OBSERVE_APP_SECRET: z.string().optional(),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    console.error('❌ Invalid environment variables:');
    console.error(result.error.flatten().fieldErrors);
    process.exit(1);
  }
  return result.data;
}