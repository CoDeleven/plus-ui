/**
 * In-browser mock of the resource library API, dev server only. Switched on with
 * VITE_RESOURCE_LIBRARY_MOCK=true (see resRequest.ts). It follows the rules proposed in the developer
 * issue: required fields, no duplicate name in the same city, picker city -> country fallback,
 * cost rows kept apart from the record. Data lives in memory and resets on reload.
 */
import { ElMessage } from 'element-plus';
import type { RuoYiAjaxResult } from '@/utils/api-types';
import { findDuplicate, pickFrom } from '../rules';
import type { HotelVO, ResourceCostVO, ResourceType, ResourceVO } from '../types';
import type { ResRequestConfig } from './resRequest';
import { MOCK_DESTINATIONS, mockImageUrl, seedCosts, seedExperiences, seedHotels, seedSights } from './mockData';

const db: { rows: Record<ResourceType, ResourceVO[]>; costs: Record<string, ResourceCostVO[]>; seq: number } = {
  rows: { HOTEL: seedHotels(), SIGHT: seedSights(), EXPERIENCE: seedExperiences() },
  costs: seedCosts(),
  seq: 20000
};

const TYPES: Record<string, ResourceType> = { hotel: 'HOTEL', sight: 'SIGHT', experience: 'EXPERIENCE' };
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const nextId = () => ++db.seq;
const nowText = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

class MockError extends Error {}
const fail = (message: string): never => {
  throw new MockError(message);
};

const place = (id: unknown) => MOCK_DESTINATIONS.find(d => String(d.id) === String(id));

/** What the server adds to every VO: country/city names and picture URLs */
const toVo = (row: ResourceVO): ResourceVO => ({
  ...clone(row),
  countryName: place(row.countryId)?.name,
  cityName: row.cityId ? place(row.cityId)?.name : undefined,
  imageUrls: String(row.images || '')
    .split(',')
    .filter(Boolean)
    .map(mockImageUrl)
});

const findRow = (type: ResourceType, id: unknown) => db.rows[type].find(r => String(r.id) === String(id)) ?? fail('Record not found');

const list = (type: ResourceType, p: Record<string, any>) => {
  const keyword = String(p.keyword || '').toLowerCase();
  const rows = db.rows[type]
    .filter(r => !p.destinationId || String(r.countryId) === String(p.destinationId) || String(r.cityId) === String(p.destinationId))
    .filter(r => p.status === undefined || p.status === '' || String(r.status) === String(p.status))
    .filter(r => !p.hotelLevel || (r as HotelVO).hotelLevel === p.hotelLevel)
    .filter(r => !keyword || [r.name, r.nameLocal].some(v => String(v || '').toLowerCase().includes(keyword)))
    // Country, then city (country-wide records last), then sort order and name
    .toSorted(
      (a, b) =>
        String(place(a.countryId)?.name).localeCompare(String(place(b.countryId)?.name)) ||
        Number(!a.cityId) - Number(!b.cityId) ||
        String(place(a.cityId)?.name || '').localeCompare(String(place(b.cityId)?.name || '')) ||
        (a.sortOrder || 0) - (b.sortOrder || 0) ||
        a.name.localeCompare(b.name)
    );
  const pageNum = Number(p.pageNum || 1);
  const pageSize = Number(p.pageSize || 10);
  return { total: rows.length, rows: rows.slice((pageNum - 1) * pageSize, pageNum * pageSize).map(toVo) };
};

const validate = (type: ResourceType, body: any) => {
  if (!String(body.name || '').trim()) fail('Name is required');
  if (!body.countryId) fail('Country is required');
  const city = body.cityId ? place(body.cityId) : undefined;
  if (city && city.parentId && String(city.parentId) !== String(body.countryId)) fail('The city is not in the chosen country');
  if (type === 'HOTEL' && !body.cityId) fail('A hotel needs a city');
  if (type === 'HOTEL' && !body.hotelLevel) fail('Hotel level is required');
  if (String(body.tip || '').length > 200) fail('Good to know is at most 200 characters');
  if (String(body.intro || '').length > 500) fail('Intro is at most 500 characters');
  if (body.pricePerPerson !== undefined && body.pricePerPerson !== null && Number(body.pricePerPerson) < 0) fail('Price cannot be negative');
  const duplicate = findDuplicate(db.rows[type], body);
  if (duplicate) fail(`"${duplicate.name}" already exists in this ${body.cityId ? 'city' : 'country'} (id ${duplicate.id})`);
};

/** Cost fields are never stored on the record itself */
const stripCost = (body: any) => {
  const { costs: _costs, imageUrls: _urls, countryName: _cn, cityName: _ci, useCount: _uc, ...rest } = body;
  return rest;
};

const add = (type: ResourceType, body: any) => {
  validate(type, body);
  const row = { ...stripCost(clone(body)), id: nextId(), status: body.status ?? 1, useCount: 0, updateTime: nowText(), updateByName: 'Admin' } as ResourceVO;
  if (type === 'HOTEL') (row as HotelVO).roomTypes = ((row as HotelVO).roomTypes || []).map((room, i) => ({ ...room, id: room.id ?? nextId(), sortOrder: i }));
  db.rows[type].push(row);
  return row.id;
};

const update = (type: ResourceType, body: any) => {
  const row = findRow(type, body.id);
  validate(type, body);
  Object.assign(row, stripCost(clone(body)), { updateTime: nowText(), updateByName: 'Admin' });
  if (type === 'HOTEL') (row as HotelVO).roomTypes = ((row as HotelVO).roomTypes || []).map((room, i) => ({ ...room, id: room.id ?? nextId(), sortOrder: i }));
};

const remove = (type: ResourceType, ids: string) => {
  const set = new Set(ids.split(','));
  db.rows[type] = db.rows[type].filter(r => !set.has(String(r.id)));
};

const saveCosts = (type: ResourceType, id: unknown, body: any) => {
  const row = findRow(type, id);
  const costs: ResourceCostVO[] = body?.costs || [];
  costs.forEach(c => {
    if (!String(c.label || '').trim()) fail('Every cost row needs a label');
    if (!c.currency) fail('Every cost row needs a currency');
    if (c.dateFrom && c.dateTo && c.dateFrom > c.dateTo) fail('A season cannot end before it starts');
    if (type === 'HOTEL' && !c.roomTypeId) fail('Choose the room type of every hotel cost row');
  });
  db.costs[`${type}:${row.id}`] = costs.map(c => ({ ...clone(c), id: c.id ?? nextId() }));
};

const getCosts = (type: ResourceType, id: unknown) => {
  const row = findRow(type, id);
  const rooms = type === 'HOTEL' ? (row as HotelVO).roomTypes || [] : [];
  return (db.costs[`${type}:${row.id}`] || []).map(c => ({ ...clone(c), roomTypeName: rooms.find(r => String(r.id) === String(c.roomTypeId))?.name }));
};

type Handler = (match: RegExpMatchArray, params: Record<string, any>, body: any) => unknown;
const T = '(hotel|sight|experience)';
const routes: Array<[string, RegExp, Handler]> = [
  ['get', /^\/boxhilltravel_manager\/resource\/picker$/, (_m, p) => {
    const type = (String(p.type || 'HOTEL').toUpperCase() as ResourceType) || 'HOTEL';
    const dest = place(p.destinationId);
    const result = pickFrom(db.rows[type], { destinationId: p.destinationId, keyword: p.keyword, scope: p.scope, limit: Number(p.limit) || 50 }, dest);
    return {
      ...result,
      cityName: result.cityId ? place(result.cityId)?.name : undefined,
      countryName: result.countryId ? place(result.countryId)?.name : undefined,
      rows: result.rows.map(toVo)
    };
  }],
  ['get', new RegExp(`^/boxhilltravel_manager/resource/${T}/list$`), (m, p) => list(TYPES[m[1]], p)],
  ['put', new RegExp(`^/boxhilltravel_manager/resource/${T}/status$`), (m, _p, b) => {
    findRow(TYPES[m[1]], b.id).status = Number(b.status) === 1 ? 1 : 0;
  }],
  ['get', new RegExp(`^/boxhilltravel_manager/resource/${T}/(\\d+)/costs$`), m => getCosts(TYPES[m[1]], m[2])],
  ['put', new RegExp(`^/boxhilltravel_manager/resource/${T}/(\\d+)/costs$`), (m, _p, b) => saveCosts(TYPES[m[1]], m[2], b)],
  ['get', new RegExp(`^/boxhilltravel_manager/resource/${T}/(\\d+)$`), m => toVo(findRow(TYPES[m[1]], m[2]))],
  ['post', new RegExp(`^/boxhilltravel_manager/resource/${T}$`), (m, _p, b) => add(TYPES[m[1]], b)],
  ['put', new RegExp(`^/boxhilltravel_manager/resource/${T}$`), (m, _p, b) => update(TYPES[m[1]], b)],
  ['delete', new RegExp(`^/boxhilltravel_manager/resource/${T}/([\\d,]+)$`), (m) => remove(TYPES[m[1]], m[2])]
];

export const handleResourceMock = async <T>(config: ResRequestConfig): Promise<RuoYiAjaxResult<T>> => {
  await new Promise(resolve => setTimeout(resolve, 120));
  for (const [method, pattern, handler] of routes) {
    const match = config.method === method ? config.url.match(pattern) : null;
    if (!match) continue;
    try {
      const data = handler(match, config.params || {}, config.data || {}) as T;
      return { code: 200, msg: 'ok (mock)', data: data === undefined ? data : clone(data) };
    } catch (error) {
      const message = error instanceof MockError ? error.message : String(error);
      ElMessage({ message, type: 'error' });
      throw new Error(message, { cause: error });
    }
  }
  ElMessage({ message: `Mock: no handler for ${config.method.toUpperCase()} ${config.url}`, type: 'error' });
  throw new Error('Mock route not found');
};
