/** True when the dev server runs with VITE_RESOURCE_LIBRARY_MOCK=true (never in production builds). No imports: the menu code uses it. */
export const resourceMockOn = (): boolean => import.meta.env.DEV && import.meta.env.VITE_RESOURCE_LIBRARY_MOCK === 'true';
