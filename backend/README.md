# Backend

REST API backend for **IronFuel** (authentication, daily workouts, diet & macro tracking, and PostgreSQL persistence).

## Stack
- **Express** (`express`) — REST API server
- **Prisma** (`prisma`, `@prisma/client`, `@prisma/adapter-pg`) — ORM, schema, and migrations
- **PostgreSQL Driver** (`pg`) — Database connection pool
- **JWT** (`jsonwebtoken`) — Token-based authentication
- **bcryptjs** (`bcryptjs`) — Password hashing (12 salt rounds)
- **Helmet** (`helmet`) — Security HTTP headers
- **express-rate-limit** (`express-rate-limit`) — General & auth endpoint rate limiting
- **Nodemon** (`nodemon`) — Automatic restarts in development

## Auth Endpoints
- `POST /api/auth/register` — Create account (`name`, `email`, `password`, optional `goal`)
- `POST /api/auth/login` — Sign in (`email`, `password`) and receive JWT + user profile
- `GET /api/auth/me` — Verify Bearer JWT and return current user profile
- `GET /api/health` — Server and PostgreSQL health check

## Setup
1. Install dependencies (including `@prisma/adapter-pg`):
   ```bash
   npm install
   ```
2. Ensure your root `IronFuel/.env` has `DATABASE_URL` and `JWT_SECRET` set (see root `.env.example`).
3. Generate the Prisma client & run migrations (with PostgreSQL running):
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   ```
4. Start the development server with Nodemon:
   ```bash
   npm run dev
   ```
