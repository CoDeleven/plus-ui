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
  suggestHolidaySurcharge,
  suggestPrice,
  toUsd,
  vehicleClassFor,
  type CostingDay
} from '@/api/boxhilltravel_manager/resource/costing';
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
  holidays: [{ name: 'Festival', dateFrom: '2027-10-01', dateTo: '2027-10-07', surchargePct: 10 }],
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
  transferOnlyDays: 0,
  vehicleOvertimeHours: 0,
  guideOvertimeHours: 0,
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
    const noVehicle = lines.find(l => l.key === 'GUIDE:NO_VEHICLE');
    expect([noVehicle?.quantity, noVehicle?.unitRate]).toEqual([3, 9]);
  });

  it('adds guide surcharges in order: overtime, accommodation, meal allowance only without meals', () => {
    const noMeals = threeDays.map(d => ({ ...d, meals: '["1"]' }));
    const lines = buildCostLines({ days: noMeals, tripHotelLevel: 'SUPERIOR_4', inputs: inputs({ guideOvertimeHours: 2, guideTravels: true, transferOnlyDays: 1 }) }, SNAP);
    expect(byCat(lines, 'GUIDE').map(l => l.key)).toEqual(['GUIDE:1:A', 'GUIDE:OVERTIME', 'GUIDE:ACCOMMODATION:A', 'GUIDE:MEALS']);
    expect(lines.find(l => l.key === 'GUIDE:MEALS')?.quantity).toBe((3 - 1) * 2);
    expect(lines.find(l => l.key === 'GUIDE:ACCOMMODATION:A')?.quantity).toBe(2);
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

  it('suggests the holiday surcharge of a period the trip overlaps', () => {
    expect(suggestHolidaySurcharge([CARD], '2027-09-28', '2027-10-02')).toEqual({ pct: 10, name: 'Festival' });
    expect(suggestHolidaySurcharge([CARD], '2027-11-01', '2027-11-05').pct).toBe(0);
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
