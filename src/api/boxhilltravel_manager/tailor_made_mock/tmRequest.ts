/**
 * Request helper for the tailor-made enquiry and proposal APIs (#142).
 *
 * Normally this is the same `request` every admin API uses. While the backend for #142 is not
 * deployed, a developer can demo the screens with an in-browser mock instead:
 *
 *   .env.development (or .env.development.local):  VITE_TAILOR_MADE_MOCK = true
 *
 * The mock only answers /boxhilltravel_manager/enquiry/* and /boxhilltravel_manager/tm-proposal/*,
 * keeps its data in memory (reset on page reload) and is only active on the dev server:
 * `import.meta.env.DEV` is false in production builds, so the mock is never used there.
 * To switch back to the real API, set the flag to false (or delete it) and restart `pnpm dev`.
 */
import request from '@/utils/request';
import type { AxiosPromise } from '@/utils/api-types';

export interface TmRequestConfig {
  url: string;
  method: 'get' | 'post' | 'put' | 'delete';
  params?: Record<string, unknown>;
  data?: unknown;
}

/** True when the dev server runs with VITE_TAILOR_MADE_MOCK=true */
export const tailorMadeMockOn = (): boolean => import.meta.env.DEV && import.meta.env.VITE_TAILOR_MADE_MOCK === 'true';

export const tmRequest = <T>(config: TmRequestConfig): AxiosPromise<T> => {
  if (import.meta.env.DEV && import.meta.env.VITE_TAILOR_MADE_MOCK === 'true') {
    return import('./mockServer').then(mock => mock.handleMockRequest<T>(config));
  }
  return request(config);
};
