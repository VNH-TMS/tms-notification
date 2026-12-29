import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';

const defaultCorsOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  'https://app.clound.io.vn',
  'https://admin.clound.io.vn',
];

const corsOrigins = (process.env.WS_CORS_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  // Apply the same explicit allowlist to REST and Socket.IO requests.
  app.enableCors({
    origin: corsOrigins.length > 0 ? corsOrigins : defaultCorsOrigins,
    credentials: true,
  });

  const port = process.env.PORT ?? 3040;
  await app.listen(port);
  logger.log(`🚀 Notification service running on port ${port}`);
  logger.log(
    `🔌 WebSocket gateway available at ws://localhost:${port}/notifications`,
  );
}
void bootstrap();
