import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function errorHandler(err: any, req: Request, res: Response, _next: NextFunction) {
  // Handle Zod Validation Errors
  if (err instanceof ZodError) {
    const errorMessages = err.errors.map((e) => e.message);
    const combinedMessage = errorMessages.join('; ');

    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: combinedMessage || 'Invalid request data.',
        details: err.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
      },
    });
  }

  const statusCode = err.statusCode || (err.status >= 400 && err.status < 600 ? err.status : 500);
  const code = err.code || (statusCode === 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST');
  const message = err.message || 'An unexpected error occurred.';

  // Always log internal server errors on the server for diagnosis and monitoring
  if (statusCode >= 500) {
    console.error(`[EasyPay API Error ${statusCode}]:`, err);
  }

  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(process.env.NODE_ENV !== 'production' && err.stack ? { stack: err.stack } : {}),
    },
  });
}
