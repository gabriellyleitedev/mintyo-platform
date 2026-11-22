import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { Mailer } from '../mail/mailer.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const CODE_TTL_MS = 15 * 60 * 1000;
export const RESEND_COOLDOWN_MS = 60 * 1000;
export const MAX_ATTEMPTS = 5;

const hashCode = (userId: string, code: string) => createHash('sha256').update(`${userId}:${code}`).digest('hex');
export const invalidCode = () => new BadRequestException('Código inválido ou vencido');

interface Recipient {
  id: string;
  email: string;
  firstName: string;
}

@Injectable()
export class EmailVerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: Mailer,
  ) {}

  // Um código por usuário: um novo substitui o anterior. Pedidos dentro da espera são ignorados.
  async send(user: Recipient): Promise<void> {
    const last = await this.prisma.emailVerification.findUnique({ where: { userId: user.id }, select: { createdAt: true } });
    if (last && Date.now() - last.createdAt.getTime() < RESEND_COOLDOWN_MS) return;

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const data = { codeHash: hashCode(user.id, code), attempts: 0, expiresAt: new Date(Date.now() + CODE_TTL_MS), createdAt: new Date() };
    await this.prisma.emailVerification.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });

    await this.mailer.send({
      to: user.email,
      subject: `${code} é o seu código da Treeyo`,
      text: [
        `Olá, ${user.firstName}!`,
        `Seu código para confirmar o e-mail na Treeyo é ${code}. Ele vale por 15 minutos.`,
        'Se não foi você que criou a conta, é só ignorar este e-mail.',
      ].join('\n\n'),
    });
  }

  async verify(userId: string, code: string): Promise<void> {
    const pending = await this.prisma.emailVerification.findUnique({ where: { userId } });
    if (!pending) throw invalidCode();

    // Conta a tentativa antes de comparar: pedidos em paralelo não passam do limite.
    const { count } = await this.prisma.emailVerification.updateMany({
      where: { userId, codeHash: pending.codeHash, attempts: { lt: MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
      data: { attempts: { increment: 1 } },
    });
    const expected = Buffer.from(pending.codeHash, 'hex');
    const received = Buffer.from(hashCode(userId, code), 'hex');
    if (count === 0 || !timingSafeEqual(expected, received)) throw invalidCode();

    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } }),
      this.prisma.emailVerification.deleteMany({ where: { userId } }),
    ]);
  }
}
