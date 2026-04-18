# TMS Notification Service

Microservice quản lý thông báo trong TMS (Task Management System).

## Cấu trúc

- `src/` - Source code
- `config/` - Configuration files
- `docker/` - Docker configuration

## Yêu cầu

- Node.js 18+
- Redis 6+
- Message Queue (RabbitMQ/Kafka)
- Email service (SMTP)

## Cài đặt

```bash
npm install
```

## Chạy

```bash
npm start
```

## Phát triển

```bash
npm run dev
```

## Chức năng

- Email notifications
- Push notifications
- In-app notifications
- Notification scheduling
