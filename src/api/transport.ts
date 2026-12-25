import { YippiloHttpClient } from './http-client';

declare const __YIPPILO_API_MODE__: string | undefined;

/**
 * Explicit transport selection (plan item 1.3 / T005).
 *
 * `VITE_API_MODE=mock` keeps the in-memory prototype transport; `VITE_API_MODE=http` uses the
 * reviewed /api/v1 contract against the Spring Boot backend. There is no implicit fallback:
 * operations that are not migrated yet raise an explicit error in HTTP mode. The value is inlined
 * at build time via Vite `define` (see vite.config.ts).
 */
export type ApiMode = 'mock' | 'http';

function resolveMode(raw: unknown): ApiMode {
  return raw === 'http' ? 'http' : 'mock';
}

const compiledMode: string | undefined =
  typeof __YIPPILO_API_MODE__ === 'undefined' ? undefined : __YIPPILO_API_MODE__;

export const apiMode: ApiMode = resolveMode(compiledMode);
export const isHttpMode: boolean = apiMode === 'http';
export const httpClient = new YippiloHttpClient(import.meta.env.VITE_API_BASE_URL ?? '');
