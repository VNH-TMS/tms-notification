import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationGateway } from './notification.gateway';
import { PushService } from './push.service';
import { CreateNotificationDto, CreateNotificationsBulkDto } from './dto';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationGateway,
    private readonly pushService: PushService,
  ) {}

  async create(dto: CreateNotificationDto) {
    // Persist first; if this throws, nothing is emitted over Socket.IO.
    const notification = await this.prisma.notification.create({
      data: {
        ...dto,
        recipientScope: dto.recipientScope || 'individual',
      },
    });

    // Only push real-time to `user:${userId}` after the DB write succeeded.
    this.safeEmitToUser(notification.userId, notification);
    const pushUrl = this.resolvePushUrl(notification);
    void this.pushService.sendToUser(notification.userId, {
      title: notification.title || 'VNH-TMS',
      body: notification.message || 'Bạn có thông báo mới',
      url: pushUrl,
      tag: `notif-${notification.id}`,
    });

    return notification;
  }

  async createBulk(dto: CreateNotificationsBulkDto) {
    const { userIds, ...rest } = dto;
    const recipientScope = rest.recipientScope || 'individual';
    const data = userIds.map((userId) => ({
      ...rest,
      recipientScope,
      userId,
    }));
    const result = await this.prisma.notification.createMany({
      data,
      skipDuplicates: true,
    });

    // Only push real-time after createMany succeeded
    for (const userId of userIds) {
      this.safeEmitToUser(userId, {
        ...rest,
        recipientScope,
        userId,
      });
    }
    this.logger.debug(
      `Realtime bulk notification sent to ${userIds.length} users`,
    );
    void this.pushService.sendToUsers(userIds, {
      title: rest.title || 'VNH-TMS',
      body: rest.message || 'Bạn có thông báo mới',
      url: this.resolvePushUrl(rest),
      tag: `notif-bulk-${Date.now()}`,
    });

    return result;
  }

  private resolvePushUrl(item: {
    link?: string | null;
    entityType?: string | null;
    entityId?: string | null;
    type?: string | null;
  }): string {
    if (item.link && item.link.trim() && item.link.trim() !== '/dashboard') {
      return item.link.trim();
    }
    if (item.entityType === 'group' && item.entityId) {
      return `/dashboard/groups/${item.entityId}`;
    }
    if (
      item.entityType === 'invitation' ||
      (item.type && /invit/i.test(item.type))
    ) {
      return '/dashboard/invitations';
    }
    return '/dashboard';
  }

  /** Emit to `user:${userId}` without letting socket errors break the API call. */
  private safeEmitToUser(userId: string, payload: unknown): void {
    try {
      this.gateway.sendToUser(userId, 'notification', payload);
      this.logger.debug(`Realtime notification sent to user ${userId}`);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Failed to emit realtime notification to user ${userId}: ${reason}`,
      );
    }
  }

  async findByUserId(userId: string, isRead?: boolean) {
    const data = await this.prisma.notification.findMany({
      where: {
        userId,
        ...(isRead !== undefined && { isRead }),
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
    return { data, total: data.length };
  }

  async getUnreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: {
        userId,
        isRead: false,
      },
    });
    return { count };
  }

  async markAsRead(id: string, userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true, readAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException('Notification not found');
    }
    return { id, isRead: true };
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: {
        userId,
        isRead: false,
      },
      data: { isRead: true, readAt: new Date() },
    });
  }
}
