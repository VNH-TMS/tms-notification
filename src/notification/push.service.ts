import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import * as webpush from 'web-push';
import { PrismaService } from '../prisma/prisma.service';

export interface PushMessagePayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export interface SubscribePushInput {
  endpoint?: unknown;
  keys?: {
    p256dh?: unknown;
    auth?: unknown;
  };
  userAgent?: unknown;
}

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private readonly enabled: boolean;
  private readonly publicKey: string;

  constructor(private readonly prisma: PrismaService) {
    const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
    const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
    const subject = (
      process.env.VAPID_SUBJECT || 'mailto:admin@clound.io.vn'
    ).trim();

    this.publicKey = publicKey;
    if (publicKey && privateKey) {
      try {
        webpush.setVapidDetails(subject, publicKey, privateKey);
        this.enabled = true;
        this.logger.log('Web Push (VAPID) initialized');
      } catch (err) {
        this.enabled = false;
        this.logger.error(
          `Invalid VAPID keys configured — Web Push disabled: ${err}`,
        );
      }
    } else {
      this.enabled = false;
      this.logger.warn(
        'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not configured — Web Push delivery is disabled',
      );
    }
  }

  getPublicKey(): { enabled: boolean; publicKey: string | null } {
    return {
      enabled: this.enabled,
      publicKey: this.enabled ? this.publicKey : null,
    };
  }

  async subscribe(userId: string, input: SubscribePushInput) {
    const endpoint =
      typeof input?.endpoint === 'string' ? input.endpoint.trim() : '';
    const p256dh =
      typeof input?.keys?.p256dh === 'string' ? input.keys.p256dh.trim() : '';
    const auth =
      typeof input?.keys?.auth === 'string' ? input.keys.auth.trim() : '';
    const userAgent =
      typeof input?.userAgent === 'string'
        ? input.userAgent.trim().slice(0, 512)
        : null;

    if (!endpoint || !endpoint.startsWith('https://') || !p256dh || !auth) {
      throw new BadRequestException('Invalid Web Push subscription payload');
    }

    await this.prisma.pushSubscription.upsert({
      where: { endpoint },
      update: {
        userId,
        p256dh,
        auth,
        userAgent,
      },
      create: {
        userId,
        endpoint,
        p256dh,
        auth,
        userAgent,
      },
    });

    return { ok: true };
  }

  async unsubscribe(userId: string, endpointRaw: unknown) {
    const endpoint =
      typeof endpointRaw === 'string' ? endpointRaw.trim() : '';
    if (!endpoint) {
      throw new BadRequestException('Subscription endpoint is required');
    }

    await this.prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });

    return { ok: true };
  }

  async sendToUser(userId: string, payload: PushMessagePayload): Promise<void> {
    if (!this.enabled || !userId) return;
    await this.sendToUsers([userId], payload);
  }

  async sendToUsers(
    userIds: string[],
    payload: PushMessagePayload,
  ): Promise<void> {
    if (!this.enabled) return;
    const uniqueIds = [...new Set(userIds.filter(Boolean))];
    if (uniqueIds.length === 0) return;

    let subs: Array<{
      id: string;
      endpoint: string;
      p256dh: string;
      auth: string;
    }> = [];
    try {
      subs = await this.prisma.pushSubscription.findMany({
        where: { userId: { in: uniqueIds } },
        select: { id: true, endpoint: true, p256dh: true, auth: true },
      });
    } catch (err) {
      this.logger.warn(`Failed querying push subscriptions: ${err}`);
      return;
    }

    if (subs.length === 0) return;

    const serialized = JSON.stringify({
      title: payload.title || 'VNH-TMS',
      body: payload.body || '',
      url: payload.url || '/dashboard',
      tag: payload.tag || 'vnh-tms-notif',
    });

    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            serialized,
            { TTL: 86400 },
          );
        } catch (err) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await this.prisma.pushSubscription
              .deleteMany({ where: { id: sub.id } })
              .catch(() => undefined);
            this.logger.debug(`Removed expired push subscription ${sub.id}`);
          } else {
            this.logger.warn(
              `Web Push delivery failed (status=${statusCode ?? 'unknown'}): ${err}`,
            );
          }
        }
      }),
    );
  }
}
