import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const isDevelopment = process.env.NODE_ENV === 'development';
const isProduction = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

// Validate NODE_ENV is a standard value to prevent Next.js warning
const validNodeEnvs = ['development', 'production', 'test'];
const nodeEnv = validNodeEnvs.includes(process.env.NODE_ENV ?? '') 
  ? process.env.NODE_ENV 
  : (isDevelopment ? 'development' : isProduction ? 'production' : 'development');

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: nodeEnv === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (nodeEnv !== 'production') globalForPrisma.prisma = prisma;

// Configure SQLite WAL mode & busy_timeout once to avoid multi-query lock/timeout errors under load.
const sqliteInitKey = '__sellerhubSqlitePragmaInitialized' as const;
if (!(globalForPrisma as any)[sqliteInitKey]) {
  (globalForPrisma as any)[sqliteInitKey] = true;
  Promise.resolve()
    .then(async () => {
      await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
      await prisma.$queryRawUnsafe('PRAGMA busy_timeout = 10000;');
    })
    .catch(() => {});
}

