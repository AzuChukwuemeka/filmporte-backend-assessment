import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.use(helmet());

  app.enableCors({
    origin: configService.get<string>('CORS_ORIGIN') ?? '*',
    credentials: true,
  });

  app.setGlobalPrefix('api/v1');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Filmporte API')
    .setDescription(
      'Filmporte Backend Assessment project by Azu Chukwuemeka.\n\n' +
        'All endpoints are prefixed with `/api/v1` and unless marked Public, ' +
        'require a Bearer access token obtained from `POST /auth/login` or ' +
        '`POST /auth/register`. Successful responses are wrapped as ' +
        '`{ success: true, data }` (or `{ success: true, data, meta }` for ' +
        'paginated lists); errors are wrapped as `{ success: false, error }`.',
    )
    .setVersion('1.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Access token returned by /auth/login or /auth/register',
    })
    .addTag('Auth', 'Registration, login, and token lifecycle')
    .addTag('Movies', 'Producer catalog management and public movie browsing')
    .addTag('Purchases', 'Ticket purchases for viewers and producers')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });

  const port = configService.get<number>('PORT') ?? 3000;
  await app.listen(port);
  Logger.log(
    `Filmporte API running on http://localhost:${port}/api/v1`,
    'Bootstrap',
  );
  Logger.log(`Swagger docs at http://localhost:${port}/api/docs`, 'Bootstrap');
}
bootstrap().catch((error: unknown) => {
  Logger.error(
    'Failed to start application',
    error instanceof Error ? error.stack : String(error),
    'Bootstrap',
  );
  process.exit(1);
});
