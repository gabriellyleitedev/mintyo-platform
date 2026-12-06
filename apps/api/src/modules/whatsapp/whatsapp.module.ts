import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.js';
import { AssistantModule } from '../assistant/assistant.module.js';
import { AssistantService } from '../assistant/assistant.service.js';
import { CloudApi, DisabledTranscriber, GeminiTranscriber, Transcriber, WhatsappApi } from './whatsapp.api.js';
import { WhatsappController } from './whatsapp.controller.js';
import { parsePhoneBook, WhatsappService } from './whatsapp.service.js';

class OffApi extends WhatsappApi {
  send(): Promise<void> { return Promise.resolve(); }
  markRead(): Promise<void> { return Promise.resolve(); }
  downloadAudio(): Promise<{ data: Buffer; mimeType: string }> { return Promise.reject(new Error('WhatsApp desligado')); }
}

@Module({
  imports: [AssistantModule],
  controllers: [WhatsappController],
  providers: [
    {
      provide: WhatsappService,
      inject: [AssistantService, ConfigService],
      useFactory: (assistant: AssistantService, config: ConfigService<Env, true>) => {
        const token = config.get('WHATSAPP_ACCESS_TOKEN', { infer: true });
        const phoneId = config.get('WHATSAPP_PHONE_NUMBER_ID', { infer: true });
        const key = config.get('GEMINI_API_KEY', { infer: true });
        const api = token && phoneId ? new CloudApi(token, phoneId) : new OffApi();
        const transcriber: Transcriber = key ? new GeminiTranscriber(key, config.get('GEMINI_MODEL', { infer: true })) : new DisabledTranscriber();
        return new WhatsappService(assistant, api, transcriber, parsePhoneBook(config.get('WHATSAPP_USERS', { infer: true })));
      },
    },
  ],
})
export class WhatsappModule {}
