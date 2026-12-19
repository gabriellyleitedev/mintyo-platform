import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { EndpointBody, SubscribeBody } from './push.dto.js';
import { PushService } from './push.service.js';

@ApiTags('push')
@Controller('push')
export class PushController {
  constructor(private readonly push: PushService) {}

  @Get('key')
  key() {
    return { key: this.push.publicKey };
  }

  @Post('subscribe')
  @HttpCode(204)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  subscribe(@CurrentUser() user: AuthUser, @Body() body: SubscribeBody) {
    return this.push.subscribe(user.id, body);
  }

  @Post('unsubscribe')
  @HttpCode(204)
  unsubscribe(@CurrentUser() user: AuthUser, @Body() body: EndpointBody) {
    return this.push.unsubscribe(user.id, body.endpoint);
  }
}
