import { Body, Controller, ForbiddenException, Get, Headers, HttpCode, Post, Query, Req, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../../auth/decorators.js';
import type { Env } from '../../config/env.js';
import { WhatsappService } from './whatsapp.service.js';
import { validSignature } from './whatsapp.api.js';

@ApiExcludeController()
@Public()
@SkipThrottle()
@Controller('whatsapp/webhook')
export class WhatsappController {
  constructor(
    private readonly whatsapp: WhatsappService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Get()
  verify(@Query('hub.mode') mode?: string, @Query('hub.verify_token') token?: string, @Query('hub.challenge') challenge?: string) {
    const expected = this.config.get('WHATSAPP_VERIFY_TOKEN', { infer: true });
    if (!expected) throw new ServiceUnavailableException();
    if (mode !== 'subscribe' || token !== expected) throw new ForbiddenException();
    return challenge ?? '';
  }

  @Post()
  @HttpCode(200)
  receive(@Req() req: Request & { rawBody?: Buffer }, @Headers('x-hub-signature-256') signature: string | undefined, @Body() body: unknown) {
    const secret = this.config.get('WHATSAPP_APP_SECRET', { infer: true });
    if (!secret) throw new ServiceUnavailableException();
    if (!validSignature(req.rawBody, signature, secret)) throw new ForbiddenException();
    void this.whatsapp.handle(body);
    return { ok: true };
  }
}
