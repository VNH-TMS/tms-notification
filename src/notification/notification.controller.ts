import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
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
    @Headers('x-user-id') _userId: string,
    @Body('id') id: string,
  ) {
    if (!_userId) throw new UnauthorizedException('Missing x-user-id header');
    return this.notificationService.markAsRead(id);
  }

  @Patch('mark-all-read')
  markAllAsRead(@Headers('x-user-id') userId: string) {
    if (!userId) throw new UnauthorizedException('Missing x-user-id header');
    return this.notificationService.markAllAsRead(userId);
  }

  /* ──────────────── Legacy path-based (backward compat) ──────────────── */

  @Get(':userId')
  findByUserId(
    @Param('userId') userId: string,
    @Query('isRead') isRead?: string,
  ) {
    return this.notificationService.findByUserId(
      userId,
      isRead ? isRead === 'true' : undefined,
    );
  }

  @Get(':userId/unread-count')
  getUnreadCountLegacy(@Param('userId') userId: string) {
    return this.notificationService.getUnreadCount(userId);
  }

  @Patch(':id/read')
  markAsReadLegacy(@Param('id') id: string) {
    return this.notificationService.markAsRead(id);
  }

  @Patch(':userId/read-all')
  markAllAsReadLegacy(@Param('userId') userId: string) {
    return this.notificationService.markAllAsRead(userId);
  }
}