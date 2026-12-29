/**
 * Reusable Circuit Breaker (CLOSED -> OPEN -> HALF_OPEN) for external services
 * such as Supabase, payment gateways, courier APIs, and SMTP/webhook calls.
 */

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  resetTimeoutMs?: number;
  requestTimeoutMs?: number;
}

export interface CircuitBreakerSnapshot {
  name: string;
  state: CircuitState;
  failures: number;
  successes: number;
  openedAt: string | null;
  lastFailureAt: string | null;
  lastError: string | null;
}

export class CircuitBreaker {
  public readonly name: string;
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private readonly requestTimeoutMs: number;

  private state: CircuitState = 'CLOSED';
  private failures = 0;
  private successes = 0;
  private openedAtMs: number | null = null;
  private lastFailureAtMs: number | null = null;
  private lastError: string | null = null;

  constructor(name: string, options: CircuitBreakerOptions = {}) {
    this.name = name;
    this.failureThreshold = options.failureThreshold ?? 5;
    this.resetTimeoutMs = options.resetTimeoutMs ?? 30_000;
    this.requestTimeoutMs = options.requestTimeoutMs ?? 8_000;
  }

  public getState(): CircuitState {
    if (this.state === 'OPEN' && this.openedAtMs !== null) {
      if (Date.now() - this.openedAtMs >= this.resetTimeoutMs) {
        this.state = 'HALF_OPEN';
      }
    }
    return this.state;
  }

  public snapshot(): CircuitBreakerSnapshot {
    return {
      name: this.name,
      state: this.getState(),
      failures: this.failures,
      successes: this.successes,
      openedAt: this.openedAtMs ? new Date(this.openedAtMs).toISOString() : null,
      lastFailureAt: this.lastFailureAtMs ? new Date(this.lastFailureAtMs).toISOString() : null,
      lastError: this.lastError,
    };
  }

  public reset(): void {
    this.state = 'CLOSED';
    this.failures = 0;
    this.openedAtMs = null;
    this.lastError = null;
  }

  public async execute<T>(fn: () => Promise<T>, fallback?: () => T | Promise<T>): Promise<T> {
    const current = this.getState();
    if (current === 'OPEN') {
      if (fallback) return await fallback();
      throw new Error(`Circuit breaker [${this.name}] is OPEN`);
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const result = await Promise.race([
        fn(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`Circuit breaker [${this.name}] timeout after ${this.requestTimeoutMs}ms`)),
            this.requestTimeoutMs
          );
        }),
      ]);
      this.onSuccess();
      return result;
    } catch (err: any) {
      this.onFailure(err);
      if (fallback) return await fallback();
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private onSuccess(): void {
    this.successes++;
    this.failures = 0;
    this.state = 'CLOSED';
    this.openedAtMs = null;
    this.lastError = null;
  }

  private onFailure(err: unknown): void {
    this.failures++;
    this.lastFailureAtMs = Date.now();
    this.lastError = String((err as any)?.message || err || 'Unknown error').slice(0, 200);
    if (this.state === 'HALF_OPEN' || this.failures >= this.failureThreshold) {
      this.state = 'OPEN';
      this.openedAtMs = Date.now();
    }
  }
}

const REGISTRY = new Map<string, CircuitBreaker>();

export function getCircuitBreaker(name: string, options?: CircuitBreakerOptions): CircuitBreaker {
  let cb = REGISTRY.get(name);
  if (!cb) {
    cb = new CircuitBreaker(name, options);
    REGISTRY.set(name, cb);
  }
  return cb;
}

export function getAllCircuitBreakerSnapshots(): CircuitBreakerSnapshot[] {
  return Array.from(REGISTRY.values()).map((cb) => cb.snapshot());
}
