import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { Server, Socket } from 'socket.io';

const defaultCorsOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  'https://app.clound.io.vn',
  'https://admin.clound.io.vn',
];

const corsOrigins = (process.env.WS_CORS_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

@WebSocketGateway({
  cors: {
    origin: corsOrigins.length > 0 ? corsOrigins : defaultCorsOrigins,
    credentials: true,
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
  private jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

  afterInit() {
    this.logger.log('NotificationGateway initialised (/notifications)');
  }

  async handleConnection(client: Socket): Promise<void> {
    try {
      const userId = await this.verifyAccessToken(this.getAccessToken(client));

      await client.join(`user:${userId}`);
      client.data.userId = userId;

      if (!this.userSockets.has(userId)) {
        this.userSockets.set(userId, new Set());
      }
      this.userSockets.get(userId)!.add(client.id);

      this.logger.log(
        `Client ${client.id} connected – user=${userId}  (online sockets: ${this.userSockets.get(userId)!.size})`,
      );
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : 'Unknown authentication error';
      this.logger.warn(
        `Client ${client.id} failed notification socket authentication: ${reason}`,
      );
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    const userId =
      typeof client.data.userId === 'string' ? client.data.userId : undefined;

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

  private getAccessToken(client: Socket): string {
    const authToken = client.handshake.auth?.['token'];
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.trim();
    }

    const authorization = client.handshake.headers.authorization;
    if (typeof authorization === 'string' && authorization.startsWith('Bearer ')) {
      return authorization.slice('Bearer '.length).trim();
    }

    const cookieHeader = client.handshake.headers.cookie;
    if (typeof cookieHeader === 'string' && cookieHeader.trim()) {
      for (const part of cookieHeader.split(';')) {
        const eqIdx = part.indexOf('=');
        if (eqIdx > 0) {
          const name = part.slice(0, eqIdx).trim();
          const value = part.slice(eqIdx + 1).trim();
          if (name === 'tms_access_token' && value) {
            return decodeURIComponent(value);
          }
        }
      }
    }

    throw new Error('Missing access token');
  }

  private async verifyAccessToken(token: string): Promise<string> {
    const { payload } = await jwtVerify(token, this.getJwks(), {
      algorithms: ['RS256'],
      issuer: this.getKeycloakIssuer(),
    });

    const configuredAud = process.env.KEYCLOAK_AUDIENCE?.trim();
    const audList = Array.isArray(payload.aud)
      ? payload.aud
      : typeof payload.aud === 'string'
        ? [payload.aud]
        : [];
    const validClient =
      payload.azp === 'tms-client' ||
      payload.azp === 'tms-admin' ||
      (configuredAud ? audList.includes(configuredAud) : true);

    if (!validClient) {
      throw new Error('JWT client or audience is not authorized');
    }

    if (typeof payload.sub !== 'string' || !payload.sub) {
      throw new Error('JWT is missing required subject claim');
    }

    return payload.sub;
  }

  private getJwks(): ReturnType<typeof createRemoteJWKSet> {
    if (!this.jwks) {
      const jwksUrl =
        process.env.KEYCLOAK_JWKS_URL?.trim() ||
        `${this.getKeycloakIssuer()}/protocol/openid-connect/certs`;
      this.jwks = createRemoteJWKSet(new URL(jwksUrl));
    }

    return this.jwks;
  }

  private getKeycloakIssuer(): string {
    const configuredIssuer = process.env.KEYCLOAK_ISSUER?.trim();
    if (configuredIssuer) {
      return configuredIssuer.replace(/\/$/, '');
    }

    const keycloakUrl = process.env.KEYCLOAK_URL?.trim().replace(/\/$/, '');
    const realm = process.env.KEYCLOAK_REALM?.trim();

    if (!keycloakUrl || !realm) {
      throw new Error(
        'KEYCLOAK_URL and KEYCLOAK_REALM (or KEYCLOAK_ISSUER) must be configured',
      );
    }

    return `${keycloakUrl}/realms/${realm}`;
  }

}
