import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis, { RedisOptions } from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);

  /** Normal command client (publish, get, set …) */
  public readonly client: Redis;

  /** Dedicated subscriber – once subscribe() is called it can ONLY
   *  receive messages, so we keep a separate instance. */
  public readonly subscriber: Redis;

  constructor(private readonly config: ConfigService) {
    const host = this.config.get<string>('REDIS_HOST', 'localhost');
    const port = this.config.get<number>('REDIS_PORT', 6379);
    const password = this.config.get<string>('REDIS_PASSWORD', '');

    const opts: RedisOptions = {
      host,
      port,
      ...(password ? { password } : {}),
      retryStrategy: (times: number) => Math.min(times * 200, 5000),
      maxRetriesPerRequest: null, // required for subscriber
    };

    this.client = new Redis(opts);
    this.subscriber = new Redis(opts);

    this.client.on('connect', () =>
      this.logger.log(`Redis client connected ${host}:${port}`),
    );
    this.client.on('error', (err) =>
      this.logger.error('Redis client error', err),
    );
    this.subscriber.on('connect', () =>
      this.logger.log(`Redis subscriber connected ${host}:${port}`),
    );
    this.subscriber.on('error', (err) =>
      this.logger.error('Redis subscriber error', err),
    );
  }

  /** Publish JSON payload to a Redis channel */
  async publish(channel: string, data: unknown): Promise<void> {
    await this.client.publish(channel, JSON.stringify(data));
  }

  async onModuleDestroy() {
    await this.client.quit();
    await this.subscriber.quit();
    this.logger.log('Redis connections closed');
  }
}
