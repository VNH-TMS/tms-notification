import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { NotificationService } from './notification.service';
import { CreateNotificationDto, CreateNotificationsBulkDto } from './dto';

@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Post()
  create(@Body() createNotificationDto: CreateNotificationDto) {
    return this.notificationService.create(createNotificationDto);
  }

  @Post('bulk')
  createBulk(@Body() createNotificationsBulkDto: CreateNotificationsBulkDto) {
    return this.notificationService.createBulk(createNotificationsBulkDto);
  }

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
  getUnreadCount(@Param('userId') userId: string) {
    return this.notificationService.getUnreadCount(userId);
  }

  @Patch(':id/read')
  markAsRead(@Param('id') id: string) {
    return this.notificationService.markAsRead(id);
  }

  @Patch(':userId/read-all')
  markAllAsRead(@Param('userId') userId: string) {
    return this.notificationService.markAllAsRead(userId);
  }
}