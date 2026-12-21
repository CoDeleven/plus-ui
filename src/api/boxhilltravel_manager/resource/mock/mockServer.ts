/**
 * In-browser mock of the resource library API, dev server only. Switched on with
 * VITE_RESOURCE_LIBRARY_MOCK=true (see resRequest.ts). It follows the rules in the developer issue
 * (holidays#251): required fields, no duplicates, picker city -> country fallback, cost rows kept
 * apart from the record, imported records hidden until checked and given a picture, rate cards,
 * costing snapshot and cost sheets. Data lives in memory and resets on reload. All numbers are fake.
 */
import { ElMessage } from 'element-plus';
import type { RuoYiAjaxResult } from '@/utils/api-types';
import { findDuplicate, pickFrom } from '../rules';
import type { AnyResource, CostSheetVO, CostingSnapshot, HotelVO, RateCardVO, ResourceCostVO, ResourceType, ResourceVO, SnapshotRequest } from '../types';
import type { ResRequestConfig } from './resRequest';
import {
  MOCK_DESTINATIONS,
  mockImageUrl,
  seedCosts,
  seedExperiences,
  seedGuides,
  seedHotels,
  seedImportedSight,
  seedPackages,
  seedRateCards,
  seedRestaurants,
  seedServices,
  seedSights,
  seedTransports,
  seedVehicles
} from './mockData';

const db: {
  rows: Record<ResourceType, ResourceVO[]>;
  costs: Record<string, ResourceCostVO[]>;
  rateCards: RateCardVO[];
  costSheets: Record<string, CostSheetVO>;
  seq: number;
} = {
  rows: {
    HOTEL: seedHotels(),
    SIGHT: [...seedSights(), seedImportedSight()],
    EXPERIENCE: seedExperiences(),
    RESTAURANT: seedRestaurants(),
    VEHICLE: seedVehicles(),
    GUIDE: seedGuides(),
    TRANSPORT: seedTransports(),
    SERVICE: seedServices(),
    PACKAGE: seedPackages()
  },
  costs: seedCosts(),
  rateCards: seedRateCards(),
  costSheets: {},
  seq: 20000
};

const TYPES: Record<string, ResourceType> = {
  hotel: 'HOTEL',
  sight: 'SIGHT',
  experience: 'EXPERIENCE',
  restaurant: 'RESTAURANT',
  vehicle: 'VEHICLE',
  guide: 'GUIDE',
  transport: 'TRANSPORT',
  service: 'SERVICE',
  package: 'PACKAGE'
};
const PICTURE_TYPES: ResourceType[] = ['HOTEL', 'SIGHT', 'EXPERIENCE', 'RESTAURANT', 'VEHICLE', 'GUIDE', 'PACKAGE'];
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const nextId = () => ++db.seq;
const nowText = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

class MockError extends Error {}
const fail = (message: string): never => {
  throw new MockError(message);
};

const place = (id: unknown) => MOCK_DESTINATIONS.find(d => String(d.id) === String(id));
const any = (row: ResourceVO) => row as AnyResource;

/** What the server adds to every VO: place names and picture URLs */
const toVo = (row: ResourceVO): ResourceVO => ({
  ...clone(row),
  countryName: place(row.countryId)?.name,
  cityName: row.cityId ? place(row.cityId)?.name : undefined,
  ...(any(row).toCityId ? { toCityName: place(any(row).toCityId)?.name } : {}),
  imageUrls: String(row.images || '')
    .split(',')
    .filter(Boolean)
    .map(mockImageUrl)
});

const findRow = (type: ResourceType, id: unknown) => db.rows[type].find(r => String(r.id) === String(id)) ?? fail('Record not found');

const list = (type: ResourceType, p: Record<string, any>) => {
  const keyword = String(p.keyword || '').toLowerCase();
  const rows = db.rows[type]
    .filter(r => !p.destinationId || String(r.countryId) === String(p.destinationId) || String(r.cityId) === String(p.destinationId) || String(any(r).toCityId) === String(p.destinationId))
    .filter(r => p.status === undefined || p.status === '' || String(r.status) === String(p.status))
    .filter(r => !p.hotelLevel || (r as HotelVO).hotelLevel === p.hotelLevel)
    .filter(r => String(p.needsReview) !== 'true' || r.needsReview)
    .filter(r => !keyword || [r.name, r.nameLocal].some(v => String(v || '').toLowerCase().includes(keyword)))
    // Records to check first, then country, city (country-wide last), sort order and name
    .toSorted(
      (a, b) =>
        Number(!!b.needsReview) - Number(!!a.needsReview) ||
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

const CITY_REQUIRED: ResourceType[] = ['HOTEL', 'TRANSPORT'];

const validate = (type: ResourceType, body: any) => {
  if (!String(body.name || '').trim()) fail('Name is required');
  if (!body.countryId) fail('Country is required');
  const city = body.cityId ? place(body.cityId) : undefined;
  if (city && city.parentId && String(city.parentId) !== String(body.countryId)) fail('The city is not in the chosen country');
  if (CITY_REQUIRED.includes(type) && !body.cityId) fail(type === 'HOTEL' ? 'A hotel needs a city' : 'An intercity leg needs a from city');
  if (type === 'HOTEL' && !body.hotelLevel) fail('Hotel level is required');
  if (type === 'TRANSPORT') {
    if (!body.toCityId) fail('An intercity leg needs a to city');
    if (String(body.toCityId) === String(body.cityId)) fail('From and to must be different cities');
    if (!body.mode) fail('Choose how to travel');
  }
  if (type === 'SERVICE' && (!body.category || !body.unit)) fail('Category and unit are required');
  if (type === 'PACKAGE' && !(Number(body.nights) >= 1)) fail('A package covers at least one night');
  if (String(body.tip || '').length > 200) fail('Good to know is at most 200 characters');
  if (String(body.intro || '').length > 500) fail('Intro is at most 500 characters');
  // An imported record becomes visible only when it has a picture
  if (Number(body.status) === 1 && body.origin === 'IMPORT' && PICTURE_TYPES.includes(type) && !String(body.images || '').trim()) {
    fail('Add a picture before making an imported record active');
  }
  const duplicate = findDuplicate(db.rows[type], body);
  if (duplicate) fail(`"${duplicate.name}" already exists in this ${body.cityId ? 'city' : 'country'} (id ${duplicate.id})`);
};

/** Cost fields and server-filled fields are never stored on the record itself */
const stripCost = (body: any) => {
  const { costs: _costs, imageUrls: _urls, countryName: _cn, cityName: _ci, toCityName: _to, useCount: _uc, ...rest } = body;
  return rest;
};

const add = (type: ResourceType, body: any) => {
  validate(type, body);
  const row = { ...stripCost(clone(body)), id: nextId(), status: body.status ?? 1, origin: 'MANUAL', useCount: 0, updateTime: nowText(), updateByName: 'Admin' } as ResourceVO;
  if (type === 'HOTEL') (row as HotelVO).roomTypes = ((row as HotelVO).roomTypes || []).map((room, i) => ({ ...room, id: room.id ?? nextId(), sortOrder: i }));
  db.rows[type].push(row);
  return row.id;
};

const update = (type: ResourceType, body: any) => {
  const row = findRow(type, body.id);
  validate(type, { ...body, origin: row.origin });
  // Activating a checked import clears "needs review"
  const reviewed = row.needsReview && Number(body.status) === 1 ? { needsReview: false } : {};
  Object.assign(row, stripCost(clone(body)), reviewed, { updateTime: nowText(), updateByName: 'Admin' });
  if (type === 'HOTEL') (row as HotelVO).roomTypes = ((row as HotelVO).roomTypes || []).map((room, i) => ({ ...room, id: room.id ?? nextId(), sortOrder: i }));
};

const changeStatus = (type: ResourceType, body: any) => {
  const row = findRow(type, body.id);
  const status = Number(body.status) === 1 ? 1 : 0;
  if (status === 1 && row.origin === 'IMPORT' && PICTURE_TYPES.includes(type) && !String(row.images || '').trim()) fail('Add a picture before making an imported record active');
  row.status = status;
  if (status === 1) row.needsReview = false;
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
    if (!c.kind || !c.unit) fail('Every cost row needs a kind and a unit');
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

/* ---------------- rate cards ---------------- */

const cardVo = (card: RateCardVO): RateCardVO => ({
  ...clone(card),
  countryName: place(card.countryId)?.name,
  cityGroups: card.cityGroups.map(g => ({ ...g, cityNames: g.cityIds.map(id => place(id)?.name || String(id)) }))
});

const saveCard = (body: RateCardVO) => {
  if (!body.countryId) fail('Country is required');
  if (body.cityGroups.filter(g => g.isDefault).length !== 1) fail('Exactly one group must be "all other cities"');
  const other = db.rateCards.find(c => String(c.countryId) === String(body.countryId) && String(c.id) !== String(body.id ?? ''));
  if (other) fail('This country already has a rate card');
  const saved = { ...clone(body), updateTime: nowText(), updateByName: 'Admin' };
  if (body.id) {
    db.rateCards = db.rateCards.map(c => (String(c.id) === String(body.id) ? saved : c));
    return body.id;
  }
  saved.id = nextId();
  db.rateCards.push(saved);
  return saved.id;
};

/* ---------------- costing snapshot ---------------- */

const snapshot = (body: SnapshotRequest): CostingSnapshot => {
  const cityCountry: Record<string, string | number> = {};
  const placeNames: Record<string, string> = {};
  const countries = new Set<string>();
  (body.destinationIds || []).forEach(id => {
    const p = place(id);
    if (!p) return;
    placeNames[String(id)] = p.name;
    if (p.level >= 3 && p.parentId) {
      cityCountry[String(id)] = p.parentId;
      countries.add(String(p.parentId));
    } else countries.add(String(id));
  });
  const cities = new Set(Object.keys(cityCountry));
  const wanted = new Set((body.resources || []).map(r => `${r.type}:${r.id}`));
  const resources: CostingSnapshot['resources'] = [];
  (Object.keys(db.rows) as ResourceType[]).forEach(type =>
    db.rows[type].forEach(row => {
      const inPlace = (row.cityId && cities.has(String(row.cityId))) || (!row.cityId && countries.has(String(row.countryId)));
      const needed =
        wanted.has(`${type}:${row.id}`) ||
        ((type === 'VEHICLE' || type === 'GUIDE' || type === 'HOTEL') && row.status === 1 && inPlace) ||
        (type === 'TRANSPORT' && row.status === 1 && cities.has(String(row.cityId)) && cities.has(String(any(row).toCityId)));
      if (needed) resources.push({ type, record: clone(any(toVo(row))) as AnyResource & { id: string | number }, costs: clone(db.costs[`${type}:${row.id}`] || []) });
    })
  );
  const rateCards: Record<string, RateCardVO> = {};
  db.rateCards.filter(c => countries.has(String(c.countryId)) && c.status === 1).forEach(c => (rateCards[String(c.countryId)] = cardVo(c)));
  return { takenAt: nowText(), rateCards, cityCountry, placeNames, resources };
};

/* ---------------- router ---------------- */

type Handler = (match: RegExpMatchArray, params: Record<string, any>, body: any) => unknown;
const T = '(hotel|sight|experience|restaurant|vehicle|guide|transport|service|package)';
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
  ['get', /^\/boxhilltravel_manager\/resource\/rate-card\/list$/, () => db.rateCards.map(cardVo)],
  ['get', /^\/boxhilltravel_manager\/resource\/rate-card\/(\d+)$/, m => cardVo(db.rateCards.find(c => String(c.id) === m[1]) ?? fail('Rate card not found'))],
  ['post', /^\/boxhilltravel_manager\/resource\/rate-card$/, (_m, _p, b) => saveCard(b)],
  ['put', /^\/boxhilltravel_manager\/resource\/rate-card$/, (_m, _p, b) => saveCard(b)],
  ['post', /^\/boxhilltravel_manager\/resource\/costing-snapshot$/, (_m, _p, b) => snapshot(b)],
  ['get', /^\/boxhilltravel_manager\/tm-proposal\/versions\/(\d+)\/cost-sheet$/, m => db.costSheets[m[1]] ?? null],
  ['put', /^\/boxhilltravel_manager\/tm-proposal\/versions\/(\d+)\/cost-sheet$/, (m, _p, b) => {
    if (!b?.snapshot) fail('The rate snapshot is required');
    db.costSheets[m[1]] = { ...clone(b), versionId: m[1], updateTime: nowText(), updateByName: 'Admin' };
  }],
  ['get', new RegExp(`^/boxhilltravel_manager/resource/${T}/list$`), (m, p) => list(TYPES[m[1]], p)],
  ['put', new RegExp(`^/boxhilltravel_manager/resource/${T}/status$`), (m, _p, b) => changeStatus(TYPES[m[1]], b)],
  ['get', new RegExp(`^/boxhilltravel_manager/resource/${T}/(\\d+)/costs$`), m => getCosts(TYPES[m[1]], m[2])],
  ['put', new RegExp(`^/boxhilltravel_manager/resource/${T}/(\\d+)/costs$`), (m, _p, b) => saveCosts(TYPES[m[1]], m[2], b)],
  ['get', new RegExp(`^/boxhilltravel_manager/resource/${T}/(\\d+)$`), m => toVo(findRow(TYPES[m[1]], m[2]))],
  ['post', new RegExp(`^/boxhilltravel_manager/resource/${T}$`), (m, _p, b) => add(TYPES[m[1]], b)],
  ['put', new RegExp(`^/boxhilltravel_manager/resource/${T}$`), (m, _p, b) => update(TYPES[m[1]], b)],
  ['delete', new RegExp(`^/boxhilltravel_manager/resource/${T}/([\\d,]+)$`), m => remove(TYPES[m[1]], m[2])]
];

export const handleResourceMock = async <R>(config: ResRequestConfig): Promise<RuoYiAjaxResult<R>> => {
  await new Promise(resolve => setTimeout(resolve, 120));
  for (const [method, pattern, handler] of routes) {
    const match = config.method === method ? config.url.match(pattern) : null;
    if (!match) continue;
    try {
      const data = handler(match, config.params || {}, config.data || {}) as R;
      return { code: 200, msg: 'ok (mock)', data: data === undefined || data === null ? data : clone(data) };
    } catch (error) {
      const message = error instanceof MockError ? error.message : String(error);
      ElMessage({ message, type: 'error' });
      throw new Error(message, { cause: error });
    }
  }
  ElMessage({ message: `Mock: no handler for ${config.method.toUpperCase()} ${config.url}`, type: 'error' });
  throw new Error('Mock route not found');
};
