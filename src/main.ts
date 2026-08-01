import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { join } from 'path';
import { NestExpressApplication } from '@nestjs/platform-express';
import { randomBytes } from 'crypto';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const logger = new Logger('Bootstrap');

  const clearKey = randomBytes(16).toString('hex');
  process.env.CACHE_CLEAR_KEY = clearKey;
  logger.log(`🔑 Cache clear key: ${clearKey}`);

  app.useStaticAssets(join(__dirname, '..', 'public'));

  const config = new DocumentBuilder()
    .setTitle('PostFind - Fast Telegram Scraper')
    .setDescription('API for searching posts in Telegram channels (API documentation generated with Swagger)')
    .setVersion('1.0')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    customfavIcon: '/post_find.png',
    customSiteTitle: 'PostFind API',
    customCss: `
      .swagger-ui .info .title {
        display: flex;
        align-items: center;
        gap: 15px;
      }
      .swagger-ui .info .title::before {
        content: '';
        display: inline-block;
        width: 50px;
        height: 50px;
        background: url('/post_find.png') no-repeat center;
        background-size: cover;
        border-radius: 50%;
        flex-shrink: 0;
      }
    `,
  });

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();