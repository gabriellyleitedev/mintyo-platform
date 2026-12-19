import { z } from 'zod';

const origens = z
  .string()
  .transform((valor) => valor.split(',').map((origem) => origem.trim()).filter(Boolean))
  .pipe(z.array(z.url()).min(1, 'informe ao menos uma origem'));

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    PORT: z.coerce.number().int().positive().default(3000),
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(100),
    AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(10),
    CORS_ORIGINS: origens,
    AUTH_MODE: z.enum(['dev', 'jwt']),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: 'use uma URL postgresql://' }),
    DEV_USER_ID: z.uuid().optional(),
    JWT_SECRET: z.string().min(32, 'precisa de ao menos 32 caracteres').optional(),
    // Quantos proxies ficam na frente da API (Vercel e Render): sem isso o IP de todo mundo parece o mesmo
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    DEMO_AI_DAILY_LIMIT: z.coerce.number().int().min(0).default(200),
    SIGNUP_ENABLED: z.enum(['true', 'false']).optional(),
    MAIL_PROVIDER: z.enum(['console', 'google-script', 'gmail', 'resend']).default('console'),
    MAIL_FROM: z.string().min(3).optional(),
    GMAIL_USER: z.email().optional(),
    GMAIL_APP_PASSWORD: z.string().min(16).optional(),
    RESEND_API_KEY: z.string().startsWith('re_').optional(),
    MAIL_SCRIPT_URL: z.url({ protocol: /^https$/, hostname: /^script\.google\.com$/, error: 'use a URL https://script.google.com/... do script' }).optional(),
    MAIL_SCRIPT_SECRET: z.string().min(32, 'precisa de ao menos 32 caracteres').optional(),
    AI_PROVIDER: z.enum(['none', 'gemini']).default('none'),
    GEMINI_API_KEY: z.string().min(20).optional(),
    GEMINI_MODEL: z.string().regex(/^[a-z0-9.-]+$/, 'nome de modelo inválido').default('gemini-3.5-flash-lite'),
    GEMINI_LIVE_MODEL: z.string().regex(/^[a-z0-9.-]+$/, 'nome de modelo inválido').default('gemini-3.8-live'),
    GEMINI_FALLBACK_MODEL: z.string().regex(/^[a-z0-9.-]+$/, 'nome de modelo inválido').default('gemini-3.8-flash'),
    PLUGGY_CLIENT_ID: z.string().min(20).optional(),
    PLUGGY_CLIENT_SECRET: z.string().min(20).optional(),
    PLUGGY_ITEM_IDS: z.string().regex(/^[0-9a-f-]{36}(,[0-9a-f-]{36})*$/i, 'use os ids das conexões, separados por vírgula').optional(),
    PLUGGY_OWNER_EMAIL: z.email().optional(),
    VAPID_PUBLIC_KEY: z.string().min(80).optional(),
    VAPID_PRIVATE_KEY: z.string().min(40).optional(),
    TAVILY_API_KEY: z.string().min(10).optional(),
    ELEVENLABS_API_KEY: z.string().min(20).optional(),
    ELEVENLABS_VOICE_ID: z.string().regex(/^[A-Za-z0-9]{10,40}$/, 'id de voz inválido').optional(),
    ELEVENLABS_MODEL: z.string().regex(/^[a-z0-9_.-]+$/, 'nome de modelo inválido').default('eleven_multilingual_v2'),
    GEMINI_TTS_MODEL: z.string().regex(/^[a-z0-9.-]+$/, 'nome de modelo inválido').default('gemini-3.8-flash-tts'),
    GEMINI_TTS_FALLBACK_MODEL: z.string().regex(/^[a-z0-9.-]+$/, 'nome de modelo inválido').default('gemini-3.8-flash-lite-tts'),
    EDGE_TTS_VOICE: z.string().regex(/^[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural$/, 'nome de voz inválido').default('pt-BR-ThalitaMultilingualNeural'),
    GEMINI_TTS_VOICE: z.string().regex(/^[A-Za-z]{2,30}$/, 'nome de voz inválido').default('Aoede'),
    WHATSAPP_VERIFY_TOKEN: z.string().min(12).optional(),
    WHATSAPP_APP_SECRET: z.string().min(16).optional(),
    WHATSAPP_ACCESS_TOKEN: z.string().min(20).optional(),
    WHATSAPP_PHONE_NUMBER_ID: z.string().regex(/^\d{8,20}$/, 'id do número inválido').optional(),
    WHATSAPP_USERS: z.string().regex(/^(\+?\d{10,15}=[0-9a-f-]{36})(,\s*\+?\d{10,15}=[0-9a-f-]{36})*$/i, 'use telefone=idDoUsuario, separados por vírgula').optional(),
    ASSISTANT_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(10),
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.AUTH_MODE === 'dev'), {
    path: ['AUTH_MODE'],
    message: 'AUTH_MODE=dev não é permitido em produção',
  })
  .refine((env) => env.AUTH_MODE !== 'dev' || env.DEV_USER_ID, {
    path: ['DEV_USER_ID'],
    message: 'obrigatório com AUTH_MODE=dev',
  })
  .refine((env) => env.AUTH_MODE !== 'jwt' || env.JWT_SECRET, {
    path: ['JWT_SECRET'],
    message: 'obrigatório com AUTH_MODE=jwt',
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.MAIL_PROVIDER === 'console'), {
    path: ['MAIL_PROVIDER'],
    message: 'em produção use google-script, gmail ou resend',
  })
  .refine((env) => env.MAIL_PROVIDER !== 'google-script' || (env.MAIL_SCRIPT_URL && env.MAIL_SCRIPT_SECRET), {
    path: ['MAIL_SCRIPT_SECRET'],
    message: 'MAIL_SCRIPT_URL e MAIL_SCRIPT_SECRET são obrigatórios com MAIL_PROVIDER=google-script',
  })
  .refine((env) => !['gmail', 'resend'].includes(env.MAIL_PROVIDER) || env.MAIL_FROM, {
    path: ['MAIL_FROM'],
    message: 'obrigatório para enviar e-mail',
  })
  .refine((env) => env.MAIL_PROVIDER !== 'gmail' || (env.GMAIL_USER && env.GMAIL_APP_PASSWORD), {
    path: ['GMAIL_APP_PASSWORD'],
    message: 'GMAIL_USER e GMAIL_APP_PASSWORD são obrigatórios com MAIL_PROVIDER=gmail',
  })
  .refine((env) => env.MAIL_PROVIDER !== 'resend' || env.RESEND_API_KEY, {
    path: ['RESEND_API_KEY'],
    message: 'obrigatório com MAIL_PROVIDER=resend',
  })
  .refine((env) => env.AI_PROVIDER !== 'gemini' || env.GEMINI_API_KEY, {
    path: ['GEMINI_API_KEY'],
    message: 'obrigatório com AI_PROVIDER=gemini',
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const resultado = envSchema.safeParse(config);
  if (!resultado.success) {
    const erros = resultado.error.issues.map((issue) => `- ${issue.path.join('.') || 'env'}: ${issue.message}`);
    throw new Error(`Configuração inválida:\n${erros.join('\n')}`);
  }
  return resultado.data;
}
