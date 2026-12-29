# tms-notification

Notification persistence, real-time Socket.IO delivery, and **Web Push (VAPID)** microservice for **VNH-TMS**, built with **NestJS**, **Prisma 7**, and **PostgreSQL 16**.

## Key Features

- **In-App Notifications:** Persists notification records in PostgreSQL and emits Socket.IO events strictly **after DB commit**.
- **Web Push (W3C Push API / VAPID):** Zero-cost push delivery via Apple APNs (iOS 16.4+ PWA) and Google FCM (Android/Desktop) using `web-push`. Automatically removes expired subscriptions (`404` / `410`).
- **Deep-Link Resolution:** Routes notification taps directly to `/chat?roomId=<id>`, `/dashboard/groups/<groupId>`, or `/dashboard/invitations`.
- **Account-Safe Subscriptions:** Supports explicit unsubscribe on logout and rebind on login so notifications never cross between accounts sharing a browser or device.
- **Internal Push Endpoint:** Provides `POST /notifications/push/send` protected by `x-internal-secret` for asynchronous chat/voice/mention push delivery without duplicating in-app notification rows.

## Tech Stack

- NestJS, TypeScript, Socket.IO `^4.8.3`
- Prisma `^7.8.0`, PostgreSQL `16` (`tms_notification` DB)
- `web-push ^4.0.0` (RFC 8292 VAPID)

## Local Development

```bash
cp .env.example .env         # Set DATABASE_URL, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, INTERNAL_SERVICE_SECRET
pnpm install
pnpm prisma generate
pnpm start:dev               # Runs on http://localhost:3040
```

## CI/CD

GitHub Actions builds and pushes the Docker image on pushes to `develop` and `main` (`concurrency` enabled, PR checks scoped to `main`).
