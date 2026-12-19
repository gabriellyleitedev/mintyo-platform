import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.js';
import { PluggyClient } from '../pluggy/pluggy.client.js';
import { PushModule } from '../push/push.module.js';
import { BankScheduler } from './bank.scheduler.js';
import { BankController } from './bank.controller.js';
import { BankService, PLUGGY } from './bank.service.js';

@Module({
  imports: [PushModule],
  controllers: [BankController],
  providers: [
    BankService,
    BankScheduler,
    {
      provide: PLUGGY,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const clientId = config.get('PLUGGY_CLIENT_ID', { infer: true });
        const clientSecret = config.get('PLUGGY_CLIENT_SECRET', { infer: true });
        const itemIds = config.get('PLUGGY_ITEM_IDS', { infer: true })?.split(',');
        return clientId && clientSecret && itemIds ? new PluggyClient({ clientId, clientSecret, itemIds }) : null;
      },
    },
  ],
})
export class BankModule {}
