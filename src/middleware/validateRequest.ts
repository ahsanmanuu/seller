/**
 * Centralized Zod Validation Middleware
 * Validates request body, query params, and route parameters against typed Zod schemas.
 * Rejects invalid payloads with descriptive error responses before reaching route handlers.
 */

import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';

export interface ValidationSchemas {
  body?: ZodSchema<any>;
  query?: ZodSchema<any>;
  params?: ZodSchema<any>;
}

export function validateRequest(schemas: ValidationSchemas) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (schemas.params) {
        const parsedParams = await schemas.params.parseAsync(req.params);
        req.params = parsedParams;
      }

      if (schemas.query) {
        const parsedQuery = await schemas.query.parseAsync(req.query);
        Object.defineProperty(req, "query", {
          value: parsedQuery,
          writable: true,
          configurable: true,
          enumerable: true,
        });
      }

      if (schemas.body) {
        const parsedBody = await schemas.body.parseAsync(req.body);
        req.body = parsedBody;
      }

      next();
    } catch (error: any) {
      if (error instanceof ZodError) {
        const formattedIssues = error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
          code: issue.code
        }));

        return res.status(400).json({
          success: false,
          error: 'Invalid Request Payload',
          details: formattedIssues,
          summary: formattedIssues.map(i => `${i.field || 'payload'}: ${i.message}`).join(', ')
        });
      }

      return res.status(400).json({
        success: false,
        error: error.message || 'Validation Failed'
      });
    }
  };
}

