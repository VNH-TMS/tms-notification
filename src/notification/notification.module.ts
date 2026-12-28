import { Module } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { NotificationController } from './notification.controller';
import { NotificationGateway } from './notification.gateway';
import { NotificationListenerService } from './notification-listener.service';
import { PushService } from './push.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [NotificationController],
  providers: [
    NotificationGateway,
    NotificationListenerService,
    PushService,
    NotificationService,
  ],
  exports: [NotificationService, NotificationGateway, PushService],
})
export class NotificationModule {}
