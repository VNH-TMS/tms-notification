import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  // Enable CORS for REST + WebSocket
  app.enableCors({
    origin: [
      'http://localhost:3000',
      'http://localhost:3001',
      'https://tms.vnhlab.com',
    ],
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
