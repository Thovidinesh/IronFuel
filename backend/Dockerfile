# IronFuel Node.js Backend for Google Cloud Run
FROM node:22-slim

WORKDIR /app

ENV NODE_ENV=production \
    PORT=8080

# Install dependencies (includes Prisma CLI for prisma generate & Cloud Run migrate jobs)
COPY package.json package-lock.json ./
RUN npm ci && npm cache clean --force

# Copy Prisma schema/config and generate Prisma Client
COPY prisma.config.mjs ./
COPY prisma ./prisma
RUN npx prisma generate

# Copy application source
COPY src ./src

# Prepare writable logs directory and drop root privileges
RUN mkdir -p /app/logs && chown -R node:node /app
USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "src/server.js"]
