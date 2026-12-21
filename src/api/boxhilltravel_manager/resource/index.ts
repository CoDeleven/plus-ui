/**
 * Resource library API (hotels, sights, experiences). Paths follow the developer issue
 * "[Needs developer] Backend: resource library ..." (CoDeleven/holidays). Until the backend ships,
 * a developer can demo the screens with VITE_RESOURCE_LIBRARY_MOCK=true (see mock/resRequest.ts).
 */
import type { AxiosPromise } from '@/utils/api-types';
import type { PageResult } from '@/api/types';
import { resRequest } from './mock/resRequest';
import type { PickerQuery, PickerResult, ResourceCostVO, ResourceQuery, ResourceStatus, ResourceType, ResourceVO } from './types';

const BASE = '/boxhilltravel_manager/resource';

/** URL segment of each library */
export const RESOURCE_PATH: Record<ResourceType, string> = {
  HOTEL: 'hotel',
  SIGHT: 'sight',
  EXPERIENCE: 'experience'
};

const url = (type: ResourceType, rest = '') => `${BASE}/${RESOURCE_PATH[type]}${rest}`;

export const listResource = <T extends ResourceVO>(type: ResourceType, query: ResourceQuery): AxiosPromise<PageResult<T>> =>
  resRequest({ url: url(type, '/list'), method: 'get', params: query as unknown as Record<string, unknown> });

export const getResource = <T extends ResourceVO>(type: ResourceType, id: string | number): AxiosPromise<T> =>
  resRequest({ url: url(type, `/${id}`), method: 'get' });

/** Returns the new id */
export const addResource = (type: ResourceType, data: Partial<ResourceVO>): AxiosPromise<string | number> =>
  resRequest({ url: url(type), method: 'post', data });

export const updateResource = (type: ResourceType, data: Partial<ResourceVO>): AxiosPromise<void> =>
  resRequest({ url: url(type), method: 'put', data });

export const changeResourceStatus = (type: ResourceType, id: string | number, status: ResourceStatus): AxiosPromise<void> =>
  resRequest({ url: url(type, '/status'), method: 'put', data: { id, status } });

export const delResource = (type: ResourceType, ids: Array<string | number> | string | number): AxiosPromise<void> =>
  resRequest({ url: url(type, `/${Array.isArray(ids) ? ids.join(',') : ids}`), method: 'delete' });

/** Cost rows of one record (permission boxhilltravel_manager:resource:cost) */
export const getResourceCosts = (type: ResourceType, id: string | number): AxiosPromise<ResourceCostVO[]> =>
  resRequest({ url: url(type, `/${id}/costs`), method: 'get' });

/** Replaces all cost rows of one record (permission boxhilltravel_manager:resource:cost) */
export const saveResourceCosts = (type: ResourceType, id: string | number, costs: ResourceCostVO[]): AxiosPromise<void> =>
  resRequest({ url: url(type, `/${id}/costs`), method: 'put', data: { costs } });

/** Quote editor picker: active records of a city, or of its country when the city has none */
export const pickResources = <T extends ResourceVO>(query: PickerQuery): AxiosPromise<PickerResult<T>> =>
  resRequest({ url: `${BASE}/picker`, method: 'get', params: query as unknown as Record<string, unknown> });
