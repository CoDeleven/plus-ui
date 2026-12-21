/**
 * The costing method with a FAKE rate card (this repository is public: no real rates here).
 * The numbers are chosen so each rule is easy to see, not to look like real prices.
 */
import { describe, expect, it } from 'vitest';
import {
  buildCostLines,
  ceilStep,
  costRowFor,
  costedMeals,
  groupOf,
  lineTotal,
  mergeLines,
  snapshotRequestFor,
  dayRanges,
  estimateTransfers,
  publicTransportSaving,
  transportDays,
  holidayDays,
  linesForLevel,
  packageCoverage,
  priceOptions,
  pricesByGroupSize,
  vehiclePlan,
  suggestPrice,
  toUsd,
  vehicleClassFor,
  type CostingDay
} from '@/api/boxhilltravel_manager/resource/costing';
import { generateTexts } from '@/api/boxhilltravel_manager/resource/quoteTexts';
import type { CostSheetInputs, CostingSnapshot, RateCardVO } from '@/api/boxhilltravel_manager/resource/types';

const CARD: RateCardVO = {
  id: 1,
  countryId: 1,
  currency: 'XXX',
  exchangeRates: { XXX: 10 },
  rules: {
    steps: { ACCOMMODATION: 10, MEAL: 5, VEHICLE: 5, GUIDE: 5, TRANSPORT: 5, HOURLY: 1, TICKET: 1, OTHER: 1 },
    ticketMinimum: 4,
    childrenPayAdultTickets: true,
    flightFareFactor: 0.5,
    guideMealsPerDay: 2,
    intercityMinKm: 100
  },
  cityGroups: [
    { code: 'A', cityIds: [11] },
    { code: 'B', cityIds: [], isDefault: true }
  ],
  vehicleClasses: [
    { code: 'S', label: 'Small', maxGuests: 2 },
    { code: 'M', label: 'Medium', maxGuests: 5 }
  ],
  rates: {
    A: { MEAL_PP: 2, HOTEL_SUPERIOR_4: 20, VEHICLE_S: 30, VEHICLE_M: 40, GUIDE_DAY: 50, GUIDE_OVERTIME_HOUR: 3, VEHICLE_OVERTIME_HOUR: 1, GUIDE_ACCOMMODATION_NIGHT: 7, GUIDE_MEAL_ALLOWANCE: 1, PUBLIC_TRANSPORT_PP_DAY: 1, GUIDE_NO_VEHICLE_DAY: 9 },
    B: { MEAL_PP: 1, HOTEL_SUPERIOR_4: 10, VEHICLE_S: 20, VEHICLE_M: 30, GUIDE_DAY: 40, GUIDE_OVERTIME_HOUR: 3, VEHICLE_OVERTIME_HOUR: 1, GUIDE_ACCOMMODATION_NIGHT: 6, GUIDE_MEAL_ALLOWANCE: 1, PUBLIC_TRANSPORT_PP_DAY: 1, GUIDE_NO_VEHICLE_DAY: 9 }
  },
  holidays: [{ name: 'Festival', dateFrom: '2027-10-01', dateTo: '2027-10-07', confirmed: true }],
  status: 1
};

const SNAP: CostingSnapshot = {
  takenAt: '2026-12-21 10:00:00',
  rateCards: { '1': CARD },
  cityCountry: { '11': 1, '12': 1 },
  placeNames: { '11': 'Alpha', '12': 'Beta' },
  resources: [
    { type: 'SIGHT', record: { id: 401, name: 'Palace', countryId: 1, cityId: 11 }, costs: [{ kind: 'TICKET', label: 'Peak adult', unit: 'PER_PERSON', costAdult: 21, currency: 'XXX' }] },
    { type: 'SIGHT', record: { id: 402, name: 'Park', countryId: 1, cityId: 11 }, costs: [{ kind: 'TICKET', label: 'Peak adult', unit: 'PER_PERSON', costAdult: 5, currency: 'XXX' }] },
    { type: 'TRANSPORT', record: { id: 901, name: 'Alpha → Beta', countryId: 1, cityId: 11, toCityId: 12, mode: 'FLIGHT', distanceKm: 900 }, costs: [{ kind: 'FARE', label: 'Full fare', unit: 'PER_PERSON', costAdult: 1000, currency: 'XXX' }] }
  ]
};

const inputs = (over: Partial<CostSheetInputs> = {}): CostSheetInputs => ({
  travellers: 2,
  rooms: 1,
  withVehicle: true,
  withGuide: true,
  guideTravels: false,
  guideHomeCityId: 11,
  days: {},
  levels: ['SUPERIOR_4'],
  groupSizes: [],
  holidaySurchargeOn: true,
  marginPct: 0,
  holidaySurchargePct: 0,
  paymentFeePct: 0,
  ...over
});

/** 3 days 2 nights in Alpha (group A), 4 meals (2 lunches, 2 dinners), the owner's example shape */
const threeDays: CostingDay[] = [
  { dayNumber: 1, toDestinationId: 11, meals: '["3"]' },
  { dayNumber: 2, fromDestinationId: 11, toDestinationId: 11, meals: '["1","2","3"]' },
  { dayNumber: 3, fromDestinationId: 11, toDestinationId: 11, meals: '["1","2"]' }
];
const byCat = (lines: ReturnType<typeof buildCostLines>, cat: string) => lines.filter(l => l.category === cat);
const sum = (lines: ReturnType<typeof buildCostLines>) => lines.reduce((s, l) => s + lineTotal(l), 0);

describe('conversion and rounding (convert the unit price, round up, then multiply)', () => {
  it('rounds up to the step', () => {
    expect(ceilStep(12.01, 5)).toBe(15);
    expect(ceilStep(15, 5)).toBe(15);
    expect(ceilStep(0.3, 1)).toBe(1);
  });
  it('converts local prices with the card and keeps USD prices', () => {
    expect(toUsd(21, 'XXX', CARD, 'TICKET')).toBe(3); // 2.1 -> 3
    expect(toUsd(101, 'XXX', CARD, 'ACCOMMODATION')).toBe(20); // 10.1 -> 20
    expect(toUsd(33.5, 'USD', CARD, 'MEAL')).toBe(33.5);
    expect(toUsd(10, 'YYY', CARD, 'MEAL')).toBeUndefined();
  });
  it('finds the city group, the vehicle class and the cost row of a date', () => {
    expect(groupOf(CARD, 11)).toBe('A');
    expect(groupOf(CARD, 99)).toBe('B');
    expect(vehicleClassFor(CARD, 2)?.code).toBe('S');
    expect(vehicleClassFor(CARD, 3)?.code).toBe('M');
    expect(vehicleClassFor(CARD, 30)?.code).toBe('M');
    const rows = [
      { kind: 'ROOM' as const, label: 'Standard', unit: 'PER_ROOM_NIGHT' as const, costAdult: 1, currency: 'USD' },
      { kind: 'ROOM' as const, label: 'Peak', dateFrom: '2027-05-01', dateTo: '2027-05-05', unit: 'PER_ROOM_NIGHT' as const, costAdult: 2, currency: 'USD' }
    ];
    expect(costRowFor(rows, 'ROOM', '2027-05-03')?.label).toBe('Peak');
    expect(costRowFor(rows, 'ROOM', '2027-06-03')?.label).toBe('Standard');
  });
  it('costs lunch and dinner only (breakfast is in the room rate)', () => {
    expect(costedMeals('["1","2","3"]')).toBe(2);
    expect(costedMeals('1,3')).toBe(1);
    expect(costedMeals(undefined)).toBe(0);
  });
});

describe('line builder', () => {
  it('prices the base example: meals, rooms x nights, vehicle and guide per day', () => {
    const lines = buildCostLines({ days: threeDays, tripHotelLevel: 'SUPERIOR_4', inputs: inputs() }, SNAP);
    expect(byCat(lines, 'MEAL').map(l => [l.quantity, l.unitRate])).toEqual([[8, 2]]); // 2 people x 4 meals
    expect(byCat(lines, 'HOTEL').map(l => [l.quantity, l.unitRate, l.basis])).toEqual([[2, 20, expect.stringContaining('"nights":2')]]);
    expect(byCat(lines, 'VEHICLE').map(l => [l.quantity, l.unitRate])).toEqual([[3, 30]]); // small car, 3 days
    expect(byCat(lines, 'GUIDE').map(l => [l.quantity, l.unitRate])).toEqual([[3, 50]]);
    expect(sum(lines)).toBe(8 * 2 + 2 * 20 + 3 * 30 + 3 * 50);
  });

  it('prices each night and day by the group of its city', () => {
    const days: CostingDay[] = [
      { dayNumber: 1, toDestinationId: 11 },
      { dayNumber: 2, fromDestinationId: 11, toDestinationId: 12 },
      { dayNumber: 3, fromDestinationId: 12, toDestinationId: 12 }
    ];
    const lines = buildCostLines({ days, tripHotelLevel: 'SUPERIOR_4', inputs: inputs() }, SNAP);
    const hotels = byCat(lines, 'HOTEL').map(l => l.unitRate).toSorted();
    expect(hotels).toEqual([10, 20]); // night 1 in A, night 2 in B
  });

  it('uses public transport per person per day and the no-vehicle guide surcharge without a vehicle', () => {
    const lines = buildCostLines({ days: threeDays, tripHotelLevel: 'SUPERIOR_4', inputs: inputs({ withVehicle: false }) }, SNAP);
    expect(byCat(lines, 'VEHICLE').map(l => [l.key.split(':')[0], l.quantity])).toEqual([['PUBLIC', 6]]); // 2 people x 3 days
    const noVehicle = lines.find(l => l.key === 'GUIDE:NO_VEHICLE:1:A');
    expect([noVehicle?.quantity, noVehicle?.unitRate]).toEqual([3, 9]);
  });

  it('adds guide surcharges in order: overtime, accommodation, meal allowance only without meals', () => {
    const noMeals = threeDays.map(d => ({ ...d, meals: '["1"]' }));
    const perDay = { '1': { guideOvertimeHours: 2, transferOnly: true } };
    const lines = buildCostLines({ days: noMeals, tripHotelLevel: 'SUPERIOR_4', inputs: inputs({ days: perDay, guideHomeCityId: 99 }) }, SNAP);
    expect(byCat(lines, 'GUIDE').map(l => l.key)).toEqual(['GUIDE:DAY:1:A', 'GUIDE:OT:1:A', 'GUIDE:ACCOMMODATION:1:A', 'GUIDE:MEALS:1:A']);
    expect(lines.find(l => l.key === 'GUIDE:MEALS:1:A')?.quantity).toBe((3 - 1) * 2);
    expect(lines.find(l => l.key === 'GUIDE:ACCOMMODATION:1:A')?.quantity).toBe(2);
    // China rule: no guide accommodation for nights in the guide's home city
    const home = buildCostLines({ days: noMeals, tripHotelLevel: 'SUPERIOR_4', inputs: inputs({ guideHomeCityId: 11 }) }, SNAP);
    expect(home.some(l => l.key.startsWith('GUIDE:ACCOMMODATION'))).toBe(false);
    const withMeals = buildCostLines({ days: threeDays, tripHotelLevel: 'SUPERIOR_4', inputs: inputs() }, SNAP);
    expect(withMeals.some(l => l.key === 'GUIDE:MEALS')).toBe(false);
  });

  it('prices tickets of picked sights with the minimum, per traveller', () => {
    const days = threeDays.map((d, i) => (i === 1 ? { ...d, activities: [{ title: 'Palace', resourceType: 'SIGHT' as const, resourceId: 401 }, { title: 'Park', resourceType: 'SIGHT' as const, resourceId: 402 }, { title: 'Unknown', resourceType: 'SIGHT' as const, resourceId: 999 }] } : d));
    const tickets = byCat(buildCostLines({ days, tripHotelLevel: 'SUPERIOR_4', inputs: inputs() }, SNAP), 'TICKET');
    expect(tickets.map(l => [l.quantity, l.unitRate])).toEqual([
      [2, 4], // 2.1 -> 3, minimum 4
      [2, 4], // 0.5 -> 1, minimum 4
      [2, 0]
    ]);
    expect(tickets[2].warning).toBeTruthy();
  });

  it('adds an intercity leg per person (flight factor, guide at guest standard)', () => {
    const days: CostingDay[] = [
      { dayNumber: 1, toDestinationId: 11 },
      { dayNumber: 2, fromDestinationId: 11, toDestinationId: 12 }
    ];
    const lines = buildCostLines({ days, tripHotelLevel: 'SUPERIOR_4', inputs: inputs({ guideTravels: true }) }, SNAP);
    const leg = byCat(lines, 'TRANSPORT')[0];
    expect([leg.quantity, leg.unitRate]).toEqual([3, 50]); // 1000 x 0.5 = 500 / 10 = 50; 2 guests + guide
  });

  it('flags a missing rate instead of guessing', () => {
    const lines = buildCostLines({ days: threeDays, tripHotelLevel: 'MIXED', inputs: inputs() }, SNAP);
    const hotel = byCat(lines, 'HOTEL')[0];
    expect(hotel.unitRate).toBe(0);
    expect(hotel.warning).toBeTruthy();
  });
});

describe('overrides, price and snapshot', () => {
  it('keeps overrides and hand-added lines when rebuilding', () => {
    const first = buildCostLines({ days: threeDays, tripHotelLevel: 'SUPERIOR_4', inputs: inputs() }, SNAP);
    first[0].override = 99;
    const manual = { key: 'MANUAL:1', category: 'OTHER' as const, label: 'Visa', basis: '', quantity: 1, unitRate: 5, manual: true };
    const merged = mergeLines(buildCostLines({ days: threeDays, tripHotelLevel: 'SUPERIOR_4', inputs: inputs() }, SNAP), [...first, manual]);
    expect(merged.find(l => l.key === first[0].key)?.override).toBe(99);
    expect(merged.at(-1)).toEqual(manual);
  });

  it('adds margin, holiday surcharge and payment fee separately', () => {
    const lines = [{ key: 'x', category: 'OTHER' as const, label: '', basis: '', quantity: 1, unitRate: 1000 }];
    const p = suggestPrice(lines, { travellers: 2, marginPct: 20, holidaySurchargePct: 10, paymentFeePct: 0 });
    expect(p).toMatchObject({ base: 1000, margin: 200, holiday: 120, total: 1320, perPerson: 660 });
    const withFee = suggestPrice(lines, { travellers: 2, marginPct: 0, holidaySurchargePct: 0, paymentFeePct: 20 });
    expect(withFee.total).toBe(1250); // 1000 / (1 - 0.2)
  });

  it('applies the holiday surcharge pro rata to the holiday days, after margin, and can be switched off', () => {
    const days: CostingDay[] = ['2027-09-29', '2027-09-30', '2027-10-01', '2027-10-02'].map((dayDate, i) => ({ dayNumber: i + 1, dayDate, toDestinationId: 11 }));
    expect(holidayDays(days, SNAP).map(d => d.dayNumber)).toEqual([3, 4]);
    const lines = [{ key: 'x', category: 'OTHER' as const, label: '', basis: '', quantity: 1, unitRate: 1000 }];
    const p = suggestPrice(lines, { travellers: 2, marginPct: 10, holidaySurchargePct: 30, paymentFeePct: 0 }, { holidayDays: 2, serviceDays: 4 });
    expect(p).toMatchObject({ margin: 100, holiday: 165, total: 1266, holidayShare: 0.5 }); // 1100 x 30% x 2/4
    expect(suggestPrice(lines, { travellers: 2, marginPct: 10, holidaySurchargePct: 30, holidaySurchargeOn: false, paymentFeePct: 0 }, { holidayDays: 2, serviceDays: 4 }).holiday).toBe(0);
  });

  it('rounds the selling price per guest up to the card step', () => {
    const lines = [{ key: 'x', category: 'OTHER' as const, label: '', basis: '', quantity: 1, unitRate: 1001 }];
    expect(suggestPrice(lines, { travellers: 2, marginPct: 0, holidaySurchargePct: 0, paymentFeePct: 0 }, { sellPriceStep: 10 })).toMatchObject({ perPerson: 510, total: 1020 });
  });

  it('asks the snapshot for every place and picked record of the days', () => {
    const req = snapshotRequestFor([
      { dayNumber: 1, toDestinationId: 11, hotelResourceId: 301, activities: [{ resourceType: 'SIGHT', resourceId: 401 }, { title: 'typed' }] },
      { dayNumber: 2, fromDestinationId: 11, toDestinationId: 12 }
    ]);
    expect(req.destinationIds.toSorted()).toEqual(['11', '12']);
    expect(req.resources).toEqual([
      { type: 'HOTEL', id: 301 },
      { type: 'SIGHT', id: 401 }
    ]);
  });
});

/* ---------------- Vietnam-style rules, transfers, packages, levels (FAKE numbers) ---------------- */

const VN: RateCardVO = {
  ...CARD,
  id: 2,
  countryId: 2,
  rules: {
    ...CARD.rules,
    guideAccommodationRule: 'MULTI_CITY_LONG_LEGS',
    guideAccommodationMinKm: 100,
    guideMealAllowanceMaxGuests: 7,
    publicTransportPaidByGuests: true,
    vehicleKmPerDay: 100,
    driverTipDefault: true
  },
  cityGroups: [{ code: 'A', cityIds: [], isDefault: true }],
  vehicleClasses: [
    { code: 'S', label: 'Small', maxGuests: 2 },
    { code: 'M', label: 'Medium', maxGuests: 4 },
    { code: 'L', label: 'Large', maxGuests: 10 }
  ],
  rates: {
    A: {
      MEAL_PP: 1,
      HOTEL_SUPERIOR_4: 10,
      HOTEL_DELUXE_5: 30,
      VEHICLE_S: 20,
      VEHICLE_M: 25,
      VEHICLE_L: 40,
      VEHICLE_OT_S: 2,
      VEHICLE_OT_L: 4,
      VEHICLE_EXTRA_KM: 1,
      DRIVER_TIP_S: 3,
      DRIVER_TIP_L: 5,
      TRANSFER_S: 7,
      GUIDE_DAY: 30,
      GUIDE_OTHER_LANGUAGE_DAY: 6,
      GUIDE_ACCOMMODATION_NIGHT: 8,
      GUIDE_MEAL_ALLOWANCE: 2,
      GUIDE_NO_VEHICLE_DAY: 4,
      GUIDE_HOLIDAY_DAY: 9
    }
  },
  holidays: [{ name: 'New Year', dateFrom: '2027-02-04', dateTo: '2027-02-10', confirmed: true }]
};
const VSNAP: CostingSnapshot = {
  takenAt: '2026-12-21 10:00:00',
  rateCards: { '2': VN },
  cityCountry: { '21': 2, '22': 2 },
  placeNames: { '21': 'North', '22': 'Bay' },
  resources: [
    { type: 'TRANSPORT', record: { id: 1, name: 'North → Bay', countryId: 2, cityId: 21, toCityId: 22, mode: 'CAR', distanceKm: 170 }, costs: [] },
    { type: 'HOTEL', record: { id: 5, name: 'Bay Deluxe', countryId: 2, cityId: 22, hotelLevel: 'DELUXE_5' }, costs: [{ kind: 'ROOM', label: 'Std', unit: 'PER_ROOM_NIGHT', costAdult: 50, currency: 'USD' }] },
    {
      type: 'PACKAGE',
      record: { id: 9, name: 'Bay cruise', countryId: 2, cityId: 22, nights: 1, coversMeals: true },
      costs: [
        { kind: 'CABIN', level: 'SUPERIOR_4', label: 'Cabin', unit: 'PER_PERSON', costAdult: 40, currency: 'USD' },
        { kind: 'CABIN', level: 'DELUXE_5', label: 'Suite', unit: 'PER_PERSON', costAdult: 60, currency: 'USD' }
      ]
    }
  ]
};
const vnDays: CostingDay[] = [
  { dayNumber: 1, dayDate: '2027-02-02', toDestinationId: 21, meals: '[]' },
  { dayNumber: 2, dayDate: '2027-02-03', fromDestinationId: 21, toDestinationId: 22, meals: '[]' },
  { dayNumber: 3, dayDate: '2027-02-04', fromDestinationId: 22, toDestinationId: 22, meals: '[]' }
];
const vnLines = (over: Partial<CostSheetInputs> = {}, days = vnDays) => buildCostLines({ days, tripHotelLevel: 'SUPERIOR_4', inputs: inputs({ guideTravels: true, driverTip: true, ...over }) }, VSNAP);

describe('per-country rules (Vietnam-style card)', () => {
  it('chooses one vehicle that fits, or the cheapest mix above the largest size', () => {
    expect(vehiclePlan(VN, 'A', 3).vehicles.map(v => [v.cls.code, v.count])).toEqual([['M', 1]]);
    const big = vehiclePlan(VN, 'A', 13);
    expect(big.vehicles.map(v => [v.cls.code, v.count])).toEqual([['L', 1], ['M', 1]]); // 10 + 4 seats 13 at the lowest cost
    expect(big.note?.key).toBe('csSeveralVehicles');
    expect(vehiclePlan(VN, 'A', 5, 'M').vehicles).toEqual([{ cls: VN.vehicleClasses[1], count: 2 }]);
  });

  it('adds extra km, size-banded overtime and driver tips per vehicle per day', () => {
    const lines = vnLines({ days: { '2': { extraKm: 70, vehicleOvertimeHours: 2 } } });
    expect(lines.find(l => l.key === 'VEHICLE:KM:2:A:S')).toMatchObject({ quantity: 70, unitRate: 1 });
    expect(lines.find(l => l.key === 'VEHICLE:OT:2:A:S')).toMatchObject({ quantity: 2, unitRate: 2 });
    expect(lines.find(l => l.key === 'VEHICLE:TIP:2:A:S')).toMatchObject({ quantity: 3, unitRate: 3 });
    expect(vnLines({ driverTip: false }).some(l => l.key.startsWith('VEHICLE:TIP'))).toBe(false);
  });

  it('has no public transport cost line when guests pay it themselves', () => {
    const lines = vnLines({ withVehicle: false });
    expect(lines.some(l => l.key.startsWith('PUBLIC'))).toBe(false);
    expect(lines.find(l => l.key === 'GUIDE:NO_VEHICLE:2:A')?.quantity).toBe(3);
  });

  it('applies the guide rules: other language, long-leg accommodation, small-group meal allowance, holiday allowance', () => {
    const lines = vnLines({ otherLanguageGuide: true });
    expect(lines.find(l => l.key === 'GUIDE:LANG:2:A')?.quantity).toBe(3);
    expect(lines.find(l => l.key === 'GUIDE:ACCOMMODATION:2:A')?.quantity).toBe(2);
    expect(lines.find(l => l.key === 'GUIDE:MEALS:2:A')?.quantity).toBe(6);
    expect(lines.find(l => l.key === 'GUIDE:HOLIDAY:2:A')?.quantity).toBe(1); // only day 3 is on a holiday
    expect(vnLines({ guideTravels: false }).some(l => l.key.startsWith('GUIDE:ACCOMMODATION'))).toBe(false);
    expect(vnLines({ travellers: 8, rooms: 4 }).some(l => l.key.startsWith('GUIDE:MEALS'))).toBe(false);
  });

  it('prices a transfer-only day with transfers instead of a day hire', () => {
    const lines = vnLines({ days: { '1': { transferOnly: true } } });
    expect(lines.find(l => l.category === 'TRANSFER')).toMatchObject({ quantity: 1, unitRate: 7 });
    expect(lines.find(l => l.key === 'VEHICLE:2:A:S')?.quantity).toBe(2); // days 2 and 3 only
  });

  it('counts a city-change day once until staff confirm both cities are paid', () => {
    const once = vnLines();
    const both = vnLines({ days: { '2': { bothCities: true } } });
    expect(both.find(l => l.key === 'VEHICLE:2:A:S')!.quantity - once.find(l => l.key === 'VEHICLE:2:A:S')!.quantity).toBe(1);
    expect(both.find(l => l.key === 'GUIDE:DAY:2:A')!.quantity - once.find(l => l.key === 'GUIDE:DAY:2:A')!.quantity).toBe(1);
  });
});

describe('packages and hotel levels side by side', () => {
  const withCruise = vnDays.map(d => (d.dayNumber === 2 ? { ...d, meals: '["2","3"]', activities: [{ resourceType: 'PACKAGE' as const, resourceId: 9 }] } : d));
  it('a package covers its nights and meals, so no hotel or meals are counted for them', () => {
    expect([...packageCoverage(withCruise, VSNAP).keys()]).toEqual([2]);
    const lines = vnLines({}, withCruise);
    expect(byCat(lines, 'HOTEL').reduce((n, l) => n + l.quantity, 0)).toBe(1); // night of day 1 only
    expect(byCat(lines, 'MEAL')).toEqual([]);
    expect(byCat(lines, 'PACKAGE')).toEqual([expect.objectContaining({ quantity: 2, unitRate: 40, level: 'SUPERIOR_4' })]);
  });

  it('meals on board count as trip meals (no guide meal allowance) and a road leg has no ticket line', () => {
    const lines = vnLines({}, withCruise);
    expect(lines.some(l => l.key.startsWith('GUIDE:MEALS'))).toBe(false);
    expect(byCat(lines, 'TRANSPORT')).toEqual([]);
  });

  it('computes shared lines once: options differ only by hotel and package lines', () => {
    const sheet = inputs({ guideTravels: true, levels: ['SUPERIOR_4', 'DELUXE_5'], levelHotels: { DELUXE_5: { '22': 5 } } });
    const lines = buildCostLines({ days: withCruise, tripHotelLevel: 'SUPERIOR_4', inputs: sheet }, VSNAP);
    const shared = lines.filter(l => !l.level).reduce((n, l) => n + lineTotal(l), 0);
    const levelTotal = (level: string) => lines.filter(l => l.level === level).reduce((n, l) => n + lineTotal(l), 0);
    const [, deluxe] = priceOptions(lines, sheet);
    const base = (level: string) => linesForLevel(lines, level, sheet.levels).reduce((n, l) => n + lineTotal(l), 0);
    expect(base('SUPERIOR_4')).toBe(shared + levelTotal('SUPERIOR_4'));
    expect(base('DELUXE_5')).toBe(shared + levelTotal('DELUXE_5'));
    expect(shared).toBeGreaterThan(0);
    expect(lines.find(l => l.level === 'DELUXE_5' && l.category === 'PACKAGE')?.unitRate).toBe(60);
    // Customer subtotals add up to the total exactly
    expect(deluxe.groups.reduce((n, g) => n + g.total, 0)).toBeCloseTo(deluxe.total, 6);
  });

  it('prices other group sizes with the vehicle chosen again', () => {
    const sheet = inputs({ guideTravels: true, groupSizes: [2, 6] });
    const rows = pricesByGroupSize({ days: vnDays, tripHotelLevel: 'SUPERIOR_4', inputs: sheet }, VSNAP, []);
    expect(rows.map(r => r.size)).toEqual([2, 6]);
    expect(rows[1].options[0].perPerson).toBeLessThan(rows[0].options[0].perPerson);
  });
});

describe('transfer estimates and the default group', () => {
  it('fills missing transfers from the day hire (pct, rounded up) and marks them as estimates', () => {
    const card: RateCardVO = { ...VN, rules: { ...VN.rules, transferEstimatePct: 50, transferEstimateStep: 5 }, rates: { A: { VEHICLE_S: 21, VEHICLE_M: 25, TRANSFER_L: 9 } }, estimatedRates: [] };
    const result = estimateTransfers(card);
    expect(result.rates.A).toMatchObject({ TRANSFER_S: 15, TRANSFER_M: 15, TRANSFER_L: 9 }); // 10.5 -> 15, 12.5 -> 15, typed rate kept
    expect(result.estimatedRates.toSorted()).toEqual(['A:TRANSFER_M', 'A:TRANSFER_S']);
    expect(result.filled).toBe(2);
  });
  it('flags a transfer line priced with an estimate', () => {
    const card = { ...VN, estimatedRates: ['A:TRANSFER_S'] };
    const lines = buildCostLines({ days: vnDays, tripHotelLevel: 'SUPERIOR_4', inputs: inputs({ days: { '1': { transferOnly: true } } }) }, { ...VSNAP, rateCards: { '2': card } });
    expect(lines.find(l => l.category === 'TRANSFER')?.warning).toBe('csEstimateRate');
  });
  it('prices a city in no group with the default group, even when the default group lists cities', () => {
    const card: RateCardVO = { ...CARD, cityGroups: [{ code: 'A', cityIds: [11] }, { code: 'B', cityIds: [12], isDefault: true }] };
    expect(groupOf(card, 12)).toBe('B');
    expect(groupOf(card, 77)).toBe('B');
    expect(groupOf(card, 11)).toBe('A');
  });
});

describe('in-city transport per day', () => {
  const pub = (n: string) => ({ [n]: { transport: 'PUBLIC' as const } });
  it('a public-transport day has no hire, overtime, km or tip lines, but keeps its transfers', () => {
    const lines = vnLines({ days: { ...pub('2'), '2': { transport: 'PUBLIC', extraKm: 50, vehicleOvertimeHours: 2, transfers: 1 } } });
    expect(lines.find(l => l.key === 'VEHICLE:2:A:S')?.quantity).toBe(2); // days 1 and 3 by car
    expect(lines.find(l => l.key.startsWith('VEHICLE:KM'))).toBeUndefined();
    expect(lines.find(l => l.key.startsWith('VEHICLE:OT'))).toBeUndefined();
    expect(lines.find(l => l.key === 'VEHICLE:TIP:2:A:S')?.quantity).toBe(2);
    expect(lines.find(l => l.category === 'TRANSFER')?.quantity).toBe(1);
    expect(lines.find(l => l.key === 'GUIDE:NO_VEHICLE:2:A')?.quantity).toBe(1);
  });
  it('paid by guests: no public line; otherwise per person per day, with the guide when the card says so', () => {
    expect(vnLines({ days: pub('3') }).some(l => l.key.startsWith('PUBLIC'))).toBe(false);
    const card = { ...VN, rules: { ...VN.rules, publicTransportPaidByGuests: false, publicTransportCountsGuide: true }, rates: { A: { ...VN.rates.A, PUBLIC_TRANSPORT_PP_DAY: 2 } } };
    const snap = { ...VSNAP, rateCards: { '2': card } };
    const lines = buildCostLines({ days: vnDays, tripHotelLevel: 'SUPERIOR_4', inputs: inputs({ guideTravels: true, days: pub('3') }) }, snap);
    expect(lines.find(l => l.key.startsWith('PUBLIC'))).toMatchObject({ quantity: 3, unitRate: 2 }); // 2 guests + guide
  });
  it('warns softly for big groups and city-change days', () => {
    const card = { ...VN, rules: { ...VN.rules, publicTransportPaidByGuests: false, publicTransportMaxGuests: 6 }, rates: { A: { ...VN.rates.A, PUBLIC_TRANSPORT_PP_DAY: 2 } } };
    const lines = buildCostLines({ days: vnDays, tripHotelLevel: 'SUPERIOR_4', inputs: inputs({ travellers: 8, rooms: 4, days: pub('2') }) }, { ...VSNAP, rateCards: { '2': card } });
    expect(lines.find(l => l.key.startsWith('PUBLIC'))?.warning).toBe('csPublicBigGroup {"n":8,"max":6} csPublicLuggage {"day":2}');
  });
  it('"none" days have no transport line but the no-vehicle guide surcharge', () => {
    const lines = vnLines({ days: { '3': { transport: 'NONE' } } });
    expect(lines.find(l => l.key === 'VEHICLE:2:A:S')?.quantity).toBe(2);
    expect(lines.find(l => l.key === 'GUIDE:NO_VEHICLE:2:A')?.quantity).toBe(1);
  });
  it('groups days by mode, writes ranges and shows the saving against a private car', () => {
    const sheet = inputs({ guideTravels: true, days: { '2': { transport: 'PUBLIC' }, '3': { transport: 'NONE' } } });
    expect(transportDays(vnDays, sheet)).toEqual({ CAR: [1], PUBLIC: [2], NONE: [3] });
    expect(dayRanges([4, 3, 6, 7, 8])).toBe('3-4, 6-8');
    const saving = publicTransportSaving({ days: vnDays, tripHotelLevel: 'SUPERIOR_4', inputs: sheet }, VSNAP);
    expect(saving?.days).toEqual([2, 3]);
    expect(saving!.perPerson).toBeGreaterThan(0);
    expect(publicTransportSaving({ days: vnDays, tripHotelLevel: 'SUPERIOR_4', inputs: inputs() }, VSNAP)).toBeUndefined();
  });
});

describe('generated texts for public transport', () => {
  it('Vietnam-style: fares paid locally go to Not included', () => {
    const sheet = inputs({ guideTravels: true, days: { '2': { transport: 'PUBLIC' }, '3': { transport: 'PUBLIC' } } });
    const input = { days: vnDays, tripHotelLevel: 'SUPERIOR_4', inputs: sheet };
    const texts = generateTexts(input, buildCostLines(input, VSNAP), VSNAP);
    expect(texts.excludes).toContain('ciPublicPaidLocally {"days":"2-3"}');
    expect(texts.includes).toContain('ciCarDays {"days":"1"}');
  });
  it('China-style: fares included with the guide', () => {
    const card = { ...VN, rules: { ...VN.rules, publicTransportPaidByGuests: false } };
    const snap = { ...VSNAP, rateCards: { '2': card } };
    const sheet = inputs({ guideTravels: true, days: { '2': { transport: 'PUBLIC' } } });
    const input = { days: vnDays, tripHotelLevel: 'SUPERIOR_4', inputs: sheet };
    expect(generateTexts(input, buildCostLines(input, snap), snap).includes).toContain('ciPublicIncluded {"days":"2"}');
  });
});
