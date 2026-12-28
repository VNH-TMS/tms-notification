import {
  Body,
  Controller,
  Get,
  Headers,
  Patch,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { NotificationService } from './notification.service';
import { PushService, SubscribePushInput } from './push.service';
import { CreateNotificationDto, CreateNotificationsBulkDto } from './dto';

@Controller('notifications')
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly pushService: PushService,
  ) {}

  /* ──────────────── Internal / service-to-service ──────────────── */

  @Post()
  create(@Body() createNotificationDto: CreateNotificationDto) {
    return this.notificationService.create(createNotificationDto);
  }

  @Post('bulk')
  createBulk(@Body() createNotificationsBulkDto: CreateNotificationsBulkDto) {
    return this.notificationService.createBulk(createNotificationsBulkDto);
  }

  @Post('push/send')
  async sendPushOnly(
    @Body()
    body: {
      userIds?: string[];
      title?: string;
      body?: string;
      url?: string;
      tag?: string;
    },
  ) {
    const ids = Array.isArray(body?.userIds) ? body.userIds : [];
    await this.pushService.sendToUsers(ids, {
      title: body?.title || 'VNH-TMS',
      body: body?.body || '',
      url: body?.url || '/dashboard',
      tag: body?.tag,
    });
    return { ok: true };
  }

  /* ──────────────── Web Push (user-facing via gateway/BFF) ──────────────── */

  @Get('push/vapid-public-key')
  getVapidPublicKey() {
    return this.pushService.getPublicKey();
  }

  @Post('push/subscribe')
  subscribePush(
    @Headers('x-user-id') userId: string,
    @Headers('user-agent') uaHeader: string | undefined,
    @Body() body: SubscribePushInput,
  ) {
    if (!userId) throw new UnauthorizedException('Missing x-user-id header');
    return this.pushService.subscribe(userId, {
      ...body,
      userAgent: body?.userAgent ?? uaHeader,
    });
  }

  @Post('push/unsubscribe')
  unsubscribePush(
    @Headers('x-user-id') userId: string,
    @Body('endpoint') endpoint: unknown,
  ) {
    if (!userId) throw new UnauthorizedException('Missing x-user-id header');
    return this.pushService.unsubscribe(userId, endpoint);
  }

  /* ──────────────── User-facing (via gateway) ──────────────── */

  @Get('list')
  findByUser(
    @Headers('x-user-id') userId: string,
    @Query('isRead') isRead?: string,
  ) {
    if (!userId) throw new UnauthorizedException('Missing x-user-id header');
    return this.notificationService.findByUserId(
      userId,
      isRead ? isRead === 'true' : undefined,
    );
  }

  @Get('unread-count')
  getUnreadCount(@Headers('x-user-id') userId: string) {
    if (!userId) throw new UnauthorizedException('Missing x-user-id header');
    return this.notificationService.getUnreadCount(userId);
  }

  @Patch('mark-read')
  markAsRead(
    @Headers('x-user-id') userId: string,
    @Body('id') id: string,
  ) {
    if (!userId) throw new UnauthorizedException('Missing x-user-id header');
    return this.notificationService.markAsRead(id, userId);
  }

  @Patch('mark-all-read')
  markAllAsRead(@Headers('x-user-id') userId: string) {
    if (!userId) throw new UnauthorizedException('Missing x-user-id header');
    return this.notificationService.markAllAsRead(userId);
  }
}