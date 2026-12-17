import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { validateEnv, type Env } from './config/env.js';
import { AssistantModule } from './modules/assistant/assistant.module.js';
import { BankModule } from './modules/bank/bank.module.js';
import { ImportsModule } from './modules/imports/imports.module.js';
import { WhatsappModule } from './modules/whatsapp/whatsapp.module.js';
import { AccountsModule } from './modules/accounts/accounts.module.js';
import { ContactsModule } from './modules/contacts/contacts.module.js';
import { ChargesModule } from './modules/charges/charges.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { CleanupModule } from './modules/cleanup/cleanup.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { TransactionsModule } from './modules/transactions/transactions.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => [
        { ttl: 60_000, limit: config.get('RATE_LIMIT_PER_MINUTE', { infer: true }) },
      ],
    }),
    PrismaModule,
    AuthModule,
    HealthModule,
    UsersModule,
    AccountsModule,
    ContactsModule,
    ChargesModule,
    CategoriesModule,
    TransactionsModule,
    DashboardModule,
    CleanupModule,
    AssistantModule,
    WhatsappModule,
    ImportsModule,
    BankModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
