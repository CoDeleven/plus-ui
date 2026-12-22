/**
 * The owner's ground-handling costing method as pure functions (tested). The backend stores rate
 * cards, cost rows and cost sheets; the cost sheet lines are built here from the proposal days and a
 * frozen rate snapshot, so later rate changes never alter an old quote.
 *
 * Method (all amounts USD base cost, before margin, holiday surcharge and payment fee):
 * - Convert a local price with the rate card's exchange rate and round the UNIT price UP to the
 *   step of its kind, then multiply by the quantity.
 * - Each night / day is priced by the city group of the city where it happens.
 * - Per person: meals, tickets, intercity transport, public transport. Per room x night: hotels.
 *   Per group x day: vehicle, guide.
 * - Guide surcharges, in order: overtime, accommodation (multi-city, long distances), meal allowance
 *   (only when the tour has no meals, not on transfer-only days), no-vehicle surcharge.
 * - Selling price = base x (1 + margin) x (1 + holiday surcharge), grossed up for the payment fee.
 * No rate values live in this file: they all come from the rate card.
 */
import type {
  AnyResource,
  CostCategory,
  CostGroup,
  DayTransport,
  PriceOption,
  CostLine,
  CostSheetInputs,
  CostingSnapshot,
  RateCardVO,
  RateKey,
  ResourceCostVO,
  ResourceType,
  RoundingKey,
  SnapshotRequest,
  VehicleClass
} from './types';

export type Translate = (key: string, params?: Record<string, unknown>) => string;

/** Default translator (tests, server-side copies): "key {json params}" */
export const plainT: Translate = (key, params) => (params && Object.keys(params).length ? `${key} ${JSON.stringify(params)}` : key);

/** Round up to a step (USD 10, 5, 1 ...); a step of 0 or none keeps cents */
export const ceilStep = (value: number, step?: number): number => {
  if (!Number.isFinite(value)) return value;
  if (!step || step <= 0) return Math.ceil(value * 100 - 1e-9) / 100;
  return Math.ceil(value / step - 1e-9) * step;
};

/**
 * Local price -> USD unit price, rounded up to the step of its kind. USD prices are kept as they
 * are. Returns undefined when the currency has no exchange rate on the card.
 */
export const toUsd = (amount: number | undefined, currency: string | undefined, card: RateCardVO | undefined, kind: RoundingKey): number | undefined => {
  if (amount === undefined || amount === null || !Number.isFinite(Number(amount))) return undefined;
  const code = String(currency || 'USD').toUpperCase();
  if (code === 'USD') return Number(amount);
  const rate = card?.exchangeRates?.[code];
  if (!rate || rate <= 0) return undefined;
  return ceilStep(Number(amount) / rate, card?.rules.steps[kind]);
};

/** City group code of a city on a card (its listed group, else the default group) */
export const groupOf = (card: RateCardVO | undefined, cityId?: string | number): string | undefined => {
  if (!card) return undefined;
  const listed = card.cityGroups.find(group => group.cityIds.some(id => String(id) === String(cityId)));
  return (listed || card.cityGroups.find(group => group.isDefault) || card.cityGroups[card.cityGroups.length - 1])?.code;
};

export const rateOf = (card: RateCardVO | undefined, group: string | undefined, key: RateKey): number | undefined => {
  if (!card || !group) return undefined;
  const value = card.rates[group]?.[key];
  return value === undefined || value === null ? undefined : Number(value);
};

/** Smallest vehicle class that takes the group; the largest when none does */
export const vehicleClassFor = (card: RateCardVO | undefined, guests: number): VehicleClass | undefined => {
  const classes = (card?.vehicleClasses || []).toSorted((a, b) => a.maxGuests - b.maxGuests);
  return classes.find(c => c.maxGuests >= guests) || classes[classes.length - 1];
};

/** The cost row of a kind for a date: one whose dates cover the date, else an all-year row, else any */
export const costRowFor = (costs: ResourceCostVO[] | undefined, kind: string, date?: string): ResourceCostVO | undefined => {
  const rows = (costs || []).filter(row => row.kind === kind);
  const day = date?.slice(0, 10);
  const dated = rows.filter(row => day && row.dateFrom && row.dateTo && row.dateFrom <= day && day <= row.dateTo);
  if (dated.length) return dated.length === 1 ? dated[0] : undefined;
  // Explicit all-year rows are valid only when no seasonal schedule exists.
  const annual = rows.filter(row => !row.dateFrom && !row.dateTo);
  return annual.length === 1 ? annual[0] : undefined;
};


/* ---------------- Vehicles, holidays, long legs ---------------- */

export interface VehiclePlan {
  vehicles: Array<{ cls: VehicleClass; count: number }>;
  /** Shown on the sheet (several vehicles, override too small ...) */
  note?: { key: string; params?: Record<string, unknown> };
}

/**
 * Vehicles for a group. Staff override: that class, as many as needed (or the count they typed).
 * Otherwise the smallest class that takes the group; above the largest class, the mix of classes
 * with the smallest total day rate that seats everyone (shown with a note).
 */
export const vehiclePlan = (card: RateCardVO | undefined, group: string | undefined, guests: number, override?: string, overrideCount?: number): VehiclePlan => {
  const classes = (card?.vehicleClasses || []).filter(c => c.maxGuests > 0).toSorted((a, b) => a.maxGuests - b.maxGuests);
  if (!classes.length) return { vehicles: [] };
  const forced = override ? classes.find(c => c.code === override) : undefined;
  if (forced) {
    const needed = Math.ceil(guests / forced.maxGuests);
    const count = Math.max(1, Number(overrideCount) || needed);
    return { vehicles: [{ cls: forced, count }], note: count < needed ? { key: 'csVehicleTooSmall', params: { cls: forced.label, max: forced.maxGuests * count } } : undefined };
  }
  const fit = classes.find(c => c.maxGuests >= guests);
  if (fit) return { vehicles: [{ cls: fit, count: 1 }] };
  // Smallest total cost that seats everyone (unknown rates count by size, so the choice stays sensible)
  const price = (c: VehicleClass) => rateOf(card, group, `VEHICLE_${c.code}`) ?? c.maxGuests * 1000;
  const best: Array<{ cost: number; pick: number[] } | undefined> = [{ cost: 0, pick: [] }];
  for (let g = 1; g <= guests; g++) {
    classes.forEach((c, i) => {
      const prev = best[Math.max(0, g - c.maxGuests)];
      if (!prev) return;
      const cost = prev.cost + price(c);
      if (!best[g] || cost < (best[g] as { cost: number }).cost) best[g] = { cost, pick: [...prev.pick, i] };
    });
  }
  const counts = new Map<number, number>();
  (best[guests]?.pick || []).forEach(i => counts.set(i, (counts.get(i) || 0) + 1));
  const vehicles = [...counts.entries()].toSorted((a, b) => b[0] - a[0]).map(([i, count]) => ({ cls: classes[i], count }));
  const text = vehicles.map(v => `${v.count} × ${v.cls.label}`).join(' + ');
  return { vehicles, note: { key: 'csSeveralVehicles', params: { guests, text } } };
};

/** Is this date in one of the card's holiday periods? */
export const onHoliday = (card: RateCardVO | undefined, date?: string): boolean => {
  if (!card || !date) return false;
  const day = date.slice(0, 10);
  return (card.holidays || []).some(h => h.dateFrom && h.dateTo && h.dateFrom <= day && day <= h.dateTo);
};

/** Holiday days of the trip (each day checked against the card of its own country) */
export const holidayDays = (days: CostingDay[], snap: CostingSnapshot): CostingDay[] =>
  days.filter(day => {
    const place = dayPlace(day);
    const country = place === undefined ? undefined : snap.cityCountry[String(place)] ?? place;
    return onHoliday(country === undefined ? undefined : snap.rateCards[String(country)], day.dayDate);
  });

/** Multi-city trip with at least one leg longer than the card's limit (unknown distance counts as long) */
export const hasLongLeg = (days: CostingDay[], snap: CostingSnapshot): boolean =>
  days.some(day => {
    const { fromDestinationId: from, toDestinationId: to } = day;
    if (from === undefined || to === undefined || from === null || to === null || String(from) === String(to)) return false;
    const country = snap.cityCountry[String(from)];
    const limit = Number(snap.rateCards[String(country)]?.rules.guideAccommodationMinKm ?? 0);
    const leg = snap.resources.find(r => r.type === 'TRANSPORT' && String(r.record.cityId) === String(from) && String(r.record.toCityId) === String(to));
    const km = leg?.record.distanceKm;
    return km === undefined || km === null || Number(km) > limit;
  });

/** In-city transport of a day: the staff choice, else the sheet default */
export const dayTransport = (day: CostingDay, inputs: Pick<CostSheetInputs, 'days' | 'withVehicle'>): DayTransport =>
  inputs.days?.[String(day.dayNumber)]?.transport || (inputs.withVehicle ? 'CAR' : 'PUBLIC');

/** Soft warnings for public transport: a big group, or a day the group moves city with luggage */
export const publicTransportWarnings = (day: CostingDay, card: RateCardVO | undefined, travellers: number): Array<{ key: string; params?: Record<string, unknown> }> => {
  const max = Number(card?.rules.publicTransportMaxGuests ?? 6);
  const out: Array<{ key: string; params?: Record<string, unknown> }> = [];
  if (travellers > max) out.push({ key: 'csPublicBigGroup', params: { n: travellers, max } });
  if (changesCity(day)) out.push({ key: 'csPublicLuggage', params: { day: day.dayNumber } });
  return out;
};

/** "3-4, 6" from day numbers */
export const dayRanges = (numbers: number[]): string => {
  const sorted = [...new Set(numbers)].toSorted((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(i === j ? String(sorted[i]) : `${sorted[i]}-${sorted[j]}`);
    i = j;
  }
  return parts.join(', ');
};

/** Day numbers per in-city transport (transfer-only days count as car days) */
export const transportDays = (days: CostingDay[], inputs: Pick<CostSheetInputs, 'days' | 'withVehicle'>) => {
  const result: Record<DayTransport, number[]> = { CAR: [], PUBLIC: [], NONE: [] };
  days.forEach(day => result[inputs.days?.[String(day.dayNumber)]?.transferOnly ? 'CAR' : dayTransport(day, inputs)].push(day.dayNumber));
  return result;
};

/**
 * What the public-transport / walking days save per guest against a private car on the same days
 * (the sheet built again with those days by car). Undefined when every day is by car.
 */
export const publicTransportSaving = (input: CostingInput, snap: CostingSnapshot, level?: string, t: Translate = plainT): { days: number[]; perPerson: number; total: number } | undefined => {
  const byMode = transportDays(input.days, input.inputs);
  const days = [...byMode.PUBLIC, ...byMode.NONE];
  if (!days.length) return undefined;
  const asCar = { ...input.inputs, withVehicle: true, days: { ...input.inputs.days } };
  days.forEach(n => (asCar.days[String(n)] = { ...asCar.days[String(n)], transport: 'CAR' }));
  const levels = input.inputs.levels?.length ? input.inputs.levels : [''];
  const lvl = level ?? levels[0];
  const total = (inputs: CostSheetInputs) => linesForLevel(buildCostLines({ ...input, inputs }, snap, t), lvl, levels).reduce((n, l) => n + lineTotal(l), 0);
  const saving = Math.round((total(asCar) - total(input.inputs)) * 100) / 100;
  const travellers = Math.max(1, Number(input.inputs.travellers) || 1);
  return { days, total: saving, perPerson: Math.round((saving / travellers) * 100) / 100 };
};

/** Day numbers whose night (and meals, when the package includes them) a package covers */
export const packageCoverage = (days: CostingDay[], snap: CostingSnapshot): Map<number, { name: string; meals: boolean }> => {
  const covered = new Map<number, { name: string; meals: boolean }>();
  days.forEach(day =>
    (day.activities || [])
      .filter(act => act.resourceType === 'PACKAGE')
      .forEach(act => {
        const pkg = findResource(snap, 'PACKAGE', act.resourceId);
        const nights = Number(pkg?.record.nights) || 1;
        for (let n = 0; n < nights; n++) covered.set(day.dayNumber + n, { name: pkg?.record.name || act.title || '-', meals: !!pkg?.record.coversMeals });
      })
  );
  return covered;
};

/** A day that ends in another city than it starts */
export const changesCity = (day: CostingDay): boolean =>
  day.fromDestinationId !== undefined && day.fromDestinationId !== null && day.toDestinationId !== undefined && day.toDestinationId !== null && String(day.fromDestinationId) !== String(day.toDestinationId);

/**
 * Transfer estimates where no transfer rate was entered: a set % of the same vehicle size's day
 * hire in the same group, rounded up to a step (owner, 2026-12-21: comparable agencies). Filled
 * rates are listed in `estimatedRates` so the rate card and the cost sheet can flag them.
 */
export const estimateTransfers = (card: RateCardVO): { rates: RateCardVO['rates']; estimatedRates: string[]; filled: number } => {
  const pct = Number(card.rules.transferEstimatePct ?? 50) / 100;
  const step = Number(card.rules.transferEstimateStep ?? 5);
  const rates: RateCardVO['rates'] = JSON.parse(JSON.stringify(card.rates || {}));
  const estimated = new Set(card.estimatedRates || []);
  let filled = 0;
  card.cityGroups.forEach(group => {
    rates[group.code] = rates[group.code] || {};
    card.vehicleClasses.forEach(cls => {
      const key = `TRANSFER_${cls.code}` as RateKey;
      const day = rates[group.code][`VEHICLE_${cls.code}` as RateKey];
      const current = rates[group.code][key];
      const isEstimate = estimated.has(`${group.code}:${key}`);
      if (day === undefined || day === null || (current !== undefined && current !== null && !isEstimate)) return;
      rates[group.code][key] = ceilStep(Number(day) * pct, step);
      estimated.add(`${group.code}:${key}`);
      filled += 1;
    });
  });
  return { rates, estimatedRates: [...estimated], filled };
};

/* ---------------- Input of the line builder ---------------- */

export interface CostingDay {
  dayNumber: number;
  dayDate?: string;
  fromDestinationId?: string | number;
  toDestinationId?: string | number;
  /** JSON list of `dining` dict values: 1 breakfast, 2 lunch, 3 dinner */
  meals?: string;
  hotelName?: string;
  hotelLevel?: string;
  hotelResourceId?: string | number;
  activities?: Array<{ title?: string; resourceType?: ResourceType; resourceId?: string | number; cruiseDirection?: 'DOWNSTREAM' | 'UPSTREAM'; nights?: number }>;
}

export interface CostingInput {
  days: CostingDay[];
  /** The version's hotel level (used when a day has none) */
  tripHotelLevel?: string;
  inputs: CostSheetInputs;
}

/** Breakfast is in the room rate: only lunch (2) and dinner (3) are costed */
const COSTED_MEALS = new Set(['2', '3']);
export const costedMeals = (meals?: string): number => {
  let values: unknown[] = [];
  try {
    values = JSON.parse(meals || '[]');
  } catch {
    values = String(meals || '').split(',');
  }
  return (Array.isArray(values) ? values : []).filter(v => COSTED_MEALS.has(String(v).trim())).length;
};

/** The place a day happens in: where it ends, else where it starts */
export const dayPlace = (day: CostingDay) => day.toDestinationId ?? day.fromDestinationId;

/** What a snapshot must contain for these days */
export const snapshotRequestFor = (days: CostingDay[]): SnapshotRequest => {
  const destinationIds = new Set<string>();
  const resources = new Map<string, { type: ResourceType; id: string | number }>();
  days.forEach(day => {
    [day.fromDestinationId, day.toDestinationId].forEach(id => id !== undefined && id !== null && id !== '' && destinationIds.add(String(id)));
    if (day.hotelResourceId) resources.set(`HOTEL:${day.hotelResourceId}`, { type: 'HOTEL', id: day.hotelResourceId });
    (day.activities || []).forEach(act => {
      if (act.resourceType && act.resourceId) resources.set(`${act.resourceType}:${act.resourceId}`, { type: act.resourceType, id: act.resourceId });
    });
  });
  return { destinationIds: [...destinationIds], resources: [...resources.values()] };
};

/* ---------------- Line builder ---------------- */

interface Ctx {
  snap: CostingSnapshot;
  t: Translate;
  inputs: CostSheetInputs;
}

const countryOf = (snap: CostingSnapshot, placeId?: string | number) => {
  if (placeId === undefined || placeId === null) return undefined;
  const country = snap.cityCountry[String(placeId)];
  return country !== undefined ? country : snap.rateCards[String(placeId)] ? placeId : undefined;
};
const cardOf = (snap: CostingSnapshot, placeId?: string | number) => {
  const country = countryOf(snap, placeId);
  return country === undefined ? undefined : snap.rateCards[String(country)];
};
const placeName = (snap: CostingSnapshot, id?: string | number) => (id === undefined ? '-' : snap.placeNames[String(id)] || String(id));
const findResource = (snap: CostingSnapshot, type: ResourceType, id?: string | number) =>
  id === undefined ? undefined : snap.resources.find(r => r.type === type && String(r.record.id) === String(id));

/** A library vehicle / guide that prices this place: same city first, then the country without a city */
const localSupplier = (snap: CostingSnapshot, type: 'VEHICLE' | 'GUIDE', placeId: string | number | undefined, match: (r: AnyResource) => boolean) => {
  const country = countryOf(snap, placeId);
  const candidates = snap.resources.filter(r => r.type === type && Number(r.record.status ?? 1) === 1 && match(r.record) && costRowFor(r.costs, 'DAY'));
  return (
    candidates.find(r => String(r.record.cityId) === String(placeId)) ||
    candidates.find(r => !r.record.cityId && String(r.record.countryId) === String(country))
  );
};

/** Adds quantity to a line with the same key, or creates it */
const add = (lines: CostLine[], line: CostLine) => {
  const found = lines.find(l => l.key === line.key);
  if (found) {
    found.quantity += line.quantity;
    if (line.warning && !found.warning) found.warning = line.warning;
    return found;
  }
  lines.push({ ...line });
  return lines[lines.length - 1];
};

const missing = (ctx: Ctx, what: string) => ctx.t('csNoRate', { what });

export const buildCostLines = (input: CostingInput, snap: CostingSnapshot, t: Translate = plainT): CostLine[] => {
  const ctx: Ctx = { snap, t, inputs: input.inputs };
  const { inputs } = input;
  const travellers = Math.max(1, Number(inputs.travellers) || 1);
  const rooms = Math.max(0, Number(inputs.rooms) || 0);
  const days = input.days.toSorted((a, b) => a.dayNumber - b.dayNumber);
  const lines: CostLine[] = [];
  const nightsOf: Record<string, number> = {};
  const counted: Record<string, number> = {};

  /* Packages (cruise ...): the nights they cover, and their meals */
  const coverage = packageCoverage(days, snap);
  const packages = days.flatMap(day =>
    (day.activities || [])
      .filter(act => act.resourceType === 'PACKAGE')
      .map(act => ({ day, act, pkg: findResource(snap, 'PACKAGE', act.resourceId) }))
  );

  /* Hotels per level: every day but the last is a night in the day's city (unless a package covers it) */
  const levels = (inputs.levels?.length ? inputs.levels : [input.tripHotelLevel || '']).filter((l, i, all) => all.indexOf(l) === i);
  levels.forEach((level, li) => {
    const nightsOf: Record<string, number> = {};
    days.slice(0, -1).forEach(day => {
      if (coverage.has(day.dayNumber)) return;
      const place = dayPlace(day);
      const card = cardOf(snap, place);
      const group = groupOf(card, place);
      const hotelId = li === 0 ? day.hotelResourceId : inputs.levelHotels?.[level]?.[String(place)];
      const hotel = findResource(snap, 'HOTEL', hotelId);
      const lvl = li === 0 ? day.hotelLevel || input.tripHotelLevel || level : level;
      const row = hotel ? costRowFor(hotel.costs, 'ROOM', day.dayDate) : undefined;
      let unit: number | undefined;
      let key: string;
      let label: string;
      let source: CostLine['source'];
      let basisKey: string;
      if (hotel && row) {
        unit = toUsd(row.costAdult, row.currency, card, 'ACCOMMODATION');
        key = `HOTEL:${level}:${hotel.record.id}:${row.id ?? row.label}`;
        label = `${hotel.record.name} (${row.label})`;
        source = { type: 'HOTEL', id: hotel.record.id };
        basisKey = 'csBasisHotelLibrary';
      } else {
        unit = lvl ? rateOf(card, group, `HOTEL_${lvl}` as RateKey) : undefined;
        key = `HOTEL:${level}:${place}:${lvl || '-'}`;
        const name = li === 0 ? day.hotelName || hotel?.record.name : hotel?.record.name;
        label = t('csLineHotel', { name: name || t('csHotelLevelName', { level: lvl ? t(`tmHotel${lvl}`) : '-' }), city: placeName(snap, place) });
        source = { type: 'RATE_CARD', id: card?.id };
        basisKey = 'csBasisHotelCard';
      }
      nightsOf[key] = (nightsOf[key] || 0) + 1;
      add(lines, {
        key,
        category: 'HOTEL',
        label,
        basis: '',
        quantity: rooms,
        unitRate: unit ?? 0,
        warning: unit === undefined ? missing(ctx, label) : undefined,
        level,
        source
      }).basis = t(basisKey, { rooms, nights: nightsOf[key], group: group || '-' });
    });
    packages.forEach(({ day, act, pkg }) => {
      const card = cardOf(snap, dayPlace(day));
      const rowsForLevel = (pkg?.costs || []).filter(r => r.kind === 'CABIN');
      const matching = rowsForLevel.filter(r => (r.level === level || !r.level) && (!pkg?.record.cruiseDirection || (r.dateFrom && r.dateTo)));
      const row = costRowFor(matching, 'CABIN', day.dayDate);
      const cruise = pkg?.record.cruiseDirection;
      const sailings = pkg?.record.sailings?.filter(s => s.date === day.dayDate?.slice(0, 10)) || [];
      const sailing = sailings.length === 1 ? sailings[0] : undefined;
      const plan = inputs.cruisePlans?.[`${day.dayNumber}:${act.resourceId}`] || { direction: act.cruiseDirection, nights: act.nights };
      const directionMatches = !cruise || (plan.direction === cruise && plan.nights === pkg?.record.nights && pkg.record.nights === (cruise === 'DOWNSTREAM' ? 3 : 4));
      const problem = !directionMatches ? 'csCruiseDirection' : cruise && sailing?.status !== 'CONFIRMED' ? 'csCruiseSailing' : cruise && travellers === 1 && row?.singleCost == null ? 'csCruiseSingle' : !row ? 'csCruiseRate' : undefined;
      const unit = problem ? undefined : row ? toUsd(cruise && travellers === 1 ? row.singleCost : row.costAdult, row.currency, card, 'ACCOMMODATION') : undefined;
      const nights = Number(pkg?.record.nights) || 1;
      const name = pkg?.record.name || act.title || '-';
      add(lines, {
        key: `PACKAGE:${level}:${act.resourceId}:${day.dayNumber}`,
        category: 'PACKAGE',
        label: row ? `${name} (${row.label})` : name,
        basis: t(pkg?.record.coversMeals ? 'csBasisPackageMeals' : 'csBasisPackage', { n: travellers, from: day.dayNumber, to: day.dayNumber + nights - 1, nights }) + ` · ${row?.source || '-'} · ${row?.checkedOn || '-'}`,
        quantity: travellers,
        unitRate: unit ?? 0,
        warning: problem ? t(problem) : unit === undefined ? missing(ctx, name) : undefined,
        blocking: !!problem || unit === undefined,
        level,
        source: { type: 'PACKAGE', id: act.resourceId }
      });
    });
  });

  /* Meals: lunch and dinner; a picked restaurant replaces one group meal that day */
  let tourMeals = 0;
  days.forEach(day => {
    const place = dayPlace(day);
    const card = cardOf(snap, place);
    const group = groupOf(card, place);
    let meals = costedMeals(day.meals);
    tourMeals += meals;
    // Meals on board are part of the package price (the trip still "includes meals")
    if (coverage.get(day.dayNumber)?.meals) {
      meals = 0;
      tourMeals += 1;
    }
    (day.activities || [])
      .filter(act => act.resourceType === 'RESTAURANT')
      .forEach(act => {
        const restaurant = findResource(snap, 'RESTAURANT', act.resourceId);
        const row = restaurant ? costRowFor(restaurant.costs, 'MEAL', day.dayDate) : undefined;
        const unit = row ? toUsd(row.costAdult, row.currency, card, 'MEAL') : undefined;
        if (meals > 0) meals -= 1;
        add(lines, {
          key: `MEAL:R:${act.resourceId}:${day.dayNumber}`,
          category: 'MEAL',
          label: t('csLineRestaurant', { name: restaurant?.record.name || act.title || '-', day: day.dayNumber }),
          basis: t('csBasisPerPerson', { n: travellers }),
          quantity: travellers,
          unitRate: unit ?? 0,
          warning: unit === undefined ? missing(ctx, restaurant?.record.name || act.title || '-') : undefined,
          source: { type: 'RESTAURANT', id: act.resourceId }
        });
      });
    if (meals > 0) {
      const key = `MEAL:G:${card?.countryId ?? '-'}:${group}`;
      counted[key] = (counted[key] || 0) + meals;
      const unit = rateOf(card, group, 'MEAL_PP');
      add(
        lines,
        {
          key,
          category: 'MEAL',
          label: t('csLineGroupMeals', { group: group || '-' }),
          basis: '',
          quantity: travellers * meals,
          unitRate: unit ?? 0,
          warning: unit === undefined ? missing(ctx, t('csLineGroupMeals', { group: group || '-' })) : undefined,
          source: { type: 'RATE_CARD', id: card?.id }
        }
      ).basis = t('csBasisMeals', { travellers, meals: counted[key] });
    }
  });

  const firstCard = cardOf(snap, dayPlace(days[0] || ({} as CostingDay)));
  /* Vehicles with driver per day (several when the group is bigger than the largest size), or public transport */
  const dayIn = (day: CostingDay) => inputs.days?.[String(day.dayNumber)] || {};
  const tally: Record<string, number> = {};
  const vehicleNotes = new Set<string>();
  const publicNotes: string[] = [];
  days.forEach(day => {
    const place = dayPlace(day);
    const card = cardOf(snap, place);
    const group = groupOf(card, place);
    const din = dayIn(day);
    const mode = dayTransport(day, inputs);
    // Airport / station / pier transfers are always by private car (staff remove them by setting 0)
    const transfers = din.transferOnly ? Math.max(1, Number(din.transfers) || 1) : Number(din.transfers) || 0;
    const plan = vehiclePlan(card, group, travellers, inputs.vehicleClass, inputs.vehicleCount);
    if (mode === 'CAR' && plan.note) vehicleNotes.add(t(plan.note.key, plan.note.params));
    if (transfers > 0) {
      plan.vehicles.forEach(({ cls, count }) => {
        const supplier = localSupplier(snap, 'VEHICLE', place, r => r.vehicleClass === `VEHICLE_${cls.code}` || r.vehicleClass === cls.code);
        const row = supplier ? costRowFor(supplier.costs, 'TRANSFER', day.dayDate) : undefined;
        const unit = row ? toUsd(row.costAdult, row.currency, card, 'VEHICLE') : rateOf(card, group, `TRANSFER_${cls.code}`);
        const key = `TRANSFER:${supplier ? supplier.record.id : `${card?.countryId ?? '-'}:${group}`}:${cls.code}`;
        tally[key] = (tally[key] || 0) + transfers * count;
        const label = t('csLineTransfer', { cls: cls.label || cls.code, group: group || '-' });
        const estimate = !row && (card?.estimatedRates || []).includes(`${group}:TRANSFER_${cls.code}`);
        add(lines, {
          key,
          category: 'TRANSFER',
          label: supplier ? `${supplier.record.name}` : label,
          basis: '',
          quantity: transfers * count,
          unitRate: unit ?? 0,
          warning: unit === undefined ? missing(ctx, label) : estimate ? t('csEstimateRate') : undefined,
          source: supplier ? { type: 'VEHICLE', id: supplier.record.id } : { type: 'RATE_CARD', id: card?.id }
        }).basis = t('csBasisTransfers', { n: tally[key] });
      });
    }
    if (din.transferOnly || mode === 'NONE') return;
    if (mode === 'PUBLIC') {
      // Public transport per person per day (the guide too when the card says so), unless guests pay it themselves
      const warnings = publicTransportWarnings(day, card, travellers).map(w => t(w.key, w.params));
      if (card?.rules.publicTransportPaidByGuests) {
        if (warnings.length) publicNotes.push(...warnings);
        return;
      }
      const riders = travellers + (inputs.withGuide && card?.rules.publicTransportCountsGuide ? 1 : 0);
      const key = `PUBLIC:${card?.countryId ?? '-'}:${group}`;
      tally[key] = (tally[key] || 0) + 1;
      const unit = rateOf(card, group, 'PUBLIC_TRANSPORT_PP_DAY');
      const line = add(lines, {
        key,
        category: 'VEHICLE',
        label: t('csLinePublicTransport', { group: group || '-' }),
        basis: '',
        quantity: riders,
        unitRate: unit ?? 0,
        warning: unit === undefined ? missing(ctx, t('csLinePublicTransport', { group: group || '-' })) : warnings.join(' ') || undefined,
        source: { type: 'RATE_CARD', id: card?.id }
      });
      line.basis = riders > travellers ? t('csBasisPublicGuide', { travellers, days: tally[key] }) : t('csBasisPersonDays', { travellers, days: tally[key] });
      return;
    }
    {
      // City-change day: the vehicle of the city left behind too, when staff confirm it is paid
      if (din.bothCities && day.fromDestinationId !== undefined && String(day.fromDestinationId) !== String(place)) {
        const fromCard = cardOf(snap, day.fromDestinationId);
        const fromGroup = groupOf(fromCard, day.fromDestinationId);
        vehiclePlan(fromCard, fromGroup, travellers, inputs.vehicleClass, inputs.vehicleCount).vehicles.forEach(({ cls, count }) => {
          const unit = rateOf(fromCard, fromGroup, `VEHICLE_${cls.code}`);
          const key = `VEHICLE:${fromCard?.countryId ?? '-'}:${fromGroup}:${cls.code}`;
          tally[key] = (tally[key] || 0) + 1;
          add(lines, {
            key,
            category: 'VEHICLE',
            label: t('csLineVehicle', { cls: cls.label || cls.code, group: fromGroup || '-' }),
            basis: '',
            quantity: count,
            unitRate: unit ?? 0,
            source: { type: 'RATE_CARD', id: fromCard?.id }
          }).basis = t('csBasisVehicleDays', { vehicles: count, days: tally[key] });
        });
      }
      plan.vehicles.forEach(({ cls, count }) => {
        const supplier = localSupplier(snap, 'VEHICLE', place, r => r.vehicleClass === `VEHICLE_${cls.code}` || r.vehicleClass === cls.code);
        const row = supplier ? costRowFor(supplier.costs, 'DAY', day.dayDate) : undefined;
        const unit = row ? toUsd(row.costAdult, row.currency, card, 'VEHICLE') : rateOf(card, group, `VEHICLE_${cls.code}`);
        const key = supplier ? `VEHICLE:${supplier.record.id}` : `VEHICLE:${card?.countryId ?? '-'}:${group}:${cls.code}`;
        tally[key] = (tally[key] || 0) + 1;
        const label = supplier ? `${supplier.record.name}` : t('csLineVehicle', { cls: cls.label || cls.code, group: group || '-' });
        add(lines, {
          key,
          category: 'VEHICLE',
          label,
          basis: '',
          quantity: count,
          unitRate: unit ?? 0,
          warning: unit === undefined ? missing(ctx, label) : undefined,
          source: supplier ? { type: 'VEHICLE', id: supplier.record.id } : { type: 'RATE_CARD', id: card?.id }
        }).basis = t('csBasisVehicleDays', { vehicles: count, days: tally[key] });
        const perVehicle = (kind: string, labelKey: string, rateKey: RateKey, qty: number, basisKey: string) => {
          if (qty <= 0) return;
          const rate = rateOf(card, group, rateKey) ?? (kind === 'OT' ? rateOf(card, group, 'VEHICLE_OVERTIME_HOUR') : undefined);
          const k = `VEHICLE:${kind}:${card?.countryId ?? '-'}:${group}:${cls.code}`;
          tally[k] = (tally[k] || 0) + qty;
          add(lines, {
            key: k,
            category: 'VEHICLE',
            label: t(labelKey, { cls: cls.label || cls.code, group: group || '-' }),
            basis: '',
            quantity: qty * count,
            unitRate: rate ?? 0,
            warning: rate === undefined ? missing(ctx, t(labelKey, { cls: cls.label || cls.code, group: group || '-' })) : undefined,
            source: { type: 'RATE_CARD', id: card?.id }
          }).basis = t(basisKey, { n: tally[k], vehicles: count });
        };
        perVehicle('OT', 'csLineVehicleOvertime', `VEHICLE_OT_${cls.code}`, Number(dayIn(day).vehicleOvertimeHours) || 0, 'csBasisHoursVehicles');
        perVehicle('KM', 'csLineExtraKm', 'VEHICLE_EXTRA_KM', Number(dayIn(day).extraKm) || 0, 'csBasisKmVehicles');
        if (inputs.driverTip && rateOf(card, group, `DRIVER_TIP_${cls.code}`) !== undefined) {
          perVehicle('TIP', 'csLineDriverTip', `DRIVER_TIP_${cls.code}`, 1, 'csBasisVehicleDays2');
        }
      });
    }
  });
  if (publicNotes.length) {
    const first = lines.find(l => l.category === 'GUIDE') || lines[0];
    if (first) first.warning = [first.warning, ...new Set(publicNotes)].filter(Boolean).join(' ');
  }
  if (vehicleNotes.size) {
    const first = lines.find(l => l.category === 'VEHICLE');
    if (first) first.warning = [...vehicleNotes].join(' ');
  }

  /* Guide: days, then the surcharges in the owner's order */
  if (inputs.withGuide) {
    const guideTally: Record<string, number> = {};
    /** Adds one unit (day, night, hour ...) of a rate-card guide line, priced by the group of that day's city */
    const guideLine = (kind: string, labelKey: string, rateKey: RateKey, day: CostingDay, qty: number, basisKey: string) => {
      if (qty <= 0) return;
      const place = dayPlace(day);
      const card = cardOf(snap, place);
      const group = groupOf(card, place);
      const unit = rateOf(card, group, rateKey);
      const key = `GUIDE:${kind}:${card?.countryId ?? '-'}:${group}`;
      guideTally[key] = (guideTally[key] || 0) + qty;
      const label = t(labelKey, { group: group || '-' });
      add(lines, {
        key,
        category: 'GUIDE',
        label,
        basis: '',
        quantity: qty,
        unitRate: unit ?? 0,
        warning: unit === undefined ? missing(ctx, label) : undefined,
        source: { type: 'RATE_CARD', id: card?.id }
      }).basis = t(basisKey, { n: guideTally[key] });
    };
    days.forEach(day => {
      const place = dayPlace(day);
      const card = cardOf(snap, place);
      const group = groupOf(card, place);
      const supplier = localSupplier(snap, 'GUIDE', place, () => true);
      const row = supplier ? costRowFor(supplier.costs, 'DAY', day.dayDate) : undefined;
      if (supplier && row) {
        const key = `GUIDE:${supplier.record.id}`;
        guideTally[key] = (guideTally[key] || 0) + 1;
        const unit = toUsd(row.costAdult, row.currency, card, 'GUIDE');
        add(lines, {
          key,
          category: 'GUIDE',
          label: `${supplier.record.name}`,
          basis: '',
          quantity: 1,
          unitRate: unit ?? 0,
          warning: unit === undefined ? missing(ctx, supplier.record.name || '-') : undefined,
          source: { type: 'GUIDE', id: supplier.record.id }
        }).basis = t('csBasisDays', { days: guideTally[key] });
      } else {
        guideLine('DAY', 'csLineGuide', 'GUIDE_DAY', day, 1, 'csBasisDaysN');
      }
      // City-change day: the guide of the city left behind too, when staff confirm it is paid
      if (dayIn(day).bothCities && day.fromDestinationId !== undefined && String(day.fromDestinationId) !== String(place)) {
        guideLine('DAY', 'csLineGuide', 'GUIDE_DAY', { ...day, toDestinationId: day.fromDestinationId }, 1, 'csBasisDaysN');
      }
    });
    // 1. Other-language surcharge and overtime, per day
    if (inputs.otherLanguageGuide) days.forEach(day => guideLine('LANG', 'csLineGuideLanguage', 'GUIDE_OTHER_LANGUAGE_DAY', day, 1, 'csBasisDaysN'));
    days.forEach(day => guideLine('OT', 'csLineGuideOvertime', 'GUIDE_OVERTIME_HOUR', day, Number(dayIn(day).guideOvertimeHours) || 0, 'csBasisHoursN'));
    // 2. Accommodation per night, by the card's rule
    const rule = firstCard?.rules.guideAccommodationRule || 'AWAY_FROM_HOME';
    days.slice(0, -1).forEach(day => {
      const place = dayPlace(day);
      const charged = rule === 'AWAY_FROM_HOME' ? String(place) !== String(inputs.guideHomeCityId ?? '') : inputs.guideTravels;
      if (charged) guideLine('ACCOMMODATION', 'csLineGuideAccommodation', 'GUIDE_ACCOMMODATION_NIGHT', day, 1, 'csBasisNightsN');
    });
    // 3. Meal allowance: the whole trip has no meals, small groups only (when the card says so), not on transfer-only days
    const maxGuests = firstCard?.rules.guideMealAllowanceMaxGuests;
    if (tourMeals === 0 && (maxGuests === undefined || maxGuests === null || travellers <= Number(maxGuests))) {
      const mealsPerDay = Number(firstCard?.rules.guideMealsPerDay ?? 0);
      days.filter(day => !dayIn(day).transferOnly).forEach(day => guideLine('MEALS', 'csLineGuideMeals', 'GUIDE_MEAL_ALLOWANCE', day, mealsPerDay, 'csBasisMealsN'));
    }
    // 4. No private vehicle
    // 4. Days without the private car (public transport or walking), not transfer-only days
    days.filter(day => dayTransport(day, inputs) !== 'CAR' && !dayIn(day).transferOnly).forEach(day => guideLine('NO_VEHICLE', 'csLineGuideNoVehicle', 'GUIDE_NO_VEHICLE_DAY', day, 1, 'csBasisDaysN'));
    // 5. Holiday allowance per holiday day (cards that have the rate)
    days.filter(day => onHoliday(cardOf(snap, dayPlace(day)), day.dayDate)).forEach(day => {
      if (rateOf(cardOf(snap, dayPlace(day)), groupOf(cardOf(snap, dayPlace(day)), dayPlace(day)), 'GUIDE_HOLIDAY_DAY') !== undefined) {
        guideLine('HOLIDAY', 'csLineGuideHoliday', 'GUIDE_HOLIDAY_DAY', day, 1, 'csBasisDaysN');
      }
    });
  }

  /* Single-room supplement, typed by staff */
  if (Number(inputs.singleSupplement) > 0) {
    lines.push({ key: 'HOTEL:SINGLE', category: 'HOTEL', label: t('csLineSingleSupplement'), basis: t('csBasisTyped'), quantity: 1, unitRate: Number(inputs.singleSupplement), source: undefined });
  }

  /* Tickets of picked sights, and picked experiences / restaurants already done above */
  days.forEach(day => {
    const place = dayPlace(day);
    const card = cardOf(snap, place);
    (day.activities || []).forEach(act => {
      if (act.resourceType === 'SIGHT') {
        const sight = findResource(snap, 'SIGHT', act.resourceId);
        const row = sight ? costRowFor(sight.costs, 'TICKET', day.dayDate) : undefined;
        const converted = row ? toUsd(row.costAdult, row.currency, card, 'TICKET') : undefined;
        const unit = converted === undefined ? undefined : Math.max(converted, Number(card?.rules.ticketMinimum ?? 0));
        // Children and seniors pay the adult price (rate card rule); the sheet counts every traveller
        const payers = travellers;
        add(lines, {
          key: `TICKET:${act.resourceId}:${day.dayNumber}`,
          category: 'TICKET',
          label: t('csLineTicket', { name: sight?.record.name || act.title || '-', day: day.dayNumber }),
          basis: t('csBasisPerPerson', { n: payers }),
          quantity: payers,
          unitRate: unit ?? 0,
          warning: unit === undefined ? t('csNoTicket') : undefined,
          source: { type: 'SIGHT', id: act.resourceId }
        });
      } else if (act.resourceType === 'EXPERIENCE') {
        const exp = findResource(snap, 'EXPERIENCE', act.resourceId);
        const row = exp ? costRowFor(exp.costs, 'PRICE', day.dayDate) : undefined;
        const unit = row ? toUsd(row.costAdult, row.currency, card, 'OTHER') : undefined;
        const perGroup = row?.unit === 'PER_GROUP';
        add(lines, {
          key: `EXPERIENCE:${act.resourceId}:${day.dayNumber}`,
          category: 'EXPERIENCE',
          label: t('csLineExperience', { name: exp?.record.name || act.title || '-', day: day.dayNumber }),
          basis: perGroup ? t('csBasisPerGroup') : t('csBasisPerPerson', { n: travellers }),
          quantity: perGroup ? 1 : travellers,
          unitRate: unit ?? 0,
          warning: unit === undefined ? missing(ctx, exp?.record.name || act.title || '-') : undefined,
          source: { type: 'EXPERIENCE', id: act.resourceId }
        });
      }
    });
  });

  /* Intercity transport: a day that moves to another city */
  days.forEach(day => {
    const from = day.fromDestinationId;
    const to = day.toDestinationId;
    if (from === undefined || to === undefined || from === null || to === null || String(from) === String(to)) return;
    const card = cardOf(snap, from);
    const legs = snap.resources.filter(r => r.type === 'TRANSPORT' && String(r.record.cityId) === String(from) && String(r.record.toCityId) === String(to));
    const leg = legs.find(r => r.record.mode === 'TRAIN') || legs[0];
    // A road leg is driven by the trip's own vehicle: no ticket line
    if (leg && dayTransport(day, inputs) === 'CAR' && (leg.record.mode === 'CAR' || leg.record.mode === 'BUS')) return;
    const minKm = Number(card?.rules.intercityMinKm ?? 0);
    if (leg && leg.record.distanceKm !== undefined && leg.record.distanceKm !== null && Number(leg.record.distanceKm) <= minKm) return;
    const row = leg ? costRowFor(leg.costs, 'FARE', day.dayDate) : undefined;
    const factor = leg?.record.mode === 'FLIGHT' ? Number(card?.rules.flightFareFactor ?? 1) : 1;
    const unit = row && row.costAdult !== undefined ? toUsd(Number(row.costAdult) * factor, row.currency, card, 'TRANSPORT') : undefined;
    // The guide travels with the group at the guest standard
    const guideRides = inputs.withGuide && (firstCard?.rules.guideAccommodationRule === 'MULTI_CITY_LONG_LEGS' ? inputs.guideTravels : true);
    const riders = travellers + (guideRides ? 1 : 0);
    const label = t('csLineTransport', { from: placeName(snap, from), to: placeName(snap, to), mode: leg ? t(`rlMode${leg.record.mode}`) : '-' });
    add(lines, {
      key: `TRANSPORT:${from}:${to}:${day.dayNumber}`,
      category: 'TRANSPORT',
      label,
      basis: guideRides ? t('csBasisRidersGuide', { n: travellers }) : t('csBasisPerPerson', { n: riders }),
      quantity: riders,
      unitRate: unit ?? 0,
      warning: unit === undefined ? missing(ctx, label) : undefined,
      source: leg ? { type: 'TRANSPORT', id: leg.record.id } : undefined
    });
  });

  return lines;
};

/** Rebuilt lines keep the overrides staff typed (same key) and the lines they added by hand */
export const mergeLines = (fresh: CostLine[], previous: CostLine[] = []): CostLine[] => {
  const byKey = new Map(previous.map(line => [line.key, line]));
  const merged = fresh.map(line => {
    const old = byKey.get(line.key);
    return old && old.override !== undefined && old.override !== null ? { ...line, override: old.override } : line;
  });
  return [...merged, ...previous.filter(line => line.manual)];
};

export const lineTotal = (line: CostLine) => Number(line.quantity || 0) * Number(line.override ?? line.unitRate ?? 0);

export const CATEGORY_ORDER: CostCategory[] = ['HOTEL', 'PACKAGE', 'TRANSFER', 'VEHICLE', 'GUIDE', 'TRANSPORT', 'TICKET', 'EXPERIENCE', 'MEAL', 'SERVICE', 'OTHER'];

/** Customer-visible groups, in the order of the one-page overview */
export const GROUP_ORDER: CostGroup[] = ['ACCOMMODATION', 'PACKAGE', 'TRANSFER', 'CAR', 'GUIDE', 'TRANSPORT', 'ENTRANCE', 'MEALS', 'OTHER'];
export const GROUP_OF: Record<CostCategory, CostGroup> = {
  HOTEL: 'ACCOMMODATION',
  PACKAGE: 'PACKAGE',
  TRANSFER: 'TRANSFER',
  VEHICLE: 'CAR',
  GUIDE: 'GUIDE',
  TRANSPORT: 'TRANSPORT',
  TICKET: 'ENTRANCE',
  EXPERIENCE: 'ENTRANCE',
  MEAL: 'MEALS',
  SERVICE: 'OTHER',
  OTHER: 'OTHER'
};

/** Lines of one hotel level: its own level lines plus every shared line */
export const linesForLevel = (lines: CostLine[], level: string, levels: string[]): CostLine[] =>
  lines.filter(line => !line.level || line.level === level || (!levels.includes(line.level) && level === levels[0]));

export interface PriceResult {
  base: number;
  margin: number;
  holiday: number;
  paymentFee: number;
  total: number;
  perPerson: number;
  /** Share of the trip on holiday dates (0..1) */
  holidayShare: number;
}

export interface PriceOptions {
  /** Days of the trip on holiday dates, and all service days */
  holidayDays?: number;
  serviceDays?: number;
  /** Price per person rounded up to this many USD (rate card); whole USD when empty */
  sellPriceStep?: number;
}

/**
 * Suggested selling price: base x (1 + margin); plus the holiday surcharge on the holiday share
 * of the trip (holiday days / service days, pro rata); then grossed up so the payment fee is
 * covered (price x (1 - fee) = planned amount); the price per person is rounded up to the step.
 */
export const suggestPrice = (
  lines: CostLine[],
  inputs: Pick<CostSheetInputs, 'travellers' | 'marginPct' | 'holidaySurchargePct' | 'paymentFeePct'> & { holidaySurchargeOn?: boolean },
  options: PriceOptions = {}
): PriceResult => {
  const base = lines.reduce((sum, line) => sum + lineTotal(line), 0);
  const travellers = Math.max(1, Number(inputs.travellers) || 1);
  const afterMargin = base * (1 + (Number(inputs.marginPct) || 0) / 100);
  const service = Number(options.serviceDays) || 0;
  const share = service > 0 ? Math.min(1, Math.max(0, Number(options.holidayDays) || 0) / service) : options.holidayDays === undefined ? 1 : 0;
  const pct = inputs.holidaySurchargeOn === false ? 0 : Number(inputs.holidaySurchargePct) || 0;
  const afterHoliday = afterMargin * (1 + (pct / 100) * share);
  const fee = Math.min(Math.max(Number(inputs.paymentFeePct) || 0, 0), 50) / 100;
  const gross = afterHoliday / (1 - fee);
  const step = Number(options.sellPriceStep) > 0 ? Number(options.sellPriceStep) : 1;
  const perPerson = base > 0 ? ceilStep(gross / travellers, step) : 0;
  const total = perPerson * travellers;
  return {
    base: Math.round(base * 100) / 100,
    margin: Math.round((afterMargin - base) * 100) / 100,
    holiday: Math.round((afterHoliday - afterMargin) * 100) / 100,
    paymentFee: Math.round((total - afterHoliday) * 100) / 100,
    total,
    perPerson,
    holidayShare: Math.round(share * 1000) / 1000
  };
};

/** The plan's hotel level: the most common night level, else empty */
const hotelLevelOf = (days: CostingDay[]) => {
  const count: Record<string, number> = {};
  days.forEach(day => day.hotelLevel && (count[day.hotelLevel] = (count[day.hotelLevel] || 0) + 1));
  return Object.entries(count).toSorted((a, b) => b[1] - a[1])[0]?.[0];
};

/** Default inputs for a new sheet */
export const defaultInputs = (travellers: number, cards: RateCardVO[], days: CostingDay[] = [], snap?: CostingSnapshot, tripLevel?: string): CostSheetInputs => {
  const card = cards[0];
  const primary = tripLevel && tripLevel !== 'MIXED' ? tripLevel : undefined;
  return {
    travellers,
    rooms: Math.max(1, Math.ceil(travellers / 2)),
    withVehicle: true,
    withGuide: true,
    vehicleClass: undefined,
    vehicleCount: undefined,
    guideTravels: snap ? hasLongLeg(days, snap) : false,
    guideHomeCityId: days[0] ? dayPlace(days[0]) : undefined,
    otherLanguageGuide: false,
    driverTip: card?.rules.driverTipDefault ?? false,
    days: {},
    singleSupplement: 0,
    marginPct: Number(card?.defaultMarginPct ?? 0),
    levels: [primary || hotelLevelOf(days) || 'SUPERIOR_4'],
    levelHotels: {},
    groupSizes: [2, 4, 6],
    holidaySurchargeOn: true,
    holidaySurchargePct: Number(card?.rules.holidaySurchargePct ?? 0),
    paymentFeePct: Number(card?.defaultPaymentFeePct ?? 0)
  };
};

/**
 * Price options, one per hotel level. Shared lines are counted once and are identical in every
 * option; only hotel / package lines differ. Group subtotals carry the margin, holiday surcharge and
 * fee pro rata, so they add up to the total the customer sees.
 */
export const priceOptions = (lines: CostLine[], inputs: CostSheetInputs, options: PriceOptions = {}): PriceOption[] => {
  if (lines.some(line => line.blocking)) return [];
  const levels = inputs.levels?.length ? inputs.levels : [''];
  return levels.map(level => {
    const own = linesForLevel(lines, level, levels);
    const price = suggestPrice(own, inputs, options);
    const factor = price.base > 0 ? price.total / price.base : 0;
    const groups = GROUP_ORDER.map(group => ({
      group,
      total: Math.round(own.filter(line => GROUP_OF[line.category] === group).reduce((sum, line) => sum + lineTotal(line), 0) * factor * 100) / 100
    })).filter(g => g.total > 0);
    // Rounding differences go to the largest group, so the subtotals add up to the total exactly
    const diff = Math.round((price.total - groups.reduce((sum, g) => sum + g.total, 0)) * 100) / 100;
    if (groups.length && diff) groups.toSorted((a, b) => b.total - a.total)[0].total = Math.round(((groups.toSorted((a, b) => b.total - a.total)[0].total + diff) * 100)) / 100;
    return { level, perPerson: price.perPerson, total: price.total, travellers: Math.max(1, Number(inputs.travellers) || 1), groups };
  });
};

/**
 * Selling price per person for other group sizes: the sheet is rebuilt for each size (rooms for
 * two, vehicles chosen again by size) keeping staff overrides and hand-added lines.
 */
export const pricesByGroupSize = (
  input: CostingInput,
  snap: CostingSnapshot,
  currentLines: CostLine[],
  options: PriceOptions = {},
  t: Translate = plainT
): Array<{ size: number; options: PriceOption[] }> =>
  (input.inputs.groupSizes || [])
    .filter(size => size > 0)
    .map(size => {
      const sized: CostSheetInputs = { ...input.inputs, travellers: size, rooms: Math.max(1, Math.ceil(size / 2)), vehicleClass: undefined, vehicleCount: undefined };
      const fresh = buildCostLines({ ...input, inputs: sized }, snap, t);
      // Hand-added lines per person scale with the group; others stay as typed
      const manual = currentLines.filter(line => line.manual);
      const merged = mergeLines(fresh, currentLines.filter(line => !line.manual)).concat(manual);
      return { size, options: priceOptions(merged, sized, options) };
    });
