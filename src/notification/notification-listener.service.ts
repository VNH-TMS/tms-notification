import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { NotificationGateway } from './notification.gateway';

/** Redis Pub/Sub channel names */
const CHANNELS = {
  /** Per-user notification:  { userId, notification } */
  NOTIFICATION_USER: 'notification:user',
  /** Broadcast to all connected users */
  NOTIFICATION_BROADCAST: 'notification:broadcast',
} as const;

@Injectable()
export class NotificationListenerService implements OnModuleInit {
  private readonly logger = new Logger(NotificationListenerService.name);

  constructor(
    private readonly redis: RedisService,
    private readonly gateway: NotificationGateway,
  ) {}

  async onModuleInit() {
    const { subscriber } = this.redis;

    // Subscribe to channels
    await subscriber.subscribe(
      CHANNELS.NOTIFICATION_USER,
      CHANNELS.NOTIFICATION_BROADCAST,
    );
    this.logger.log(
      `Subscribed to Redis channels: ${Object.values(CHANNELS).join(', ')}`,
    );

    // Handle incoming messages
    subscriber.on('message', (channel: string, message: string) => {
      try {
        const data: unknown = JSON.parse(message);
        this.handleMessage(channel, data);
      } catch (err) {
        this.logger.error(`Failed to parse message on [${channel}]`, err);
      }
    });
  }

  private handleMessage(channel: string, data: unknown) {
    switch (channel) {
      case CHANNELS.NOTIFICATION_USER: {
        if (!this.isUserNotificationPayload(data)) {
          this.logger.warn(
            'notification:user message missing a string userId or notification',
          );
          return;
        }
        this.gateway.sendToUser(data.userId, 'notification', data.notification);
        break;
      }

      case CHANNELS.NOTIFICATION_BROADCAST: {
        this.gateway.broadcast('notification', data);
        break;
      }

      default:
        this.logger.warn(`Unhandled channel: ${channel}`);
    }
  }

  private isUserNotificationPayload(
    data: unknown,
  ): data is { userId: string; notification: unknown } {
    if (typeof data !== 'object' || data === null) {
      return false;
    }

    const payload = data as Record<string, unknown>;
    return (
      typeof payload.userId === 'string' &&
      payload.userId.length > 0 &&
      'notification' in payload
    );
  }
}
