import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import type { Env } from '../config/env.js';
import { MailModule } from '../mail/mail.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { AuthStrategy } from './auth-strategy.js';
import { EmailCodeService } from './email-code.service.js';
import { JwtAuthStrategy } from './jwt-auth.strategy.js';
import { LoginLockService } from './login-lock.service.js';

export async function createAuthStrategy(config: ConfigService<Env, true>, prisma: PrismaService): Promise<AuthStrategy> {
  if (config.get('AUTH_MODE', { infer: true }) === 'jwt') return new JwtAuthStrategy(config.get('JWT_SECRET', { infer: true }));

  // Import sob demanda: fora do modo dev, o código do usuário de teste nem é carregado.
  const { DevAuthStrategy } = await import('./dev/dev-auth.strategy.js');
  return DevAuthStrategy.create(config.get('NODE_ENV', { infer: true }), config.get('DEV_USER_ID', { infer: true }), prisma);
}

@Module({
  imports: [MailModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    EmailCodeService,
    LoginLockService,
    { provide: AuthStrategy, inject: [ConfigService, PrismaService], useFactory: createAuthStrategy },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
