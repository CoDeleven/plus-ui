/** Refund rule of 2026-12-21 and the to-book list (fake amounts only) */
import { describe, expect, it } from 'vitest';
import { bookingProgress, buildBookingItems, mergeBookingItems } from '@/api/boxhilltravel_manager/order_ops/bookingItems';
import { type RefundInput, calculateRefund, daysBetween, percentFor, RULE_2026_12_21, todayEastern } from '@/api/boxhilltravel_manager/order_ops/refundRule';
import type { CostingDay } from '@/api/boxhilltravel_manager/resource/costing';
import type { CostSheetVO, RateCardVO } from '@/api/boxhilltravel_manager/resource/types';

const base: RefundInput = {
  departureDate: '2027-05-31',
  requestDate: '2027-05-01',
  noShow: false,
  totalAmount: 1000,
  paidAmount: 1000,
  separateAmount: 0,
  separateRefund: 0,
  donationAmount: 0
};

describe('refund rule of 2026-12-21', () => {
  it('bands: 30+ days full refund (day 30 included), 15-29 days 50%, 0-14 days 100%', () => {
    expect([30, 29, 15, 14, 0, -3].map(d => percentFor(RULE_2026_12_21, d))).toEqual([0, 50, 50, 100, 100, 100]);
    expect(calculateRefund(base)).toMatchObject({ daysBefore: 30, percent: 0, refund: 1000 });
    expect(calculateRefund({ ...base, requestDate: '2027-05-02' })).toMatchObject({ daysBefore: 29, percent: 50, refund: 500 });
    expect(calculateRefund({ ...base, noShow: true })).toMatchObject({ percent: 100, refund: 0 });
  });

  it('counts from the original date when the date was changed within 60 days of it', () => {
    const changed = { ...base, departureDate: '2027-07-31', originalDepartureDate: '2027-05-31', requestDate: '2027-05-10' };
    expect(calculateRefund({ ...changed, dateChangedOn: '2027-04-15' })).toMatchObject({ fromOriginalDate: true, daysBefore: 21, percent: 50 });
    expect(calculateRefund({ ...changed, dateChangedOn: '2027-03-01' })).toMatchObject({ fromOriginalDate: false, daysBefore: 82, percent: 0 });
  });

  it('gives bookings made before go-live whichever rule is better for the customer', () => {
    const old = { ...base, bookingDate: '2026-12-15', bookingPolicyCode: 'STD-2026-12-10', goLiveDate: '2027-01-05' };
    // 45 days: new rule 0%, old table 20% -> 0%
    expect(calculateRefund({ ...old, requestDate: '2027-04-16' })).toMatchObject({ percent: 0, usedOldPolicy: false, oldPercent: 20 });
    // Booked after go-live: the old table is not compared
    expect(calculateRefund({ ...old, bookingDate: '2027-02-01', requestDate: '2027-05-10' }).oldPercent).toBeUndefined();
  });

  it('keeps separately priced items under their own conditions, returns the donation, charges no card fee', () => {
    const r = calculateRefund({ ...base, requestDate: '2027-05-10', totalAmount: 1210, paidAmount: 1210, separateAmount: 200, separateRefund: 50, donationAmount: 10 });
    expect(r).toMatchObject({ packageBase: 1000, packageCharge: 500, separateCharge: 150, totalCharge: 650, refund: 560 });
    expect(r.steps.map(s => s.key)).toContain('rfStepNoCardFee');
  });

  it('never refunds below zero and shows what the customer would still owe', () => {
    expect(calculateRefund({ ...base, requestDate: '2027-05-25', paidAmount: 300 })).toMatchObject({ refund: 0, stillOwed: 700 });
  });

  it('counts whole days and uses the US Eastern date', () => {
    expect(daysBetween('2027-02-27', '2027-03-01')).toBe(2);
    expect(todayEastern(new Date('2027-01-01T03:00:00Z'))).toBe('2026-12-31');
  });
});

const CARD: RateCardVO = {
  countryId: 2,
  currency: 'XXX',
  exchangeRates: {},
  rules: { steps: {} },
  cityGroups: [{ code: 'A', cityIds: [], isDefault: true }],
  vehicleClasses: [{ code: 'M', label: 'Medium', maxGuests: 4 }],
  rates: { A: {} },
  holidays: [],
  status: 1
};
const days: CostingDay[] = [
  { dayNumber: 1, dayDate: '2027-03-02', toDestinationId: 21, hotelName: 'Lake Hotel' },
  { dayNumber: 2, dayDate: '2027-03-03', fromDestinationId: 21, toDestinationId: 21, hotelName: 'Lake Hotel', activities: [{ resourceType: 'SIGHT', resourceId: 7, title: 'Temple' }] },
  { dayNumber: 3, dayDate: '2027-03-04', fromDestinationId: 21, toDestinationId: 22, activities: [{ resourceType: 'PACKAGE', resourceId: 9 }] },
  { dayNumber: 4, dayDate: '2027-03-05', fromDestinationId: 22, toDestinationId: 22 }
];
const sheet = {
  versionId: 1,
  inputs: { travellers: 2, rooms: 1, withVehicle: true, withGuide: true, guideTravels: true, days: { '1': { transferOnly: true } }, levels: ['SUPERIOR_4'], groupSizes: [], marginPct: 0, holidaySurchargeOn: true, holidaySurchargePct: 0, paymentFeePct: 0 },
  lines: [],
  snapshot: {
    takenAt: '2026-12-21 10:00:00',
    rateCards: { '2': CARD },
    cityCountry: { '21': 2, '22': 2 },
    placeNames: { '21': 'North', '22': 'Bay' },
    resources: [
      { type: 'PACKAGE', record: { id: 9, name: 'Bay cruise', countryId: 2, cityId: 22, nights: 1, coversMeals: true }, costs: [{ kind: 'CABIN', level: 'SUPERIOR_4', label: 'Deluxe cabin', unit: 'PER_PERSON', currency: 'USD' }] },
      { type: 'TRANSPORT', record: { id: 5, name: 'North → Bay', countryId: 2, cityId: 21, toCityId: 22, mode: 'TRAIN', className: 'Soft seat' }, costs: [] }
    ]
  }
} as unknown as CostSheetVO;

describe('to-book list', () => {
  const items = buildBookingItems(days, sheet, 'SUPERIOR_4');
  it('books consecutive nights in one hotel once, and the cruise for its nights', () => {
    expect(items.filter(i => i.type === 'HOTEL')).toEqual([expect.objectContaining({ title: 'Lake Hotel', dayNumber: 1, toDayNumber: 2, detail: expect.stringContaining('"nights":2') })]);
    expect(items.find(i => i.type === 'PACKAGE')).toMatchObject({ title: 'Bay cruise', dayNumber: 3, toDayNumber: 3 });
  });
  it('lists guide and car per day, transfers on transfer-only days, the train and the tickets', () => {
    expect(items.filter(i => i.type === 'GUIDE')).toHaveLength(4);
    expect(items.filter(i => i.type === 'VEHICLE').map(i => i.dayNumber)).toEqual([2, 3, 4]);
    expect(items.find(i => i.type === 'TRANSFER')).toMatchObject({ dayNumber: 1 });
    expect(items.find(i => i.type === 'TRANSPORT')?.title).toContain('North → Bay');
    expect(items.find(i => i.type === 'TICKET')).toMatchObject({ dayNumber: 2, title: 'Temple' });
  });
  it('keeps what staff entered when the list is rebuilt', () => {
    const saved = [{ ...items[0], status: 'CONFIRMED' as const, reference: 'ABC123', note: 'paid' }];
    const merged = mergeBookingItems(buildBookingItems(days, sheet, 'SUPERIOR_4'), saved);
    expect(merged[0]).toMatchObject({ status: 'CONFIRMED', reference: 'ABC123', note: 'paid' });
    expect(bookingProgress(merged)).toMatchObject({ confirmed: 1, toBook: merged.length - 1 });
  });
});
