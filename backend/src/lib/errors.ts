export interface FieldError {
  field: string;
  message: string;
}

/** An error the client is meant to see. Anything else is reported as a generic 500. */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: FieldError[];

  constructor(status: number, code: string, message: string, details: FieldError[] = []) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const validationError = (details: FieldError[]) =>
  new AppError(400, 'VALIDATION_ERROR', 'Some fields are missing or invalid.', details);

export const unauthorized = (message: string) => new AppError(401, 'UNAUTHORIZED', message);

export const notFound = (message: string) => new AppError(404, 'NOT_FOUND', message);

export const conflict = (message: string) => new AppError(409, 'CONFLICT', message);

export const tooManyRequests = (message: string) =>
  new AppError(429, 'TOO_MANY_REQUESTS', message);
