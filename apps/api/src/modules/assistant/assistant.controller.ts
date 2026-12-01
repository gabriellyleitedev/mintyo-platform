import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, ServiceUnavailableException, StreamableFile } from '@nestjs/common';
import {
  ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiProperty, ApiPropertyOptional, ApiServiceUnavailableResponse, ApiTags, ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsIn, IsObject, IsOptional, IsString, IsUUID, Length, ValidateNested, ValidateBy } from 'class-validator';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { ConversationsService } from './assistant.conversations.js';
import { AssistantService } from './assistant.service.js';
import { LiveService } from './assistant.live.js';
import { AssistantTools, PAGES, TOOLS, type Page } from './assistant.tools.js';
import { FRASES_DE_ESPERA, SpeechChain } from './speech.js';

export class ChatMessageDto {
  @ApiProperty({ enum: ['user', 'assistant'] })
  @IsIn(['user', 'assistant'])
  role!: 'user' | 'assistant';

  @ApiProperty({ maxLength: 2000, example: 'Quanto entrou este mês?' })
  @IsString()
  @Length(1, 2000, { message: 'Cada mensagem tem de 1 a 2000 letras' })
  text!: string;
}

export class ChatDto {
  @ApiProperty({ type: [ChatMessageDto], description: 'A conversa até agora (a última é a pergunta). No máximo 20' })
  @ArrayMinSize(1)
  @ArrayMaxSize(20, { message: 'Conversa longa demais: comece uma nova' })
  @ValidateNested({ each: true })
  @Type(() => ChatMessageDto)
  @ValidateBy({
    name: 'endsWithUser',
    validator: { validate: (v: unknown) => Array.isArray(v) && (v.at(-1) as ChatMessageDto | undefined)?.role === 'user' },
  }, { message: 'A última mensagem precisa ser da pessoa' })
  messages!: ChatMessageDto[];

  @ApiPropertyOptional({ enum: PAGES, description: 'Tela em que a pessoa está' })
  @IsOptional()
  @IsIn(PAGES)
  page?: Page;

  @ApiPropertyOptional({ format: 'uuid', description: 'Conversa que continua; sem ele, começa uma nova' })
  @IsOptional()
  @IsUUID()
  conversationId?: string;
}

export class LiveDto {
  @ApiPropertyOptional({ enum: PAGES, description: 'Tela em que a pessoa está' })
  @IsOptional()
  @IsIn(PAGES)
  page?: Page;
}

const TOOL_NAMES = TOOLS.map((t) => t.name);

export class ToolDto {
  @ApiProperty({ enum: TOOL_NAMES })
  @IsIn(TOOL_NAMES)
  name!: string;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  args?: Record<string, unknown>;
}

export class TurnDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Conversa que continua; sem ele, começa uma nova' })
  @IsOptional()
  @IsUUID()
  conversationId?: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Length(1, 2000)
  question!: string;

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @Length(1, 4000)
  reply!: string;
}

export class SpeechDto {
  @ApiProperty({ maxLength: 600, example: 'Oi, Gabi. Como posso te ajudar?' })
  @IsString()
  @Length(1, 600, { message: 'A fala tem de 1 a 600 letras' })
  text!: string;
}

@ApiTags('assistant')
@ApiUnauthorizedResponse({ description: 'Sem usuário no pedido' })
@Controller('assistant')
export class AssistantController {
  constructor(
    private readonly assistant: AssistantService,
    private readonly speech: SpeechChain,
    private readonly conversations: ConversationsService,
    private readonly live: LiveService,
    private readonly tools: AssistantTools,
  ) {}

  @Get('status')
  @ApiOkResponse({ schema: { example: { enabled: true, voice: true, fillers: ['Hum, deixa eu ver.'], name: 'Gabi', assistantName: 'Mi' } } })
  async status(@CurrentUser() user: AuthUser) {
    const { name, assistantName } = await this.assistant.profile(user.id);
    return {
      enabled: this.assistant.enabled,
      voice: this.speech.enabled,
      live: this.live.enabled,
      fillers: this.assistant.enabled ? FRASES_DE_ESPERA : [],
      // Como ela chama a pessoa e como a pessoa chama ela: os mesmos na saudação e nas respostas
      name,
      assistantName,
    };
  }

  @Get('memory')
  @ApiOkResponse({ description: 'O que a IA sabe sobre a pessoa: os dois nomes e as anotações' })
  async memory(@CurrentUser() user: AuthUser) {
    const { name, assistantName, memories } = await this.assistant.profile(user.id);
    return { name, assistantName, memories };
  }

  @Delete('memory/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Anotação esquecida' })
  @ApiNotFoundResponse({ description: 'Anotação não encontrada (ou de outra pessoa)' })
  forget(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.assistant.forget(user.id, id);
  }

  @Delete('memory')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Todas as anotações e o nome dado à IA esquecidos' })
  forgetAll(@CurrentUser() user: AuthUser) {
    return this.assistant.forgetAll(user.id);
  }

  // Só fala com o Assistente ligado: a voz serve às respostas dele, não a qualquer texto.
  @Post('speech')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: () => Number(process.env.ASSISTANT_RATE_LIMIT_PER_MINUTE ?? 10) * 3, ttl: 60_000 } })
  @ApiOkResponse({ description: 'Áudio da fala (audio/mpeg ou audio/wav)' })
  @ApiServiceUnavailableResponse({ description: 'Sem voz disponível agora: a tela usa a do navegador' })
  async speak(@Body() { text }: SpeechDto) {
    if (!this.assistant.enabled) throw new ServiceUnavailableException('O Assistente ainda não foi ligado');
    const audio = await this.speech.synthesize(text);
    if (!audio) throw new ServiceUnavailableException('Voz indisponível agora');
    return new StreamableFile(audio.data, { type: audio.contentType, length: audio.data.length });
  }

  // Cada pergunta pode virar vários pedidos à IA (que tem cota): limite menor que o do resto da API.
  @Post('chat')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: () => Number(process.env.ASSISTANT_RATE_LIMIT_PER_MINUTE ?? 10), ttl: 60_000 } })
  @ApiOkResponse({ description: 'Resposta curta (para ler em voz alta) e o que a tela deve fazer: abrir uma tela ou pedir para confirmar um lançamento' })
  @ApiServiceUnavailableResponse({ description: 'Assistente desligado ou IA sem cota' })
  async chat(@CurrentUser() user: AuthUser, @Body() dto: ChatDto) {
    // Antes de gastar a IA: a conversa precisa ser da pessoa
    if (dto.conversationId) await this.conversations.assertOwner(user.id, dto.conversationId);
    const reply = await this.assistant.chat(user.id, dto.messages, dto.page);
    const show = reply.actions.find((a) => a.type === 'show');
    const conversationId = await this.conversations.save(
      user.id, dto.conversationId, dto.messages.at(-1)!.text, reply.reply, show?.type === 'show' ? show.cards : undefined,
    );
    return { ...reply, conversationId };
  }

  // Voz ao vivo: a tela recebe uma chave de uso único e conversa direto com o provedor
  @Post('live')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: () => Number(process.env.ASSISTANT_RATE_LIMIT_PER_MINUTE ?? 10), ttl: 60_000 } })
  @ApiOkResponse({ description: 'Chave temporária (1 uso, começa em até 1 min), a configuração da sessão e o endereço' })
  @ApiServiceUnavailableResponse({ description: 'Sem voz ao vivo agora: a tela usa a voz de antes' })
  startLive(@CurrentUser() user: AuthUser, @Body() dto: LiveDto) {
    return this.live.start(user.id, dto.page);
  }

  // As ferramentas que a IA da voz ao vivo pede: rodam aqui, sempre com o usuário do login
  @Post('tool')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: () => Number(process.env.ASSISTANT_RATE_LIMIT_PER_MINUTE ?? 10) * 6, ttl: 60_000 } })
  @ApiOkResponse({ description: 'O que a ferramenta devolveu para a IA e, se houver, o que a tela faz (abrir tela, cards, confirmar)' })
  async runTool(@CurrentUser() user: AuthUser, @Body() dto: ToolDto) {
    if (!this.live.enabled) throw new ServiceUnavailableException('Voz ao vivo desligada');
    return this.tools.run(user.id, { name: dto.name, args: dto.args ?? {} }).catch(() => ({ value: { error: 'Não deu para consultar agora' } }));
  }

  // Cada troca da voz ao vivo entra no histórico, como as do chat
  @Post('turn')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: () => Number(process.env.ASSISTANT_RATE_LIMIT_PER_MINUTE ?? 10) * 3, ttl: 60_000 } })
  @ApiOkResponse({ description: 'Conversa em que a troca ficou salva' })
  async saveTurn(@CurrentUser() user: AuthUser, @Body() dto: TurnDto) {
    if (dto.conversationId) await this.conversations.assertOwner(user.id, dto.conversationId);
    return { conversationId: await this.conversations.save(user.id, dto.conversationId, dto.question, dto.reply) };
  }

  @Get('conversations')
  @ApiOkResponse({ description: 'As conversas mais recentes (até 50): id, título e quando foi a última mensagem' })
  listConversations(@CurrentUser() user: AuthUser) {
    return this.conversations.list(user.id);
  }

  @Get('conversations/:id')
  @ApiOkResponse({ description: 'Uma conversa com todas as mensagens e os cards' })
  @ApiNotFoundResponse({ description: 'Conversa não encontrada (ou de outra pessoa)' })
  getConversation(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.conversations.get(user.id, id);
  }

  @Delete('conversations/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Conversa apagada' })
  @ApiNotFoundResponse({ description: 'Conversa não encontrada (ou de outra pessoa)' })
  removeConversation(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.conversations.remove(user.id, id);
  }

  @Delete('conversations')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Todas as conversas apagadas' })
  removeAllConversations(@CurrentUser() user: AuthUser) {
    return this.conversations.removeAll(user.id);
  }
}
