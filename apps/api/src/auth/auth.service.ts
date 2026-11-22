import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmailVerificationService, invalidCode } from './email-verification.service.js';
import { ACCESS_TOKEN_TTL_SECONDS, signAccessToken } from './jwt.js';
import { dummyHash, hashPassword, verifyPassword } from './password.js';

export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface Session {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  user: { id: string; email: string; firstName: string; lastName: string };
}

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const invalid = () => new UnauthorizedException('E-mail ou senha incorretos');
const expired = () => new UnauthorizedException('Sua sessão terminou. Entre de novo.');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
    private readonly emailVerification: EmailVerificationService,
  ) {}

  // Mesma resposta e mesmo tempo para e-mail novo e já cadastrado: o cadastro não revela quem tem conta.
  async register({ password, ...data }: RegisterInput): Promise<void> {
    const passwordHash = await hashPassword(password);
    const existing = await this.prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      if (!existing.emailVerifiedAt) await this.emailVerification.send(existing);
      return;
    }
    const user = await this.prisma.user.create({
      data: { ...data, passwordHash, settings: { create: { nickname: data.firstName } } },
    });
    await this.emailVerification.send(user);
  }

  async resendCode(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && !user.emailVerifiedAt) await this.emailVerification.send(user);
  }

  async verifyEmail(email: string, code: string): Promise<Session> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerifiedAt) throw invalidCode();
    await this.emailVerification.verify(user.id, code);
    return this.createSession(user, randomUUID());
  }

  async login(email: string, password: string): Promise<Session> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Sem usuário, confere contra um hash qualquer: a resposta demora o mesmo e não revela o e-mail
    const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash()));
    if (!user || !ok) throw invalid();
    if (!user.emailVerifiedAt) throw new ForbiddenException('Confirme seu e-mail para entrar');
    return this.createSession(user, randomUUID());
  }

  // Cada refresh troca o token. Token já usado de novo = provável roubo: derruba todo o login (a família).
  async refresh(rawToken: string | undefined): Promise<Session> {
    if (!rawToken) throw expired();
    const token = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(rawToken) }, include: { user: true } });
    if (!token) throw expired();

    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id: token.id, revokedAt: null, expiresAt: { gt: new Date() } },
      data: { revokedAt: new Date() },
    });
    if (count === 0) {
      if (token.revokedAt) await this.revokeFamily(token.familyId);
      throw expired();
    }
    return this.createSession(token.user, token.familyId);
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const token = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(rawToken) }, select: { familyId: true } });
    if (token) await this.revokeFamily(token.familyId);
  }

  private revokeFamily(familyId: string) {
    return this.prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  private async createSession(user: Session['user'], familyId: string): Promise<Session> {
    const refreshToken = randomBytes(32).toString('base64url');
    await this.prisma.refreshToken.create({
      data: { userId: user.id, familyId, tokenHash: sha256(refreshToken), expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS) },
    });
    return {
      accessToken: await signAccessToken(this.config.get('JWT_SECRET', { infer: true }), user.id),
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      refreshToken,
      user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName },
    };
  }
}
