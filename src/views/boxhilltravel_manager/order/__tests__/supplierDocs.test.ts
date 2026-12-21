/** Supplier booking documents and the guide expense report (made-up data and fake numbers) */
import { describe, expect, it } from 'vitest';
import type { BookingItemVO, OrderCostSnapshotVO } from '@/api/boxhilltravel_manager/order_ops/types';
import type { OrderTripDetailsVO } from '@/api/boxhilltravel_manager/order_trip/types';
import { type DocContext, docToHtml, docToText, needsResend, planDocs, renderDoc } from '@/api/boxhilltravel_manager/supplier_docs/build';
import { docDictionaries } from '@/api/boxhilltravel_manager/supplier_docs/docText';
import { expenseLines, expenseSummary } from '@/api/boxhilltravel_manager/supplier_docs/expenses';

const SELLING = 98765;
const snapshot = {
  orderId: 1,
  proposalId: 1,
  proposalNo: 'TM1',
  versionId: 1,
  versionNo: 1,
  acceptedLevel: 'SUPERIOR_4',
  sellingTotal: SELLING,
  travellers: 2,
  takenAt: '2026-12-01',
  days: [
    { dayNumber: 1, dayDate: '2027-04-01', toDestinationId: 11, meals: '[]' },
    { dayNumber: 2, dayDate: '2027-04-02', toDestinationId: 11, meals: '["2"]', activities: [{ title: 'Demo Palace', resourceType: 'SIGHT', resourceId: 21 }, { title: 'Demo Duck', resourceType: 'RESTAURANT', resourceId: 31 }] },
    { dayNumber: 3, dayDate: '2027-04-03', toDestinationId: 11, meals: '[]' }
  ],
  sheet: {
    versionId: 1,
    inputs: { travellers: 2, rooms: 1, withGuide: true, withVehicle: true },
    lines: [
      { key: 'h', category: 'HOTEL', label: 'Demo Hotel', basis: '', quantity: 2, unitRate: 10, level: 'SUPERIOR_4', source: { type: 'HOTEL', id: 41 } },
      { key: 'g', category: 'GUIDE', label: 'Guide', basis: '', quantity: 3, unitRate: 5 },
      { key: 't', category: 'TICKET', label: 'Demo Palace', basis: '', quantity: 3, unitRate: 2 },
      { key: 'x', category: 'HOTEL', label: 'Other level hotel', basis: '', quantity: 2, unitRate: 99, level: 'DELUXE_5' }
    ],
    snapshot: {
      takenAt: '2026-12-01',
      rateCards: { '1': { countryId: 1, currency: 'CNY', exchangeRates: { CNY: 7 }, rules: {}, cityGroups: [], vehicleClasses: [], rates: {}, holidays: [], status: 1 } },
      cityCountry: { '11': 1 },
      placeNames: { '11': 'Demo City', '1': 'China' },
      resources: [
        { type: 'HOTEL', record: { id: 41, name: 'Demo Hotel', breakfastIncluded: true, contactName: 'Ms Demo', contactPhone: '+00 1', docLanguage: 'en' }, costs: [] },
        { type: 'VEHICLE', record: { id: 51, name: 'Demo van', supplierName: 'Demo Fleet', countryId: 1, contactWechat: 'demo_fleet' }, costs: [] },
        { type: 'RESTAURANT', record: { id: 31, name: 'Demo Duck', cuisine: 'Roast duck', mealTypes: 'LUNCH' }, costs: [] }
      ]
    }
  }
} as unknown as OrderCostSnapshotVO;

const item = (key: string, type: BookingItemVO['type'], dayNumber: number, title: string, extra: Partial<BookingItemVO> = {}): BookingItemVO => ({ key, type, dayNumber, title, detail: '', status: 'TO_BOOK', ...extra });
const bookingItems = [
  item('HOTEL:1:Demo Hotel', 'HOTEL', 1, 'Demo Hotel', { toDayNumber: 2 }),
  item('TRANSFER:1', 'TRANSFER', 1, 'Transfer', { detail: '1 × 7 seats' }),
  item('VEHICLE:2', 'VEHICLE', 2, 'Vehicle', { detail: '1 × 7 seats' }),
  item('TRANSFER:3', 'TRANSFER', 3, 'Transfer', { detail: '1 × 7 seats' }),
  item('GUIDE:2', 'GUIDE', 2, 'Guide'),
  item('TICKET:2:21', 'TICKET', 2, 'Demo Palace'),
  item('RESTAURANT:2:31', 'RESTAURANT', 2, 'Demo Duck')
];
const details: OrderTripDetailsVO = {
  orderId: 1,
  travellers: [
    { travelerNo: 1, passportStatus: 'ENTERED', arrival: { mode: 'FLIGHT', number: 'XY 1', date: '2027-04-01', time: '15:30', place: 'PEK' }, departure: { mode: 'FLIGHT', number: 'XY 2', date: '2027-04-03', time: '12:00', place: 'PEK' }, diet: 'VEGETARIAN', allergies: 'Peanuts' },
    { travelerNo: 2, passportStatus: 'ENTERED', ownArrival: true, ownDeparture: true, diet: 'NONE' }
  ],
  roomType: 'DOUBLE',
  changes: []
};
const ctx = (over: Partial<DocContext> = {}): DocContext => ({
  order: { id: 1, orderNo: 'BH1', leadName: 'Ann Example', departureDate: '2027-04-01', returnDate: '2027-04-03', travellers: [{ travelerNo: 1, name: 'Ann Example', passportNumber: 'X0000001' }, { travelerNo: 2, name: 'Ben Example' }] },
  snapshot,
  bookingItems,
  details,
  confirmation: null,
  canSeeCost: true,
  ...over
});

describe('supplier documents', () => {
  it('plans one document per hotel stay and restaurant, one vehicle order and guide sheet per country, plus tickets, arrivals and the sign', () => {
    const docs = planDocs(ctx());
    expect(docs.map(d => d.key)).toEqual(['HOTEL:HOTEL:1:Demo Hotel', 'VEHICLE:1', 'GUIDE:1', 'RESTAURANT:RESTAURANT:2:31', 'TICKETS', 'ARRIVALS', 'WELCOME_SIGN']);
    expect(docs[0]).toMatchObject({ defaultLanguage: 'en', contact: { name: 'Ms Demo' }, bookingKeys: ['HOTEL:1:Demo Hotel'], hasPrice: true });
    // China supplier without its own language: Chinese
    expect(docs[1]).toMatchObject({ defaultLanguage: 'zh', supplierLabel: 'Demo Fleet', bookingKeys: ['TRANSFER:1', 'VEHICLE:2', 'TRANSFER:3'] });
    expect(planDocs(ctx({ snapshot: null }))).toEqual([]);
  });

  it('hotel request: dates, rooms, guests, breakfast, arrival and requests; price only when switched on, never the selling price', () => {
    const doc = planDocs(ctx())[0];
    const text = docToText(renderDoc(doc, ctx(), 'en'));
    expect(text).toContain('Check-in: 2027-04-01');
    expect(text).toContain('Check-out: 2027-04-03');
    expect(text).toContain('Rooms: 1 × double room (one bed)');
    expect(text).toContain('Guests: 2 adults: Ann Example, Ben Example');
    expect(text).toContain('Expected arrival: around 15:30 (flight XY 1 lands at PEK)');
    expect(text).toContain('Special requests: Ann Example: Peanuts');
    expect(text).not.toContain('Agreed price');
    // USD 20 at 7 CNY per USD; the other level's hotel line is not counted
    expect(docToText(renderDoc(doc, ctx(), 'en', true))).toContain('Agreed price: CNY 140');
    for (const d of planDocs(ctx())) {
      for (const lang of ['zh', 'en', 'vi'] as const) {
        const html = docToHtml(renderDoc(d, ctx(), lang, true), lang);
        expect(html).not.toContain('98,765');
        expect(html).not.toContain(String(SELLING));
      }
    }
  });

  it('vehicle order picks up at the airport on day 1 and 3 hours before the flight on the last day, in Chinese', () => {
    const doc = planDocs(ctx()).find(d => d.type === 'VEHICLE')!;
    const lines = docToText(renderDoc(doc, ctx(), 'zh')).split('\n');
    expect(lines).toContain('- 天 1 · 2027-04-01 | 15:30（15:30 落地） | PEK 机场 | 1 × 7 seats | XY 1 | 3');
    expect(lines.find(l => l.startsWith('- 天 3'))).toContain('09:00（航班 XY 2 12:00 起飞）');
  });

  it('guide sheet, restaurant and tickets carry what those suppliers need', () => {
    const docs = planDocs(ctx());
    const guide = docToText(renderDoc(docs[2], ctx(), 'en'));
    expect(guide).toContain('- Ann Example | XY 1 2027-04-01 15:30 PEK | XY 2 2027-04-03 12:00 PEK');
    expect(guide).toContain('- Ann Example: vegetarian, Peanuts');
    expect(guide).toContain('Demo Palace × 2');
    const restaurant = docToText(renderDoc(docs[3], ctx(), 'vi'));
    expect(restaurant).toContain('Số khách: 3');
    expect(restaurant).toContain('Ann Example: ăn chay, Peanuts');
    const tickets = docToText(renderDoc(docs[4], ctx(), 'en'));
    expect(tickets).toContain('- Ann Example | X0000001');
  });

  it('needs resending when the flights it was sent with change', () => {
    const doc = planDocs(ctx()).find(d => d.type === 'VEHICLE')!;
    const sent = { status: 'SENT', sentFingerprint: doc.fingerprint };
    expect(needsResend(doc, sent)).toBe(false);
    const changed = structuredClone(details);
    changed.travellers[0].arrival!.time = '18:00';
    const after = planDocs(ctx({ details: changed })).find(d => d.type === 'VEHICLE')!;
    expect(needsResend(after, sent)).toBe(true);
    // A diet change does not concern the driver
    const diet = structuredClone(details);
    diet.travellers[1].diet = 'VEGAN';
    expect(needsResend(planDocs(ctx({ details: diet })).find(d => d.type === 'VEHICLE')!, sent)).toBe(false);
  });

  it('has the same words in Chinese, English and Vietnamese', () => {
    const keys = Object.keys(docDictionaries.en).toSorted();
    expect(Object.keys(docDictionaries.zh).toSorted()).toEqual(keys);
    expect(Object.keys(docDictionaries.vi).toSorted()).toEqual(keys);
  });
});

describe('guide expense report', () => {
  it('compares actual spend with the accepted lines and gives the actual margin', () => {
    const lines = expenseLines(snapshot, { orderId: 1, lines: [{ key: 't', label: '', category: 'TICKET', planned: 0, actual: 9 }], extras: [] });
    expect(lines.map(l => [l.key, l.planned, l.actual])).toEqual([
      ['h', 20, undefined],
      ['g', 15, undefined],
      ['t', 6, 9]
    ]);
    expect(expenseSummary(lines, [{ label: 'Taxi', actual: 4 }], 100)).toMatchObject({ planned: 41, actual: 48, difference: 7, plannedMargin: 59, actualMargin: 52, actualMarginPct: 52, entered: 1 });
  });
});
