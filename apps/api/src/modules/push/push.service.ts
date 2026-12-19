import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as webpush from 'web-push';
import type { Env } from '../../config/env.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { SubscribeBody } from './push.dto.js';

export interface PushMessage {
  title: string;
  body: string;
  url?: string;
}

export const WELCOME = (name: string): PushMessage => ({
  title: `Boas-vindas, ${name}!`,
  body: 'Agora eu te aviso por aqui sobre entradas, saídas e contas. Toque para falar comigo.',
  url: '/hoje',
});

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  readonly publicKey: string | null;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    const publicKey = config.get('VAPID_PUBLIC_KEY', { infer: true });
    const privateKey = config.get('VAPID_PRIVATE_KEY', { infer: true });
    this.publicKey = publicKey && privateKey ? publicKey : null;
    if (publicKey && privateKey) webpush.setVapidDetails('https://mintyo.vercel.app', publicKey, privateKey);
  }

  async subscribe(userId: string, { endpoint, keys }: SubscribeBody): Promise<void> {
    if (!this.publicKey) throw new NotFoundException('Notificações não configuradas');
    const known = await this.prisma.pushDevice.findUnique({ where: { endpoint }, select: { userId: true } });
    const data = { userId, p256dh: keys.p256dh, auth: keys.auth };
    await this.prisma.pushDevice.upsert({ where: { endpoint }, create: { endpoint, ...data }, update: data });
    if (known?.userId === userId) return;
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { firstName: true } });
    await this.deliver([{ endpoint, ...keys }], WELCOME(user.firstName));
  }

  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    await this.prisma.pushDevice.deleteMany({ where: { userId, endpoint } });
  }

  async notify(userId: string, message: PushMessage): Promise<void> {
    if (!this.publicKey) return;
    await this.deliver(await this.prisma.pushDevice.findMany({ where: { userId } }), message);
  }

  private async deliver(devices: readonly { endpoint: string; p256dh: string; auth: string }[], message: PushMessage) {
    await Promise.all(
      devices.map(async ({ endpoint, p256dh, auth }) => {
        try {
          await webpush.sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), { timeout: 10_000 });
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) await this.prisma.pushDevice.deleteMany({ where: { endpoint } });
          else this.logger.warn(`Notificação não entregue (${status ?? 'sem resposta'})`);
        }
      }),
    );
  }
}
