/**
 * Request helper for the resource library API.
 *
 * Normally this is the same `request` every admin API uses. While the backend is not deployed, a
 * developer can demo the library pages and the quote-editor picker with an in-browser mock:
 *
 *   .env.development.local:  VITE_RESOURCE_LIBRARY_MOCK = true
 *
 * The mock only answers /boxhilltravel_manager/resource/*, keeps its data in memory (reset on page
 * reload) and is only active on the dev server: `import.meta.env.DEV` is false in production
 * builds, so the mock is never used there. Same pattern as VITE_TAILOR_MADE_MOCK.
 */
import request from '@/utils/request';
import type { AxiosPromise } from '@/utils/api-types';

export interface ResRequestConfig {
  url: string;
  method: 'get' | 'post' | 'put' | 'delete';
  params?: Record<string, unknown>;
  data?: unknown;
}

export { resourceMockOn } from './flag';

export const resRequest = <T>(config: ResRequestConfig): AxiosPromise<T> => {
  if (import.meta.env.DEV && import.meta.env.VITE_RESOURCE_LIBRARY_MOCK === 'true') {
    return import('./mockServer').then(mock => mock.handleResourceMock<T>(config));
  }
  return request(config);
};
