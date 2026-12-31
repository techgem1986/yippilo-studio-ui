import { YippiloHttpClient } from './http-client';

/**
 * Single HTTP transport: the SPA talks to the reviewed `/api/v1` contract through the first-party
 * session cookie. There is no in-browser mock transport (decision D4).
 */
export const httpClient = new YippiloHttpClient(import.meta.env.VITE_API_BASE_URL ?? '');
