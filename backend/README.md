# Backend

REST API backend for **Project_Gym** (daily workouts, diet & macro tracking, authentication, and PostgreSQL persistence).

## Installed Stack
- **Express** (`express`) — REST API server
- **Prisma** (`prisma`, `@prisma/client`) — ORM, schema, and migrations
- **PostgreSQL Driver** (`pg`) — Database connection pool
- **JWT** (`jsonwebtoken`) — Token-based authentication
- **bcryptjs** (`bcryptjs`) — Password hashing
- **Helmet** (`helmet`) — Security HTTP headers
- **express-rate-limit** (`express-rate-limit`) — API rate limiting
- **Nodemon** (`nodemon`) — Automatic restarts in development

## Setup
1. Copy `.env.example` to `.env` and update `DATABASE_URL` and `JWT_SECRET`.
2. Generate the Prisma client:
   ```bash
   npm run prisma:generate
   ```
3. Run database migrations (once PostgreSQL is running):
   ```bash
   npm run prisma:migrate
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
