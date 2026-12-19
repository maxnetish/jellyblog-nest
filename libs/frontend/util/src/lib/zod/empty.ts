import { z } from 'zod';

/** Пустая строка в форме означает «поле очищено» — на бэкенд уходит `null`. */
export function emptyToNull<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => (value === '' ? null : value), schema);
}

/** Пустая строка в форме означает «поле не передано» — на бэкенд оно не уходит. */
export function emptyToUndefined<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => (value === '' ? undefined : value), schema);
}
