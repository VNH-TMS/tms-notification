import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationGateway } from './notification.gateway';
import { CreateNotificationDto, CreateNotificationsBulkDto } from './dto';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationGateway,
  ) {}

  async create(dto: CreateNotificationDto) {
    const notification = await this.prisma.notification.create({
      data: { ...dto },
    });

    // Push real-time to the target user
    this.gateway.sendToUser(dto.userId, 'notification', notification);
    this.logger.debug(`Realtime notification sent to user ${dto.userId}`);

    return notification;
  }

  async createBulk(dto: CreateNotificationsBulkDto) {
    const { userIds, ...rest } = dto;
    const data = userIds.map((userId) => ({
      ...rest,
      userId,
    }));
    const result = await this.prisma.notification.createMany({
      data,
      skipDuplicates: true,
    });

    // Push real-time to each target user
    for (const userId of userIds) {
      this.gateway.sendToUser(userId, 'notification', {
        ...rest,
        userId,
      });
    }
    this.logger.debug(
      `Realtime bulk notification sent to ${userIds.length} users`,
    );

    return result;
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
