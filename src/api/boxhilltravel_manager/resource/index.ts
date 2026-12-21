/**
 * Resource library API (hotels, sights, experiences). Paths follow the developer issue
 * "[Needs developer] Backend: resource library ..." (CoDeleven/holidays). Until the backend ships,
 * a developer can demo the screens with VITE_RESOURCE_LIBRARY_MOCK=true (see mock/resRequest.ts).
 */
import type { AxiosPromise } from '@/utils/api-types';
import type { PageResult } from '@/api/types';
import { resRequest } from './mock/resRequest';
import type {
  CostSheetVO,
  CostingSnapshot,
  PickerQuery,
  PickerResult,
  RateCardVO,
  ResourceCostVO,
  ResourceQuery,
  ResourceStatus,
  ResourceType,
  ResourceVO,
  SnapshotRequest
} from './types';

const BASE = '/boxhilltravel_manager/resource';

/** URL segment of each library */
export const RESOURCE_PATH: Record<ResourceType, string> = {
  HOTEL: 'hotel',
  SIGHT: 'sight',
  EXPERIENCE: 'experience',
  RESTAURANT: 'restaurant',
  VEHICLE: 'vehicle',
  GUIDE: 'guide',
  TRANSPORT: 'transport',
  SERVICE: 'service',
  PACKAGE: 'package'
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

/* ---------------- Rate cards (permission boxhilltravel_manager:resource:cost) ---------------- */

export const listRateCards = (): AxiosPromise<RateCardVO[]> => resRequest({ url: `${BASE}/rate-card/list`, method: 'get' });

export const getRateCard = (id: string | number): AxiosPromise<RateCardVO> => resRequest({ url: `${BASE}/rate-card/${id}`, method: 'get' });

/** Create (no id) or replace (with id) a whole rate card; permission boxhilltravel_manager:rate_card:edit */
export const saveRateCard = (data: RateCardVO): AxiosPromise<string | number> =>
  resRequest({ url: `${BASE}/rate-card`, method: data.id ? 'put' : 'post', data });

/** Everything a cost sheet needs for these places and records (rate cards, cost rows) */
export const getCostingSnapshot = (data: SnapshotRequest): AxiosPromise<CostingSnapshot> =>
  resRequest({ url: `${BASE}/costing-snapshot`, method: 'post', data });

/* ---------------- Cost sheet of a proposal version (staff only, never on the customer page) ---------------- */

/** The saved sheet, or null when none was saved yet */
export const getCostSheet = (versionId: string | number): AxiosPromise<CostSheetVO | null> =>
  resRequest({ url: `/boxhilltravel_manager/tm-proposal/versions/${versionId}/cost-sheet`, method: 'get' });

export const saveCostSheet = (versionId: string | number, data: Omit<CostSheetVO, 'versionId'>): AxiosPromise<void> =>
  resRequest({ url: `/boxhilltravel_manager/tm-proposal/versions/${versionId}/cost-sheet`, method: 'put', data });
