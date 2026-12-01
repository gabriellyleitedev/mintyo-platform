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
    MAIL_PROVIDER: z.enum(['console', 'google-script', 'gmail', 'resend']).default('console'),
    MAIL_FROM: z.string().min(3).optional(),
    GMAIL_USER: z.email().optional(),
    GMAIL_APP_PASSWORD: z.string().min(16).optional(),
    RESEND_API_KEY: z.string().startsWith('re_').optional(),
    MAIL_SCRIPT_URL: z.url({ protocol: /^https$/, hostname: /^script\.google\.com$/, error: 'use a URL https://script.google.com/... do script' }).optional(),
    MAIL_SCRIPT_SECRET: z.string().min(32, 'precisa de ao menos 32 caracteres').optional(),
    // Assistente: none = desligado (a rota responde 503)
    AI_PROVIDER: z.enum(['none', 'gemini']).default('none'),
    GEMINI_API_KEY: z.string().min(20).optional(),
    // O leve é o principal: ~0,6 s por rodada (o 3.8 "pensa" e leva ~6 s, lento demais para conversa por voz)
    GEMINI_MODEL: z.string().regex(/^[a-z0-9.-]+$/, 'nome de modelo inválido').default('gemini-3.5-flash-lite'),
    // Usado quando o principal está lotado ou sem cota
    // Voz ao vivo (Gemini Live): fala e ouve na mesma conexão, resposta em menos de 1 s; usa a voz GEMINI_TTS_VOICE
    GEMINI_LIVE_MODEL: z.string().regex(/^[a-z0-9.-]+$/, 'nome de modelo inválido').default('gemini-3.8-live'),
    GEMINI_FALLBACK_MODEL: z.string().regex(/^[a-z0-9.-]+$/, 'nome de modelo inválido').default('gemini-3.8-flash'),
    // Voz do Assistente: Gemini (voz Aoede, escolhida por ela; dois modelos = duas cotas) → ElevenLabs (se houver chave) → voz do navegador
    ELEVENLABS_API_KEY: z.string().min(20).optional(),
    // Só entra na fila com uma voz BRASILEIRA escolhida (as padrão são estrangeiras e soam falsas em português)
    ELEVENLABS_VOICE_ID: z.string().regex(/^[A-Za-z0-9]{10,40}$/, 'id de voz inválido').optional(),
    ELEVENLABS_MODEL: z.string().regex(/^[a-z0-9_.-]+$/, 'nome de modelo inválido').default('eleven_multilingual_v2'),
    // O completo soa mais amigável (escolha dela); o leve é a reserva quando a cota do principal acaba
    GEMINI_TTS_MODEL: z.string().regex(/^[a-z0-9.-]+$/, 'nome de modelo inválido').default('gemini-3.8-flash-tts'),
    GEMINI_TTS_FALLBACK_MODEL: z.string().regex(/^[a-z0-9.-]+$/, 'nome de modelo inválido').default('gemini-3.8-flash-lite-tts'),
    GEMINI_TTS_VOICE: z.string().regex(/^[A-Za-z]{2,30}$/, 'nome de voz inválido').default('Aoede'),
    // Pedidos por minuto por IP no Assistente (perguntas e falas; cada pergunta pode virar vários pedidos à IA)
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

// Falha na subida com uma mensagem legível em vez de seguir com configuração inválida.
export function validateEnv(config: Record<string, unknown>): Env {
  const resultado = envSchema.safeParse(config);
  if (!resultado.success) {
    const erros = resultado.error.issues.map((issue) => `- ${issue.path.join('.') || 'env'}: ${issue.message}`);
    throw new Error(`Configuração inválida:\n${erros.join('\n')}`);
  }
  return resultado.data;
}
