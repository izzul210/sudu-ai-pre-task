export interface FieldError {
  field: string;
  message: string;
}

/** A failed request, with a message that is ready to show to the user. */
export class ApiError extends Error {
  readonly status: number;
  readonly details: FieldError[];

  constructor(status: number, message: string, details: FieldError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

interface SessionHooks {
  getToken: () => string | null;
  onSessionExpired: (message: string) => void;
}

// Set by main.ts. Keeps this file free of the auth store, which itself depends on the API.
let session: SessionHooks = { getToken: () => null, onSessionExpired: () => {} };

export function connectSession(hooks: SessionHooks): void {
  session = hooks;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
}

export async function request<T>(
  path: string,
  { method = 'GET', body }: RequestOptions = {},
): Promise<T> {
  const token = session.getToken();
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (body !== undefined) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'The server cannot be reached. Check your connection and try again.');
  }

  if (response.ok) return (await response.json()) as T;

  const error = await readError(response);
  if (response.status === 401 && token) session.onSessionExpired(error.message);
  throw error;
}

async function readError(response: Response): Promise<ApiError> {
  try {
    const { error } = await response.json();
    return new ApiError(response.status, error.message, error.details);
  } catch {
    // Not from our API, for example a proxy in front of it that could not reach it.
    return new ApiError(response.status, 'The server is not responding. Please try again shortly.');
  }
}

export const toMessage = (error: unknown): string =>
  error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
