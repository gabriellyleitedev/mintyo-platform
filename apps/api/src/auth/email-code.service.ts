import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { EmailCodePurpose } from '../generated/prisma/client.js';
import { codeEmailHtml, codeEmailText } from '../mail/code-email.js';
import { Mailer } from '../mail/mailer.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const CODE_TTL_MS = 15 * 60 * 1000;
export const RESEND_COOLDOWN_MS = 60 * 1000;
export const MAX_ATTEMPTS = 3;
// Com 3 tentativas por código, no máximo 30 chutes por dia em 1 milhão de combinações
export const MAX_CODES_PER_DAY = 10;
export const DAY_MS = 24 * 60 * 60 * 1000;

export const invalidCode = () => new BadRequestException('Código inválido ou vencido');

const hashCode = (userId: string, purpose: EmailCodePurpose, code: string) =>
  createHash('sha256').update(`${purpose}:${userId}:${code}`).digest('hex');

interface Recipient {
  id: string;
  email: string;
  firstName: string;
}

const MESSAGES: Record<EmailCodePurpose, { subject: (code: string) => string; title: string; intro: string; notes: string[] }> = {
  VERIFY_EMAIL: {
    subject: (code) => `${code} é o seu código da Treeyo`,
    title: 'Confirme seu e-mail',
    intro: 'Digite este código na Treeyo para confirmar a criação da sua conta.',
    notes: ['O código vale por 15 minutos.', 'Se não foi você que criou a conta, é só ignorar este e-mail.'],
  },
  UNLOCK_LOGIN: {
    subject: () => 'Login bloqueado na Treeyo',
    title: 'Login bloqueado',
    intro: 'Alguém errou a senha da sua conta 3 vezes seguidas, então bloqueamos o login por 15 minutos. Se foi você, use este código para destravar agora.',
    notes: ['O código vale por 15 minutos.', 'Se não foi você, ninguém entrou: a sua conta continua protegida.'],
  },
  RESET_PASSWORD: {
    subject: () => 'Nova senha na Treeyo',
    title: 'Crie uma nova senha',
    intro: 'Digite este código na Treeyo para trocar a senha da sua conta.',
    notes: ['O código vale por 15 minutos.', 'Se não foi você que pediu, é só ignorar: a sua senha continua a mesma. Nunca passe este código para ninguém.'],
  },
};

@Injectable()
export class EmailCodeService {
  private readonly logger = new Logger(EmailCodeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: Mailer,
  ) {}

  // Um código por usuário e finalidade: um novo substitui o anterior. Pedidos dentro da espera são ignorados.
  async send(user: Recipient, purpose: EmailCodePurpose): Promise<void> {
    const key = { userId_purpose: { userId: user.id, purpose } };
    const last = await this.prisma.emailCode.findUnique({ where: key, select: { createdAt: true, sentCount: true, windowStart: true } });
    if (last && Date.now() - last.createdAt.getTime() < RESEND_COOLDOWN_MS) return;
    const sameDay = last !== null && Date.now() - last.windowStart.getTime() < DAY_MS;
    if (sameDay && last.sentCount >= MAX_CODES_PER_DAY) return;

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const data = { codeHash: hashCode(user.id, purpose, code), attempts: 0, expiresAt: new Date(Date.now() + CODE_TTL_MS), createdAt: new Date(), sentCount: sameDay ? last.sentCount + 1 : 1, windowStart: sameDay ? last.windowStart : new Date() };
    await this.prisma.emailCode.upsert({ where: key, create: { userId: user.id, purpose, ...data }, update: data });

    // Em segundo plano: a tela não espera o e-mail, e o tempo de resposta não revela se saiu um e-mail
    const { subject, ...message } = MESSAGES[purpose];
    const email = { ...message, firstName: user.firstName, code };
    this.mailer
      .send({ to: user.email, subject: subject(code), text: codeEmailText(email), html: codeEmailHtml(email) })
      .catch((error: unknown) => this.logger.error(`Falha ao enviar o código (${purpose}): ${error instanceof Error ? error.message : String(error)}`));
  }

  /** Confere e gasta o código; lança erro se for inválido, vencido ou sem tentativas. `beforeSpend` pode recusar sem gastá-lo. */
  async consume(userId: string, purpose: EmailCodePurpose, code: string, beforeSpend?: () => void): Promise<void> {
    const pending = await this.prisma.emailCode.findUnique({ where: { userId_purpose: { userId, purpose } } });
    if (!pending) throw invalidCode();

    // Conta a tentativa antes de comparar: pedidos em paralelo não passam do limite.
    const { count } = await this.prisma.emailCode.updateMany({
      where: { userId, purpose, codeHash: pending.codeHash, attempts: { lt: MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
      data: { attempts: { increment: 1 } },
    });
    const matches = timingSafeEqual(Buffer.from(pending.codeHash, 'hex'), Buffer.from(hashCode(userId, purpose, code), 'hex'));
    if (count === 0 || !matches) throw invalidCode();
    beforeSpend?.();

    const { count: consumed } = await this.prisma.emailCode.deleteMany({ where: { userId, purpose, codeHash: pending.codeHash } });
    if (consumed === 0) throw invalidCode();
  }
}
