import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  incrementRateLimit,
  createRateLimitHeaders,
  createRateLimitErrorResponse,
  getRateLimitConfig,
  getClientIdentifier,
  RateLimitConfig,
} from './rate-limit';

export type RateLimitType = 'auth' | 'checkout' | 'payment' | 'general' | 'webhook';

export interface RateLimitMiddlewareOptions {
  type: RateLimitType;
  customConfig?: Partial<RateLimitConfig>;
  useUserId?: boolean;
  skipPaths?: string[];
  skipMethods?: string[];
}

export function withRateLimit(
  handler: (request: NextRequest) => Promise<NextResponse>,
  options: RateLimitMiddlewareOptions
) {
  const { type, customConfig, useUserId = false, skipPaths = [], skipMethods = [] } = options;
  const config = { ...getRateLimitConfig(type), ...customConfig };

  return async (request: NextRequest): Promise<NextResponse> => {
    const { pathname } = new URL(request.url);

    if (skipPaths.some((path) => pathname.startsWith(path))) {
      return handler(request);
    }

    if (skipMethods.includes(request.method)) {
      return handler(request);
    }

    const identifier = getClientIdentifier(request, useUserId);

    try {
      const result = await incrementRateLimit(identifier, config);
      const headers = createRateLimitHeaders(result);

      if (!result.allowed) {
        return createRateLimitErrorResponse(result);
      }

      const response = await handler(request);

      Object.entries(headers).forEach(([key, value]) => {
        if (value !== undefined) {
          response.headers.set(key, value);
        }
      });

      return response;
    } catch (error) {
      console.warn('[RateLimit] Middleware error, failing open:', error);
      return handler(request);
    }
  };
}

export function createRateLimitMiddleware(options: RateLimitMiddlewareOptions) {
  return (handler: (request: NextRequest) => Promise<NextResponse>) => withRateLimit(handler, options);
}

export const authRateLimit = createRateLimitMiddleware({
  type: 'auth',
  useUserId: false,
});

export const checkoutRateLimit = createRateLimitMiddleware({
  type: 'checkout',
  useUserId: true,
});

export const paymentRateLimit = createRateLimitMiddleware({
  type: 'payment',
  useUserId: true,
});

export const generalApiRateLimit = createRateLimitMiddleware({
  type: 'general',
  useUserId: false,
});

export const webhookRateLimit = createRateLimitMiddleware({
  type: 'webhook',
  useUserId: false,
  skipMethods: ['GET', 'HEAD', 'OPTIONS'],
});