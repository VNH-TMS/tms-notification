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
import { CreateNotificationDto, CreateNotificationsBulkDto } from './dto';

@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  /* ──────────────── Internal / service-to-service ──────────────── */

  @Post()
  create(@Body() createNotificationDto: CreateNotificationDto) {
    return this.notificationService.create(createNotificationDto);
  }

  @Post('bulk')
  createBulk(@Body() createNotificationsBulkDto: CreateNotificationsBulkDto) {
    return this.notificationService.createBulk(createNotificationsBulkDto);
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