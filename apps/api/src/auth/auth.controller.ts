import { ForbiddenException, Body, Controller, HttpCode, HttpStatus, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiProperty,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { Equals, IsEmail, IsEnum, IsString, Length, Matches, MaxLength } from 'class-validator';
import type { Request, Response } from 'express';
import { IsName } from '../common/validation/name.js';
import type { Env } from '../config/env.js';
import { Plan } from '../generated/prisma/client.js';
import { AuthService, REFRESH_TOKEN_TTL_MS, type Session } from './auth.service.js';
import { Public } from './decorators.js';

const toEmail = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class EmailDto {
  @ApiProperty({ example: 'teste@mintyo.dev' })
  @Transform(toEmail)
  @IsEmail({}, { message: 'E-mail inválido' })
  @MaxLength(254)
  email!: string;
}

export class EmailCodeDto extends EmailDto {
  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'O código tem 6 números' })
  code!: string;
}

export class VerifyEmailDto extends EmailCodeDto {
  @ApiProperty({ description: 'A senha que fica valendo na conta', maxLength: 128 })
  @IsString()
  @MaxLength(128)
  password!: string;
}

export class LoginDto extends EmailDto {
  @ApiProperty({ example: 'mintyo-dev-123' })
  @IsString()
  @MaxLength(128)
  password!: string;
}

export class RegisterDto extends LoginDto {
  @IsName('Ana')
  firstName!: string;

  @IsName('Souza')
  lastName!: string;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @Length(8, 128, { message: 'A senha precisa ter de 8 a 128 caracteres' })
  declare password: string;

  @ApiProperty({ enum: Plan, example: Plan.SPROUT })
  @IsEnum(Plan, { message: 'Escolha um plano' })
  plan!: Plan;

  @ApiProperty({ example: true, description: 'Aceite dos Termos de uso e da Política de privacidade' })
  @Equals(true, { message: 'Aceite os termos para continuar' })
  acceptTerms!: boolean;
}

export class ResetPasswordDto extends EmailCodeDto {
  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @Length(8, 128, { message: 'A senha precisa ter de 8 a 128 caracteres' })
  password!: string;
}

const COOKIE = 'mintyo_refresh';
const COOKIE_PATH = '/api/v1/auth';
const CODE_SENT = 'Se o e-mail puder ser usado, enviamos um código para ele.';

const readCookie = (request: Request) =>
  request.headers.cookie
    ?.split(';')
    .map((part) => part.trim().split('='))
    .find(([name]) => name === COOKIE)?.[1];

@ApiTags('auth')
@Public()
@Throttle({ default: { limit: () => Number(process.env.AUTH_RATE_LIMIT_PER_MINUTE ?? 10), ttl: 60_000 } })
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private signupOpen(): boolean {
    const flag = this.config.get('SIGNUP_ENABLED', { infer: true });
    return flag ? flag === 'true' : this.config.get('NODE_ENV', { infer: true }) !== 'production';
  }

  @Post('register')
  @ApiCreatedResponse({ description: 'Sempre a mesma resposta, exista ou não conta com esse e-mail' })
  async register(@Body() { firstName, lastName, email, password, plan }: RegisterDto) {
    if (!this.signupOpen()) throw new ForbiddenException('O cadastro está fechado. Use a demonstração para conhecer a Mintyo.');
    await this.auth.register({ firstName, lastName, email, password, plan });
    return { message: CODE_SENT };
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'E-mail confirmado: já entra, como no login' })
  @ApiBadRequestResponse({ description: 'Código inválido, vencido ou com tentativas esgotadas' })
  async verifyEmail(@Body() dto: VerifyEmailDto, @Res({ passthrough: true }) response: Response) {
    return this.respond(response, await this.auth.verifyEmail(dto.email, dto.code, dto.password));
  }

  @Post('unlock')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Login destravado; a senha continua sendo pedida' })
  @ApiBadRequestResponse({ description: 'Código inválido, vencido ou com tentativas esgotadas' })
  async unlock(@Body() dto: EmailCodeDto) {
    await this.auth.unlock(dto.email, dto.code);
    return { message: 'Login destravado. Pode entrar de novo.' };
  }

  @Post('resend-code')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Sempre a mesma resposta; um código novo no máximo a cada 60 segundos' })
  async resendCode(@Body() dto: EmailDto) {
    await this.auth.resendCode(dto.email);
    return { message: CODE_SENT };
  }

  @Post('resend-unlock')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Sempre a mesma resposta; só envia se o login estiver bloqueado' })
  async resendUnlock(@Body() dto: EmailDto) {
    await this.auth.resendUnlock(dto.email);
    return { message: CODE_SENT };
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Sempre a mesma resposta; um código por minuto e no máximo 10 por dia' })
  async forgotPassword(@Body() dto: EmailDto) {
    await this.auth.forgotPassword(dto.email);
    return { message: CODE_SENT };
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Senha trocada; todas as sessões abertas caem' })
  @ApiBadRequestResponse({ description: 'Senha fraca ou código inválido, vencido ou com tentativas esgotadas' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto.email, dto.code, dto.password);
    return { message: 'Senha trocada. Entre com a nova senha.' };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Token de acesso (15 min) no corpo; refresh token no cookie' })
  @ApiUnauthorizedResponse({ description: 'E-mail ou senha incorretos (mesma mensagem para os dois)' })
  @ApiForbiddenResponse({ description: 'Senha certa, mas o e-mail ainda não foi confirmado' })
  @ApiResponse({ status: HttpStatus.LOCKED, description: '3 senhas erradas seguidas: bloqueado por 15 min (igual exista a conta ou não)' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    return this.respond(response, await this.auth.login(dto.email, dto.password));
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Novo token de acesso; o refresh token é trocado' })
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    try {
      return this.respond(response, await this.auth.refresh(readCookie(request)));
    } catch (error) {
      if (error instanceof UnauthorizedException) response.clearCookie(COOKIE, { path: COOKIE_PATH });
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Encerra o login neste e em todos os tokens da mesma sessão' })
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(readCookie(request));
    response.clearCookie(COOKIE, { path: COOKIE_PATH });
  }

  private respond(response: Response, { refreshToken, ...session }: Session) {
    response.cookie(COOKIE, refreshToken, {
      httpOnly: true,
      secure: this.config.get('NODE_ENV', { infer: true }) === 'production',
      sameSite: 'strict',
      path: COOKIE_PATH,
      maxAge: REFRESH_TOKEN_TTL_MS,
    });
    return session;
  }
}
