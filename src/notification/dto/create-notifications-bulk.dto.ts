export class CreateNotificationsBulkDto {
  userIds!: string[];
  triggerType!: string;
  recipientScope!: string;
  title?: string;
  message?: string;
  link?: string;
  entityType?: string;
  entityId?: string;
  actorId?: string;
}
