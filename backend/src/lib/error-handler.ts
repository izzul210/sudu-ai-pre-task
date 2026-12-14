import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, notFound } from './errors.js';

export const handleUnknownRoute: RequestHandler = (req) => {
  throw notFound(`No route matches ${req.method} ${req.path}.`);
};

// Express recognises error handlers by their four parameters, so `_next` has to stay.
export const handleError: ErrorRequestHandler = (error, req, res, _next) => {
  const { status, code, message, details } = toAppError(error);
  if (status >= 500) req.log.error({ err: error }, 'Unhandled error');

  res.status(status).json({ error: { code, message, details } });
};

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  // Errors raised by Express and its JSON parser carry a status and sometimes a type.
  const { status, type } = (error ?? {}) as { status?: number; type?: string };

  if (type === 'entity.parse.failed') {
    return new AppError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  }
  if (type === 'entity.too.large') {
    return new AppError(413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.');
  }
  if (status && status >= 400 && status < 500) {
    return new AppError(status, 'BAD_REQUEST', 'The request could not be understood.');
  }
  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong on our side. Please try again.');
}
