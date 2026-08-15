import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: '*', // tightened at main.ts level via adapter config
  },
  namespace: '/notifications',
})
export class NotificationGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(NotificationGateway.name);

  @WebSocketServer()
  server!: Server;

  /** userId → Set<socketId> (one user may have multiple tabs) */
  private readonly userSockets = new Map<string, Set<string>>();

  afterInit() {
    this.logger.log('NotificationGateway initialised (/notifications)');
  }

  handleConnection(client: Socket) {
    // Client passes userId as query param: ?userId=xxx
    const userId = client.handshake.query['userId'] as string | undefined;

    if (!userId) {
      this.logger.warn(
        `Client ${client.id} connected without userId – disconnecting`,
      );
      client.disconnect(true);
      return;
    }

    // Join a room named after the userId
    void client.join(`user:${userId}`);

    // Track socket
    if (!this.userSockets.has(userId)) {
      this.userSockets.set(userId, new Set());
    }
    this.userSockets.get(userId)!.add(client.id);

    this.logger.log(
      `Client ${client.id} connected – user=${userId}  (online sockets: ${this.userSockets.get(userId)!.size})`,
    );
  }

  handleDisconnect(client: Socket) {
    const userId = client.handshake.query['userId'] as string | undefined;
    if (userId && this.userSockets.has(userId)) {
      this.userSockets.get(userId)!.delete(client.id);
      if (this.userSockets.get(userId)!.size === 0) {
        this.userSockets.delete(userId);
      }
    }
    this.logger.log(`Client ${client.id} disconnected`);
  }

  // ─── public helpers used by NotificationService / Listener ───

  /** Send a notification payload to a specific user (all their sockets) */
  sendToUser(userId: string, event: string, payload: unknown): void {
    this.server.to(`user:${userId}`).emit(event, payload);
    this.logger.debug(`Emitted [${event}] to user:${userId}`);
  }

  /** Broadcast to every connected client */
  broadcast(event: string, payload: unknown): void {
    this.server.emit(event, payload);
  }

  /** Check if a user currently has at least one open socket */
  isUserOnline(userId: string): boolean {
    return this.userSockets.has(userId);
  }
}
