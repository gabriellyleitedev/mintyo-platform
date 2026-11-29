import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { json, type Application } from 'express';
import helmet from 'helmet';
import type { Env } from './config/env.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';

// Corpo JSON de até 5 MB: a troca da lista inteira (PUT /transactions) leva milhares de lançamentos.
export const BODY_LIMIT = '5mb';

// Mesma configuração no servidor e nos testes e2e. A app é criada com bodyParser: false (o parser fica aqui).
export function configureApp<T extends INestApplication>(app: T): T {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  (app.getHttpAdapter().getInstance() as Application).set('trust proxy', config.get('TRUST_PROXY', { infer: true }));
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.use(json({ limit: BODY_LIMIT }));
  app.use(helmet());
  app.enableCors({ origin: config.get('CORS_ORIGINS', { infer: true }), credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();

  if (config.get('NODE_ENV', { infer: true }) !== 'production') {
    const documento = new DocumentBuilder().setTitle('Mintyo API').setVersion('1').build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, documento));
  }

  return app;
}
