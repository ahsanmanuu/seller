import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { CircuitBreaker } from '@/lib/resilience/circuit-breaker';
import { buildSecureCookieOptions, isHttpsRequest } from '@/lib/security/cookies';
import { middleware } from '@/middleware';

describe('Production hardening: circuit breaker, cookies, bot shield, LB, and UX primitives', () => {
  it('transitions CircuitBreaker CLOSED -> OPEN -> HALF_OPEN -> CLOSED cleanly', async () => {
    const cb = new CircuitBreaker('test-svc', {
      failureThreshold: 2,
      resetTimeoutMs: 40,
      requestTimeoutMs: 500,
    });
    expect(cb.getState()).toBe('CLOSED');

    await cb.execute(async () => { throw new Error('boom1'); }, () => 'fb1');
    expect(cb.getState()).toBe('CLOSED');
    await cb.execute(async () => { throw new Error('boom2'); }, () => 'fb2');
    expect(cb.getState()).toBe('OPEN');

    // Short-circuits immediately while OPEN
    const fbRes = await cb.execute(async () => 'should-not-run', () => 'open-fb');
    expect(fbRes).toBe('open-fb');

    // Moves to HALF_OPEN after reset timeout and closes on success
    await new Promise((r) => setTimeout(r, 60));
    expect(cb.getState()).toBe('HALF_OPEN');
    const okRes = await cb.execute(async () => 'recovered');
    expect(okRes).toBe('recovered');
    expect(cb.getState()).toBe('CLOSED');
  });

  it('sets secure HttpOnly SameSite=Lax cookies on HTTPS requests', () => {
    const httpsReq = new NextRequest('https://dtechcart.in/api/buyer/auth/login', {
      headers: { host: 'dtechcart.in', 'x-forwarded-proto': 'https' },
    });
    expect(isHttpsRequest(httpsReq)).toBe(true);
    expect(buildSecureCookieOptions(httpsReq, 3600)).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
      maxAge: 3600,
    });

    const localReq = new NextRequest('http://localhost:3000/api/buyer/auth/login', {
      headers: { host: 'localhost:3000' },
    });
    expect(isHttpsRequest(localReq)).toBe(false);
    expect(buildSecureCookieOptions(localReq, 3600).secure).toBe(false);
  });

  it('blocks malicious exploit scanners in middleware while allowing legitimate browsers & crawlers', async () => {
    const evilReq = new NextRequest('https://dtechcart.in/api/orders', {
      headers: { host: 'dtechcart.in', 'user-agent': 'sqlmap/1.7' },
    });
    expect((await middleware(evilReq)).status).toBe(403);

    const botReq = new NextRequest('https://dtechcart.in/', {
      headers: { host: 'dtechcart.in', 'user-agent': 'Googlebot/2.1' },
    });
    expect((await middleware(botReq)).status).toBe(200);
  });

  it('ships horizontal scaling Render blueprint, Nginx LB config, and Redis hybrid adapter', () => {
    const renderYaml = fs.readFileSync(path.resolve(process.cwd(), 'render.yaml'), 'utf8');
    const nginxConf = fs.readFileSync(path.resolve(process.cwd(), 'nginx/sellerhub-lb.conf'), 'utf8');
    const redisLib = fs.readFileSync(path.resolve(process.cwd(), 'lib/redis.ts'), 'utf8');

    expect(renderYaml).toContain('numInstances: 2');
    expect(renderYaml).toContain('REDIS_URL');
    expect(nginxConf).toContain('least_conn;');
    expect(nginxConf).toContain('/api/realtime/events');
    expect(redisLib).toContain("require('ioredis')");
    expect(redisLib).toContain('getRedisMode');
  });

  it('ships skeleton loader, empty state, debounce, CLS guard, and optimistic UI helpers in synced assets', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'public/static/platform_theme.css'), 'utf8');
    const js = fs.readFileSync(path.resolve(process.cwd(), 'public/static/platform_theme.js'), 'utf8');
    expect(css).toContain('.sh-skeleton');
    expect(css).toContain('.sh-empty-state');
    expect(css).toContain('.sh-cv-auto');
    expect(js).toContain('window.shDebounce = function');
    expect(js).toContain('window.shSkeletonRows = function');
    expect(js).toContain('window.shEmptyState = function');
    expect(js).toContain('window.shOptimistic = function');
  });
});
