import { NextResponse, NextRequest } from 'next/server';
import { randomUUID } from 'crypto';
import { ConflictError } from '@/lib/errors/conflict-error';

export interface ResponseMeta {
  version: string;
  timestamp: string;
  requestId: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
  fieldErrors?: Record<string, string[]>;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta: ResponseMeta;
}

const API_VERSION = '1.0.0';

function createMeta(requestId: string, pagination?: ResponseMeta['pagination']): ResponseMeta {
  return {
    version: API_VERSION,
    timestamp: new Date().toISOString(),
    requestId,
    pagination,
  };
}

export function success<T>(data: T, meta?: Partial<ResponseMeta>): NextResponse<ApiResponse<T>> {
  const requestId = meta?.requestId || randomUUID();
  return NextResponse.json(
    {
      success: true,
      data,
      meta: createMeta(requestId, meta?.pagination),
    },
    {
      status: meta?.pagination ? 200 : 200,
      headers: {
        'x-request-id': requestId,
      },
    }
  );
}

export function successCompat<T extends object>(
  data: T,
  meta?: Partial<ResponseMeta>,
  status: number = 200
): NextResponse<ApiResponse<T> & T> {
  const requestId = meta?.requestId || randomUUID();
  return NextResponse.json(
    {
      ...(data as Record<string, unknown>),
      success: true,
      data,
      meta: createMeta(requestId, meta?.pagination),
    } as ApiResponse<T> & T,
    {
      status,
      headers: {
        'x-request-id': requestId,
      },
    }
  );
}

export function successEnvelope<T>(
  data: T,
  extras?: Record<string, unknown>,
  meta?: Partial<ResponseMeta>,
  status: number = 200
): NextResponse<ApiResponse<T>> {
  const requestId = meta?.requestId || randomUUID();
  return NextResponse.json(
    {
      ...(extras || {}),
      success: true,
      data,
      meta: createMeta(requestId, meta?.pagination),
    },
    {
      status,
      headers: {
        'x-request-id': requestId,
      },
    }
  );
}

export function created<T>(data: T, meta?: Partial<ResponseMeta>): NextResponse<ApiResponse<T>> {
  const requestId = meta?.requestId || randomUUID();
  return NextResponse.json(
    {
      success: true,
      data,
      meta: createMeta(requestId, meta?.pagination),
    },
    {
      status: 201,
      headers: {
        'x-request-id': requestId,
      },
    }
  );
}

export function error(
  code: string,
  message: string,
  statusCode: number,
  details?: unknown,
  fieldErrors?: Record<string, string[]>
): NextResponse<ApiResponse<never>> {
  const requestId = randomUUID();
  const safeMessage =
    typeof message === 'string'
      ? message
      : (message && typeof (message as any).message === 'string'
          ? (message as any).message
          : String(message || 'An unexpected error occurred'));
  return NextResponse.json(
    {
      success: false,
      message: safeMessage,
      error: {
        code,
        message: safeMessage,
        details,
        fieldErrors,
      },
      meta: createMeta(requestId),
    },
    {
      status: statusCode,
      headers: {
        'x-request-id': requestId,
      },
    }
  );
}

export function paginated<T>(
  data: T[],
  pagination: { page: number; limit: number; total: number },
  meta?: Partial<ResponseMeta>
): NextResponse<ApiResponse<T[]>> {
  const requestId = meta?.requestId || randomUUID();
  const totalPages = Math.ceil(pagination.total / pagination.limit);
  return NextResponse.json(
    {
      success: true,
      data,
      meta: createMeta(requestId, {
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        totalPages,
      }),
    },
    {
      status: 200,
      headers: {
        'x-request-id': requestId,
      },
    }
  );
}

export function normalizeError(err: unknown): ApiError {
  if (ConflictError.isConflictError(err)) {
    return {
      code: err.code || 'VERSION_CONFLICT',
      message: err.message,
      details: {
        serverVersion: err.serverVersion,
        clientVersion: err.clientVersion,
      },
    };
  }

  if (err instanceof Response) {
    return {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    };
  }

  if (err instanceof Error) {
    // Check for known error patterns
    const message = err.message;
    
    if (message.includes('validation') || message.includes('Validation')) {
      return { code: 'VALIDATION_ERROR', message };
    }
    if (message.includes('not found') || message.includes('Not found') || message.includes('404')) {
      return { code: 'NOT_FOUND', message };
    }
    if (message.includes('unauthorized') || message.includes('Unauthorized') || message.includes('401')) {
      return { code: 'UNAUTHORIZED', message };
    }
    if (message.includes('forbidden') || message.includes('Forbidden') || message.includes('403')) {
      return { code: 'FORBIDDEN', message };
    }
    if (message.includes('version conflict') || message.includes('versionConflict')) {
      return { code: 'VERSION_CONFLICT', message };
    }
    if (message.includes('rate limit') || message.includes('Rate limit') || message.includes('429')) {
      return { code: 'RATE_LIMITED', message };
    }
    if (message.includes('payment') && (message.includes('failed') || message.includes('declined'))) {
      return { code: 'PAYMENT_FAILED', message };
    }
    if (message.includes('webhook') && (message.includes('invalid') || message.includes('signature'))) {
      return { code: 'WEBHOOK_INVALID', message };
    }
    
    return { code: 'INTERNAL_ERROR', message };
  }

  return { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' };
}

export function withApiHandler<T = unknown>(
  handler: (request: NextRequest, requestId: string) => Promise<NextResponse<ApiResponse<T>>>
) {
  return async (request: NextRequest): Promise<NextResponse<ApiResponse<unknown>>> => {
    const requestId = randomUUID();
    try {
      return await handler(request, requestId);
    } catch (err) {
      const apiError = normalizeError(err);
      return NextResponse.json(
        {
          success: false,
          error: apiError,
          meta: createMeta(requestId),
        },
        {
          status: apiError.code === 'VALIDATION_ERROR' ? 400 :
                  apiError.code === 'NOT_FOUND' ? 404 :
                  apiError.code === 'UNAUTHORIZED' ? 401 :
                  apiError.code === 'FORBIDDEN' ? 403 :
                  apiError.code === 'VERSION_CONFLICT' ? 409 :
                  apiError.code === 'RATE_LIMITED' ? 429 :
                  apiError.code === 'PAYMENT_FAILED' ? 402 :
                  apiError.code === 'WEBHOOK_INVALID' ? 400 : 500,
          headers: {
            'x-request-id': requestId,
          },
        }
      );
    }
  };
}

export const ErrorCodes = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  VERSION_CONFLICT: 'VERSION_CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  WEBHOOK_INVALID: 'WEBHOOK_INVALID',
} as const;