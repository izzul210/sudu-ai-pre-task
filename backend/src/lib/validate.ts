import type { z } from 'zod';
import { validationError } from './errors.js';

/** Returns the parsed, typed input, or throws a 400 that names every field at fault. */
export function validate<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
): z.output<Schema> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;

  throw validationError(
    result.error.issues.map(({ path, message }) => ({ field: path.join('.'), message })),
  );
}
