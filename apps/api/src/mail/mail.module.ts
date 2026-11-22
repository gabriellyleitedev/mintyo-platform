import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { GmailMailer } from './gmail.mailer.js';
import { ConsoleMailer, Mailer } from './mailer.js';
import { ResendMailer } from './resend.mailer.js';

type MailEnv = Pick<Env, 'MAIL_PROVIDER' | 'MAIL_FROM' | 'GMAIL_USER' | 'GMAIL_APP_PASSWORD' | 'RESEND_API_KEY'>;

// O env já garantiu que o provedor escolhido tem tudo o que precisa (e que produção não usa o terminal).
export function createMailer(env: MailEnv): Mailer {
  switch (env.MAIL_PROVIDER) {
    case 'gmail':
      return new GmailMailer(env.MAIL_FROM!, env.GMAIL_USER!, env.GMAIL_APP_PASSWORD!);
    case 'resend':
      return new ResendMailer(env.MAIL_FROM!, env.RESEND_API_KEY!);
    default:
      return new ConsoleMailer();
  }
}

@Module({
  providers: [
    {
      provide: Mailer,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        createMailer({
          MAIL_PROVIDER: config.get('MAIL_PROVIDER', { infer: true }),
          MAIL_FROM: config.get('MAIL_FROM', { infer: true }),
          GMAIL_USER: config.get('GMAIL_USER', { infer: true }),
          GMAIL_APP_PASSWORD: config.get('GMAIL_APP_PASSWORD', { infer: true }),
          RESEND_API_KEY: config.get('RESEND_API_KEY', { infer: true }),
        }),
    },
  ],
  exports: [Mailer],
})
export class MailModule {}
