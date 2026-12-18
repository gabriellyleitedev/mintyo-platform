import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.js';
import { DashboardModule } from '../dashboard/dashboard.module.js';
import { AiProvider, DisabledAiProvider } from './ai-provider.js';
import { AssistantController } from './assistant.controller.js';
import { DemoController } from '../demo/demo.controller.js';
import { AssistantService } from './assistant.service.js';
import { AssistantTools } from './assistant.tools.js';
import { DisabledLiveProvider, GeminiLive, LiveProvider, LiveService } from './assistant.live.js';
import { ConversationsService } from './assistant.conversations.js';
import { GeminiProvider } from './gemini.provider.js';
import { DisabledWebSearch, TavilySearch, WebSearch } from './web-search.js';
import { EdgeSpeech, ElevenLabsSpeech, GeminiSpeech, SpeechChain, type SpeechProvider } from './speech.js';

export function createAiProvider(env: Pick<Env, 'AI_PROVIDER' | 'GEMINI_API_KEY' | 'GEMINI_MODEL' | 'GEMINI_FALLBACK_MODEL'>): AiProvider {
  return env.AI_PROVIDER === 'gemini' ? new GeminiProvider(env.GEMINI_API_KEY!, env.GEMINI_MODEL, env.GEMINI_FALLBACK_MODEL) : new DisabledAiProvider();
}

type SpeechEnv = Pick<
  Env,
  'AI_PROVIDER' | 'EDGE_TTS_VOICE' | 'GEMINI_API_KEY' | 'ELEVENLABS_API_KEY' | 'ELEVENLABS_VOICE_ID' | 'ELEVENLABS_MODEL' | 'GEMINI_TTS_MODEL' | 'GEMINI_TTS_FALLBACK_MODEL' | 'GEMINI_TTS_VOICE'
>;

export function createSpeech(env: SpeechEnv): SpeechChain {
  const providers: SpeechProvider[] = [];
  if (env.EDGE_TTS_VOICE) providers.push(new EdgeSpeech(env.EDGE_TTS_VOICE));
  if (env.AI_PROVIDER === 'gemini' && env.GEMINI_API_KEY) {
    providers.push(new GeminiSpeech(env.GEMINI_API_KEY, env.GEMINI_TTS_MODEL, env.GEMINI_TTS_VOICE));
    if (env.GEMINI_TTS_FALLBACK_MODEL !== env.GEMINI_TTS_MODEL) {
      providers.push(new GeminiSpeech(env.GEMINI_API_KEY, env.GEMINI_TTS_FALLBACK_MODEL, env.GEMINI_TTS_VOICE));
    }
  }
  if (env.ELEVENLABS_API_KEY && env.ELEVENLABS_VOICE_ID) {
    providers.push(new ElevenLabsSpeech(env.ELEVENLABS_API_KEY, env.ELEVENLABS_VOICE_ID, env.ELEVENLABS_MODEL));
  }
  return new SpeechChain(providers);
}

@Module({
  imports: [DashboardModule],
  controllers: [AssistantController, DemoController],
  exports: [AssistantService],
  providers: [
    AssistantService,
    ConversationsService,
    AssistantTools,
    LiveService,
    {
      provide: LiveProvider,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const key = config.get('GEMINI_API_KEY', { infer: true });
        return config.get('AI_PROVIDER', { infer: true }) === 'gemini' && key
          ? new GeminiLive(key, config.get('GEMINI_LIVE_MODEL', { infer: true }), config.get('GEMINI_TTS_VOICE', { infer: true }))
          : new DisabledLiveProvider();
      },
    },
    {
      provide: SpeechChain,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        createSpeech({
          AI_PROVIDER: config.get('AI_PROVIDER', { infer: true }),
          EDGE_TTS_VOICE: config.get('EDGE_TTS_VOICE', { infer: true }),
          GEMINI_API_KEY: config.get('GEMINI_API_KEY', { infer: true }),
          ELEVENLABS_API_KEY: config.get('ELEVENLABS_API_KEY', { infer: true }),
          ELEVENLABS_VOICE_ID: config.get('ELEVENLABS_VOICE_ID', { infer: true }),
          ELEVENLABS_MODEL: config.get('ELEVENLABS_MODEL', { infer: true }),
          GEMINI_TTS_MODEL: config.get('GEMINI_TTS_MODEL', { infer: true }),
          GEMINI_TTS_FALLBACK_MODEL: config.get('GEMINI_TTS_FALLBACK_MODEL', { infer: true }),
          GEMINI_TTS_VOICE: config.get('GEMINI_TTS_VOICE', { infer: true }),
        }),
    },
    {
      provide: WebSearch,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const key = config.get('TAVILY_API_KEY', { infer: true });
        return key ? new TavilySearch(key) : new DisabledWebSearch();
      },
    },
    {
      provide: AiProvider,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        createAiProvider({
          AI_PROVIDER: config.get('AI_PROVIDER', { infer: true }),
          GEMINI_API_KEY: config.get('GEMINI_API_KEY', { infer: true }),
          GEMINI_MODEL: config.get('GEMINI_MODEL', { infer: true }),
          GEMINI_FALLBACK_MODEL: config.get('GEMINI_FALLBACK_MODEL', { infer: true }),
        }),
    },
  ],
})
export class AssistantModule {}
