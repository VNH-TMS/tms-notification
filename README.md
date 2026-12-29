# tms-notification

[![NestJS](https://img.shields.io/badge/NestJS-11.x-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![Web Push](https://img.shields.io/badge/Web%20Push-RFC%208292%20VAPID-5A0FC8)](#web-push-vapid)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4.8-010101?logo=socketdotio)](https://socket.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

Notification persistence, real-time Socket.IO delivery, and **Web Push (VAPID)** microservice for **VNH-TMS**.

---

## Architecture

```mermaid
flowchart LR
    SV["tms-task / tms-group / tms-chat"] -->|"x-internal-secret"| NO["tms-notification (:3040)\nNestJS + web-push"]
    NO --> DB[("PostgreSQL 16\ntms_notification")]
    NO -->|"/notification-ws"| CL["tms-client (online)"]
    NO -->|"VAPID / TLS"| PUSH["Apple APNs / Google FCM"]
```

## Core Capabilities

| Feature | Implementation Highlights |
| :--- | :--- |
| **In-App Notifications** | Persists notification records in PostgreSQL and emits Socket.IO updates strictly **after DB commit**. |
| **Web Push (VAPID)** | Zero-cost push delivery to iOS 16.4+ PWAs, Android, and desktop browsers via `web-push@4.0.0`. Automatically purges stale endpoints returning `404` / `410`. |
| **Deep-Link Routing** | Opens `/chat?roomId=<id>`, `/dashboard/groups/<groupId>`, or `/dashboard/invitations` directly when users tap notifications. |
| **Account-Safe Binding** | Supports unsubscribe on logout and rebind on login so shared devices never leak notifications between accounts. |
| **Chat Push Fast Path** | Exposes `POST /notifications/push/send` (`x-internal-secret`) for chat, voice, and `@mention` pushes without cluttering the in-app notification table. |

## Environment Variables

| Variable | Purpose |
| :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string for `tms_notification` |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | RFC 8292 Web Push signing keys |
| `VAPID_SUBJECT` | Contact URI (e.g. `mailto:admin@example.com`) |
| `INTERNAL_SERVICE_SECRET` | Shared secret guarding internal push/create endpoints |

## Local Development

```bash
cp .env.example .env
pnpm install
pnpm prisma generate
pnpm start:dev   # http://localhost:3040
```

## CI/CD

GitHub Actions builds and pushes Docker images to Docker Hub on pushes to `develop` and `main` (PR checks scoped to `main`, with `concurrency` enabled).
