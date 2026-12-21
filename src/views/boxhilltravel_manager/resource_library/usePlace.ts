/**
 * Country / city of a destination id (holidays_destination: level 2 = country, level 3 = city or
 * area whose parent_id is its country). Results are cached for the session.
 */
import { getDestination } from '@/api/boxhilltravel_manager/destination';
import { resourceMockOn } from '@/api/boxhilltravel_manager/resource/mock/resRequest';

export interface PlaceInfo {
  id: string | number;
  name: string;
  level?: number;
  parentId?: string | number;
}

const cache = new Map<string, Promise<PlaceInfo | undefined>>();

const load = async (id: string | number): Promise<PlaceInfo | undefined> => {
  if (resourceMockOn()) {
    const { MOCK_DESTINATIONS } = await import('@/api/boxhilltravel_manager/resource/mock/mockData');
    const row = MOCK_DESTINATIONS.find(d => String(d.id) === String(id));
    if (row) return row;
  }
  try {
    const res = await getDestination(id);
    const row = res.data;
    if (!row) return undefined;
    return { id: row.id, name: row.nameEn || row.name, level: Number(row.level), parentId: row.parentId };
  } catch {
    return undefined;
  }
};

export const resolvePlace = (id?: string | number | null): Promise<PlaceInfo | undefined> => {
  if (id === undefined || id === null || id === '') return Promise.resolve(undefined);
  const key = String(id);
  if (!cache.has(key)) cache.set(key, load(id));
  return cache.get(key) as Promise<PlaceInfo | undefined>;
};

/** Country and city ids of a place: a city gives both, a country only countryId, a continent nothing */
export const placeIds = (place?: PlaceInfo): { countryId?: string | number; cityId?: string | number } => {
  if (!place) return {};
  if (Number(place.level) >= 3) return { countryId: place.parentId, cityId: place.id };
  if (Number(place.level) === 2) return { countryId: place.id };
  return {};
};
