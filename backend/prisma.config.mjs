import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'prisma/config'

const envPath = path.resolve(process.cwd(), '.env')
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath)
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://user:password@localhost:5432/project_gym',
  },
})
