#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const nextBin = require.resolve('next/dist/bin/next');

const args = process.argv.slice(2);
const cmd = args[0] || 'start';
const env = { ...process.env };

if (cmd === 'start' || cmd === 'build') {
  env.NODE_ENV = 'production';
} else if (cmd === 'dev') {
  env.NODE_ENV = 'development';
}

// Ensure fresh SQLite persistent disks (e.g. Render /opt/render/project/src/data/dev.db) have schema pushed
if (cmd === 'start' && typeof env.DATABASE_URL === 'string' && env.DATABASE_URL.startsWith('file:')) {
  const relOrAbs = env.DATABASE_URL.slice('file:'.length).split('?')[0];
  const candidate = path.isAbsolute(relOrAbs) ? relOrAbs : path.resolve(process.cwd(), 'prisma', relOrAbs);
  const needsInit = !fs.existsSync(candidate) || fs.statSync(candidate).size < 4096;
  if (needsInit) {
    fs.mkdirSync(path.dirname(candidate), { recursive: true });
    const prismaBin = path.resolve(process.cwd(), 'node_modules', 'prisma', 'build', 'index.js');
    if (fs.existsSync(prismaBin)) {
      spawnSync(process.execPath, [prismaBin, 'db', 'push', '--skip-generate'], {
        stdio: 'inherit',
        env,
      });
    }
  }
}

const result = spawnSync(process.execPath, [nextBin, ...args], {
  stdio: 'inherit',
  env,
});

process.exit(result.status ?? 1);
