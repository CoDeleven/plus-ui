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
  return (
    (day && rows.find(row => row.dateFrom && row.dateTo && row.dateFrom <= day && day <= row.dateTo)) ||
    rows.find(row => !row.dateFrom && !row.dateTo) ||
    rows[0]
  );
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
  activities?: Array<{ title?: string; resourceType?: ResourceType; resourceId?: string | number }>;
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

  /* Hotels: every day but the last is a night in the day's city */
  days.slice(0, -1).forEach(day => {
    const place = dayPlace(day);
    const card = cardOf(snap, place);
    const group = groupOf(card, place);
    const hotel = findResource(snap, 'HOTEL', day.hotelResourceId);
    const level = day.hotelLevel || input.tripHotelLevel;
    let unit: number | undefined;
    let key: string;
    let label: string;
    let source: CostLine['source'];
    let basisKey: string;
    const row = hotel ? costRowFor(hotel.costs, 'ROOM', day.dayDate) : undefined;
    if (hotel && row) {
      unit = toUsd(row.costAdult, row.currency, card, 'ACCOMMODATION');
      key = `HOTEL:${hotel.record.id}:${row.id ?? row.label}`;
      label = `${hotel.record.name} (${row.label})`;
      source = { type: 'HOTEL', id: hotel.record.id };
      basisKey = 'csBasisHotelLibrary';
    } else {
      unit = level ? rateOf(card, group, `HOTEL_${level}` as RateKey) : undefined;
      key = `HOTEL:${place}:${level || '-'}`;
      label = t('csLineHotel', { name: day.hotelName || t('csHotelLevelName', { level: level || '-' }), city: placeName(snap, place) });
      source = { type: 'RATE_CARD', id: card?.id };
      basisKey = 'csBasisHotelCard';
    }
    nightsOf[key] = (nightsOf[key] || 0) + 1;
    add(
      lines,
      {
        key,
        category: 'HOTEL',
        label,
        basis: '',
        quantity: rooms,
        unitRate: unit ?? 0,
        warning: unit === undefined ? missing(ctx, label) : undefined,
        source
      }
    ).basis = t(basisKey, { rooms, nights: nightsOf[key], group: group || '-' });
  });

  /* Meals: lunch and dinner; a picked restaurant replaces one group meal that day */
  let tourMeals = 0;
  days.forEach(day => {
    const place = dayPlace(day);
    const card = cardOf(snap, place);
    const group = groupOf(card, place);
    let meals = costedMeals(day.meals);
    tourMeals += meals;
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

  /* Vehicle with driver per day, or public transport per person per day */
  const dayCount: Record<string, number> = {};
  days.forEach(day => {
    const place = dayPlace(day);
    const card = cardOf(snap, place);
    const group = groupOf(card, place);
    if (inputs.withVehicle) {
      const cls = (inputs.vehicleClass && card?.vehicleClasses.find(c => c.code === inputs.vehicleClass)) || vehicleClassFor(card, travellers);
      const supplier = cls ? localSupplier(snap, 'VEHICLE', place, r => r.vehicleClass === `VEHICLE_${cls.code}` || r.vehicleClass === cls.code) : undefined;
      const row = supplier ? costRowFor(supplier.costs, 'DAY', day.dayDate) : undefined;
      const unit = row ? toUsd(row.costAdult, row.currency, card, 'VEHICLE') : cls ? rateOf(card, group, `VEHICLE_${cls.code}`) : undefined;
      const key = supplier ? `VEHICLE:${supplier.record.id}` : `VEHICLE:${card?.countryId ?? '-'}:${group}:${cls?.code ?? '-'}`;
      dayCount[key] = (dayCount[key] || 0) + 1;
      const label = supplier ? `${supplier.record.name}` : t('csLineVehicle', { cls: cls?.label || '-', group: group || '-' });
      add(
        lines,
        {
          key,
          category: 'VEHICLE',
          label,
          basis: '',
          quantity: 1,
          unitRate: unit ?? 0,
          warning: unit === undefined ? missing(ctx, label) : undefined,
          source: supplier ? { type: 'VEHICLE', id: supplier.record.id } : { type: 'RATE_CARD', id: card?.id }
        }
      ).basis = t('csBasisDays', { days: dayCount[key] });
    } else {
      const key = `PUBLIC:${card?.countryId ?? '-'}:${group}`;
      dayCount[key] = (dayCount[key] || 0) + 1;
      const unit = rateOf(card, group, 'PUBLIC_TRANSPORT_PP_DAY');
      add(
        lines,
        {
          key,
          category: 'VEHICLE',
          label: t('csLinePublicTransport', { group: group || '-' }),
          basis: '',
          quantity: travellers,
          unitRate: unit ?? 0,
          warning: unit === undefined ? missing(ctx, t('csLinePublicTransport', { group: group || '-' })) : undefined,
          source: { type: 'RATE_CARD', id: card?.id }
        }
      ).basis = t('csBasisPersonDays', { travellers, days: dayCount[key] });
    }
  });
  const firstCard = cardOf(snap, dayPlace(days[0] || ({} as CostingDay)));
  const firstGroup = groupOf(firstCard, dayPlace(days[0] || ({} as CostingDay)));
  if (inputs.withVehicle && inputs.vehicleOvertimeHours > 0) {
    const unit = rateOf(firstCard, firstGroup, 'VEHICLE_OVERTIME_HOUR');
    lines.push({
      key: 'VEHICLE:OVERTIME',
      category: 'VEHICLE',
      label: t('csLineVehicleOvertime'),
      basis: t('csBasisHours', { hours: inputs.vehicleOvertimeHours }),
      quantity: inputs.vehicleOvertimeHours,
      unitRate: unit ?? 0,
      warning: unit === undefined ? missing(ctx, t('csLineVehicleOvertime')) : undefined,
      source: { type: 'RATE_CARD', id: firstCard?.id }
    });
  }

  /* Guide: days, then the surcharges in the owner's order */
  if (inputs.withGuide) {
    const guideDays: Record<string, number> = {};
    days.forEach(day => {
      const place = dayPlace(day);
      const card = cardOf(snap, place);
      const group = groupOf(card, place);
      const supplier = localSupplier(snap, 'GUIDE', place, () => true);
      const row = supplier ? costRowFor(supplier.costs, 'DAY', day.dayDate) : undefined;
      const unit = row ? toUsd(row.costAdult, row.currency, card, 'GUIDE') : rateOf(card, group, 'GUIDE_DAY');
      const key = supplier ? `GUIDE:${supplier.record.id}` : `GUIDE:${card?.countryId ?? '-'}:${group}`;
      guideDays[key] = (guideDays[key] || 0) + 1;
      const label = supplier ? `${supplier.record.name}` : t('csLineGuide', { group: group || '-' });
      add(
        lines,
        {
          key,
          category: 'GUIDE',
          label,
          basis: '',
          quantity: 1,
          unitRate: unit ?? 0,
          warning: unit === undefined ? missing(ctx, label) : undefined,
          source: supplier ? { type: 'GUIDE', id: supplier.record.id } : { type: 'RATE_CARD', id: card?.id }
        }
      ).basis = t('csBasisDays', { days: guideDays[key] });
    });
    const guideTotalDays = days.length;
    const surcharge = (key: string, labelKey: string, rateKey: RateKey, quantity: number, basis: string) => {
      if (quantity <= 0) return;
      const unit = rateOf(firstCard, firstGroup, rateKey);
      lines.push({
        key,
        category: 'GUIDE',
        label: t(labelKey),
        basis,
        quantity,
        unitRate: unit ?? 0,
        warning: unit === undefined ? missing(ctx, t(labelKey)) : undefined,
        source: { type: 'RATE_CARD', id: firstCard?.id }
      });
    };
    surcharge('GUIDE:OVERTIME', 'csLineGuideOvertime', 'GUIDE_OVERTIME_HOUR', inputs.guideOvertimeHours, t('csBasisHours', { hours: inputs.guideOvertimeHours }));
    if (inputs.guideTravels) {
      // Accommodation per night, priced by the group of the city the night is in
      const nightsByGroup: Record<string, number> = {};
      days.slice(0, -1).forEach(day => {
        const place = dayPlace(day);
        const group = groupOf(cardOf(snap, place), place) || '-';
        nightsByGroup[group] = (nightsByGroup[group] || 0) + 1;
      });
      Object.entries(nightsByGroup).forEach(([group, nights]) => {
        const unit = rateOf(firstCard, group, 'GUIDE_ACCOMMODATION_NIGHT');
        lines.push({
          key: `GUIDE:ACCOMMODATION:${group}`,
          category: 'GUIDE',
          label: t('csLineGuideAccommodation', { group }),
          basis: t('csBasisNights', { nights }),
          quantity: nights,
          unitRate: unit ?? 0,
          warning: unit === undefined ? missing(ctx, t('csLineGuideAccommodation', { group })) : undefined,
          source: { type: 'RATE_CARD', id: firstCard?.id }
        });
      });
    }
    if (tourMeals === 0) {
      const mealsPerDay = Number(firstCard?.rules.guideMealsPerDay ?? 0);
      const allowanceDays = Math.max(0, guideTotalDays - Math.max(0, Number(inputs.transferOnlyDays) || 0));
      surcharge('GUIDE:MEALS', 'csLineGuideMeals', 'GUIDE_MEAL_ALLOWANCE', allowanceDays * mealsPerDay, t('csBasisGuideMeals', { days: allowanceDays, meals: mealsPerDay }));
    }
    if (!inputs.withVehicle) surcharge('GUIDE:NO_VEHICLE', 'csLineGuideNoVehicle', 'GUIDE_NO_VEHICLE_DAY', guideTotalDays, t('csBasisDays', { days: guideTotalDays }));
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
    const minKm = Number(card?.rules.intercityMinKm ?? 0);
    if (leg && leg.record.distanceKm !== undefined && leg.record.distanceKm !== null && Number(leg.record.distanceKm) <= minKm) return;
    const row = leg ? costRowFor(leg.costs, 'FARE', day.dayDate) : undefined;
    const factor = leg?.record.mode === 'FLIGHT' ? Number(card?.rules.flightFareFactor ?? 1) : 1;
    const unit = row && row.costAdult !== undefined ? toUsd(Number(row.costAdult) * factor, row.currency, card, 'TRANSPORT') : undefined;
    const riders = travellers + (inputs.withGuide && inputs.guideTravels ? 1 : 0);
    const label = t('csLineTransport', { from: placeName(snap, from), to: placeName(snap, to), mode: leg ? t(`rlMode${leg.record.mode}`) : '-' });
    add(lines, {
      key: `TRANSPORT:${from}:${to}:${day.dayNumber}`,
      category: 'TRANSPORT',
      label,
      basis: inputs.withGuide && inputs.guideTravels ? t('csBasisRidersGuide', { n: travellers }) : t('csBasisPerPerson', { n: riders }),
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

export const CATEGORY_ORDER: CostCategory[] = ['HOTEL', 'MEAL', 'VEHICLE', 'GUIDE', 'TICKET', 'EXPERIENCE', 'TRANSPORT', 'SERVICE', 'OTHER'];

export interface PriceResult {
  base: number;
  margin: number;
  holiday: number;
  paymentFee: number;
  total: number;
  perPerson: number;
}

/**
 * Suggested selling price: base x (1 + margin) x (1 + holiday surcharge), grossed up so the
 * payment fee is covered; the price per person is rounded up to a whole USD.
 */
export const suggestPrice = (lines: CostLine[], inputs: Pick<CostSheetInputs, 'travellers' | 'marginPct' | 'holidaySurchargePct' | 'paymentFeePct'>): PriceResult => {
  const base = lines.reduce((sum, line) => sum + lineTotal(line), 0);
  const travellers = Math.max(1, Number(inputs.travellers) || 1);
  const afterMargin = base * (1 + (Number(inputs.marginPct) || 0) / 100);
  const afterHoliday = afterMargin * (1 + (Number(inputs.holidaySurchargePct) || 0) / 100);
  const fee = Math.min(Math.max(Number(inputs.paymentFeePct) || 0, 0), 50) / 100;
  const gross = afterHoliday / (1 - fee);
  const perPerson = base > 0 ? Math.ceil(gross / travellers - 1e-9) : 0;
  const total = perPerson * travellers;
  return {
    base: Math.round(base * 100) / 100,
    margin: Math.round((afterMargin - base) * 100) / 100,
    holiday: Math.round((afterHoliday - afterMargin) * 100) / 100,
    paymentFee: Math.round((total - afterHoliday) * 100) / 100,
    total,
    perPerson
  };
};

/** Highest holiday surcharge of a period on the cards that overlaps the trip dates */
export const suggestHolidaySurcharge = (cards: RateCardVO[], start?: string, end?: string): { pct: number; name?: string } => {
  if (!start) return { pct: 0 };
  const from = start.slice(0, 10);
  const to = (end || start).slice(0, 10);
  let best: { pct: number; name?: string } = { pct: 0 };
  cards.forEach(card =>
    (card.holidays || []).forEach(h => {
      if (h.dateFrom <= to && from <= h.dateTo && h.surchargePct > best.pct) best = { pct: h.surchargePct, name: h.name };
    })
  );
  return best;
};

/** Default inputs for a new sheet */
export const defaultInputs = (travellers: number, cards: RateCardVO[], cityCount: number): CostSheetInputs => ({
  travellers,
  rooms: Math.max(1, Math.ceil(travellers / 2)),
  withVehicle: true,
  withGuide: true,
  vehicleClass: undefined,
  guideTravels: cityCount > 1,
  transferOnlyDays: 0,
  vehicleOvertimeHours: 0,
  guideOvertimeHours: 0,
  marginPct: Number(cards[0]?.defaultMarginPct ?? 0),
  holidaySurchargePct: 0,
  paymentFeePct: Number(cards[0]?.defaultPaymentFeePct ?? 0)
});
