import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { EmailCodePurpose, type Plan } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmailCodeService, invalidCode } from './email-code.service.js';
import { ACCESS_TOKEN_TTL_SECONDS, signAccessToken } from './jwt.js';
import { LoginLockService, MAX_FAILURES } from './login-lock.service.js';
import { dummyHash, hashPassword, verifyPassword } from './password.js';
import { passwordProblem } from './password-policy.js';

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
  plan: Plan;
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const invalid = () => new UnauthorizedException('E-mail ou senha incorretos');
const expired = () => new UnauthorizedException('Sua sessão terminou. Entre de novo.');
const locked = () =>
  new HttpException('Login bloqueado por 15 minutos depois de 3 senhas erradas. Se a conta existir, enviamos um código para destravar.', HttpStatus.LOCKED);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
    private readonly emailCodes: EmailCodeService,
    private readonly loginLock: LoginLockService,
  ) {}

  // Mesma resposta e mesmo tempo para e-mail novo e já cadastrado: o cadastro não revela quem tem conta.
  async register({ password, ...data }: RegisterInput): Promise<void> {
    const problem = passwordProblem(password, [data.firstName, data.lastName, data.email]);
    if (problem) throw new BadRequestException(problem);

    const passwordHash = await hashPassword(password);
    const existing = await this.prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      if (await this.updatePending(existing.id, { ...data, passwordHash })) {
        await this.emailCodes.send({ ...existing, firstName: data.firstName }, EmailCodePurpose.VERIFY_EMAIL);
      }
      return;
    }
    const user = await this.prisma.user.create({
      data: { ...data, passwordHash, termsAcceptedAt: new Date(), settings: { create: { nickname: data.firstName } } },
    });
    await this.emailCodes.send(user, EmailCodePurpose.VERIFY_EMAIL);
  }

  // Só mexe em conta não confirmada; o filtro no banco vale mesmo se ela for confirmada neste instante.
  private async updatePending(userId: string, data: Omit<RegisterInput, 'password'> & { passwordHash: string }): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({ where: { id: userId, emailVerifiedAt: null }, data: { ...data, termsAcceptedAt: new Date() } });
      if (count > 0) await tx.userSettings.updateMany({ where: { userId }, data: { nickname: data.firstName } });
      return count > 0;
    });
  }

  async resendCode(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && !user.emailVerifiedAt) await this.emailCodes.send(user, EmailCodePurpose.VERIFY_EMAIL);
  }

  // Vale a senha de quem digitou o código: quem cadastrou este e-mail antes, com outra senha, perde o acesso.
  async verifyEmail(email: string, code: string, password: string): Promise<Session> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerifiedAt) throw invalidCode();
    await this.emailCodes.consume(user.id, EmailCodePurpose.VERIFY_EMAIL, code, () => {
      const problem = passwordProblem(password, [user.firstName, user.lastName, email]);
      if (problem) throw new BadRequestException(problem);
    });
    const passwordHash = await hashPassword(password);
    // Se um "Esqueci a senha" confirmou a conta no meio do caminho, a senha de lá não é trocada
    const { count } = await this.prisma.user.updateMany({ where: { id: user.id, emailVerifiedAt: null }, data: { passwordHash, emailVerifiedAt: new Date() } });
    if (count === 0) throw invalidCode();
    return this.createSession(await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } }), randomUUID());
  }

  // 3 senhas erradas seguidas travam o e-mail por 15 min, exista a conta ou não; a dona recebe um código para destravar.
  async login(email: string, password: string): Promise<Session> {
    const attempt = await this.loginLock.begin(email);
    if (attempt.blocked) throw locked();

    const user = await this.prisma.user.findUnique({ where: { email } });
    // Sem usuário, confere contra um hash qualquer: a resposta demora o mesmo e não revela o e-mail
    const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash()));
    if (!user || !ok) {
      if (attempt.failures < MAX_FAILURES) throw invalid();
      await this.loginLock.lock(email);
      if (user) await this.emailCodes.send(user, EmailCodePurpose.UNLOCK_LOGIN);
      throw locked();
    }

    await this.loginLock.clear(email);
    if (!user.emailVerifiedAt) throw new ForbiddenException('Confirme seu e-mail para entrar');
    return this.createSession(user, randomUUID());
  }

  // Destrava o login; a senha continua sendo pedida em seguida.
  async unlock(email: string, code: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw invalidCode();
    await this.emailCodes.consume(user.id, EmailCodePurpose.UNLOCK_LOGIN, code);
    await this.loginLock.clear(email);
  }

  async resendUnlock(email: string): Promise<void> {
    const [user, blocked] = await Promise.all([this.prisma.user.findUnique({ where: { email } }), this.loginLock.isLocked(email)]);
    if (user && blocked) await this.emailCodes.send(user, EmailCodePurpose.UNLOCK_LOGIN);
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user) await this.emailCodes.send(user, EmailCodePurpose.RESET_PASSWORD);
  }

  // O código prova que o e-mail é da pessoa: também confirma a conta, destrava o login e derruba as sessões abertas.
  async resetPassword(email: string, code: string, password: string): Promise<void> {
    const check = (personal: string[]) => {
      const problem = passwordProblem(password, personal);
      if (problem) throw new BadRequestException(problem);
    };
    check([email]);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw invalidCode();
    // O nome só entra na regra depois do código certo: antes, a recusa revelaria o nome de quem tem conta
    await this.emailCodes.consume(user.id, EmailCodePurpose.RESET_PASSWORD, code, () => check([user.firstName, user.lastName, email]));

    const passwordHash = await hashPassword(password);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: user.id }, data: { passwordHash, emailVerifiedAt: user.emailVerifiedAt ?? new Date() } }),
      this.prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
      this.prisma.emailCode.deleteMany({ where: { userId: user.id } }),
    ]);
    await this.loginLock.clear(email);
  }

  // Apaga a conta e tudo dela de vez. Pede a senha (com o mesmo limite do login): sessão roubada não basta.
  async deleteAccount(userId: string, password: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw expired();
    const attempt = await this.loginLock.begin(user.email);
    if (attempt.blocked) throw locked();
    if (!(await verifyPassword(password, user.passwordHash))) {
      // 400 e não 401: 401 faria o site renovar a sessão e tentar de novo, contando dois erros
      if (attempt.failures < MAX_FAILURES) throw new BadRequestException('Senha incorreta');
      await this.loginLock.lock(user.email);
      await this.emailCodes.send(user, EmailCodePurpose.UNLOCK_LOGIN);
      throw locked();
    }
    // Lançamentos e padrões apontam para os bancos: saem antes; o resto vai junto com o usuário
    await this.prisma.$transaction([
      this.prisma.transaction.deleteMany({ where: { userId } }),
      this.prisma.userSettings.deleteMany({ where: { userId } }),
      this.prisma.user.delete({ where: { id: userId } }),
    ]);
    await this.loginLock.clear(user.email);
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
