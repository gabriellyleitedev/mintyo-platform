import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { ConsoleMailer, Mailer } from './mailer.js';

export function createMailer(nodeEnv: Env['NODE_ENV']): Mailer {
  if (nodeEnv === 'production') throw new Error('Nenhum provedor de e-mail configurado para produção');
  return new ConsoleMailer();
}

@Module({
  providers: [
    {
      provide: Mailer,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => createMailer(config.get('NODE_ENV', { infer: true })),
    },
  ],
  exports: [Mailer],
})
export class MailModule {}
