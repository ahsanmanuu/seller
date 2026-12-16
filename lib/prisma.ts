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

