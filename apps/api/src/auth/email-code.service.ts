import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { EmailCodePurpose } from '../generated/prisma/client.js';
import { Mailer } from '../mail/mailer.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const CODE_TTL_MS = 15 * 60 * 1000;
export const RESEND_COOLDOWN_MS = 60 * 1000;
export const MAX_ATTEMPTS = 3;

export const invalidCode = () => new BadRequestException('Código inválido ou vencido');

const hashCode = (userId: string, purpose: EmailCodePurpose, code: string) =>
  createHash('sha256').update(`${purpose}:${userId}:${code}`).digest('hex');

interface Recipient {
  id: string;
  email: string;
  firstName: string;
}

const MESSAGES: Record<EmailCodePurpose, (code: string) => { subject: string; body: string[] }> = {
  VERIFY_EMAIL: (code) => ({
    subject: `${code} é o seu código da Treeyo`,
    body: [
      `Seu código para confirmar o e-mail na Treeyo é ${code}. Ele vale por 15 minutos.`,
      'Se não foi você que criou a conta, é só ignorar este e-mail.',
    ],
  }),
  UNLOCK_LOGIN: (code) => ({
    subject: 'Login bloqueado na Treeyo',
    body: [
      'Alguém errou a senha da sua conta 3 vezes seguidas, então bloqueamos o login por 15 minutos.',
      `Se foi você, use o código ${code} para destravar agora. Ele vale por 15 minutos.`,
      'Se não foi você, ninguém entrou: a sua conta continua protegida.',
    ],
  }),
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
    const last = await this.prisma.emailCode.findUnique({ where: key, select: { createdAt: true } });
    if (last && Date.now() - last.createdAt.getTime() < RESEND_COOLDOWN_MS) return;

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const data = { codeHash: hashCode(user.id, purpose, code), attempts: 0, expiresAt: new Date(Date.now() + CODE_TTL_MS), createdAt: new Date() };
    await this.prisma.emailCode.upsert({ where: key, create: { userId: user.id, purpose, ...data }, update: data });

    // Em segundo plano: a tela não espera o e-mail, e o tempo de resposta não revela se saiu um e-mail
    const { subject, body } = MESSAGES[purpose](code);
    this.mailer
      .send({ to: user.email, subject, text: [`Olá, ${user.firstName}!`, ...body].join('\n\n') })
      .catch((error: unknown) => this.logger.error(`Falha ao enviar o código (${purpose}): ${error instanceof Error ? error.message : String(error)}`));
  }

  /** Confere e gasta o código; lança erro se for inválido, vencido ou sem tentativas. */
  async consume(userId: string, purpose: EmailCodePurpose, code: string): Promise<void> {
    const pending = await this.prisma.emailCode.findUnique({ where: { userId_purpose: { userId, purpose } } });
    if (!pending) throw invalidCode();

    // Conta a tentativa antes de comparar: pedidos em paralelo não passam do limite.
    const { count } = await this.prisma.emailCode.updateMany({
      where: { userId, purpose, codeHash: pending.codeHash, attempts: { lt: MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
      data: { attempts: { increment: 1 } },
    });
    const matches = timingSafeEqual(Buffer.from(pending.codeHash, 'hex'), Buffer.from(hashCode(userId, purpose, code), 'hex'));
    if (count === 0 || !matches) throw invalidCode();

    const { count: consumed } = await this.prisma.emailCode.deleteMany({ where: { userId, purpose, codeHash: pending.codeHash } });
    if (consumed === 0) throw invalidCode();
  }
}
