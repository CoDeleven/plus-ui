/**
 * Dev-server mock of the order trip API (made-up people, flights and hotels; no real data).
 * Demo orders 9101-9104 have trip details in several states; any other order starts empty.
 */
import { bookingProgress } from '../order_ops/bookingItems';
import type { BookingItemVO } from '../order_ops/types';
import type { SupplierDocStateVO } from '../supplier_docs/types';
import { type ArrivalOrder, buildArrivalRows } from './arrivals';
import { EMERGENCY_NUMBER, canRelease } from './confirmation';
import { diffTripDetails } from './tripProgress';
import type { BookingCountsVO, FinalConfirmationVO, OrderTripDetailsVO, OrderTripVO } from './types';

type Handler = (match: RegExpMatchArray, params: Record<string, any>, body: any) => unknown;

export interface TripMockContext {
  bookingItems: Record<string, BookingItemVO[]>;
  docStates: Record<string, SupplierDocStateVO[]>;
  fail: (message: string) => never;
  now: () => string;
}

/** Made-up demo orders (the same ids are used by the screenshot script's order list) */
export const MOCK_TRIP_ORDERS: Array<Omit<ArrivalOrder, 'details' | 'confirmation'> & { booking: BookingCountsVO }> = [
  { orderId: 9101, orderNo: 'BH2612010001', leadName: 'Emma Walsh', departureDate: '2027-01-08', returnDate: '2027-01-13', firstCity: 'Hanoi', lastCity: 'Hoi An', booking: { total: 14, toBook: 2, requested: 3, confirmed: 9 } },
  { orderId: 9102, orderNo: 'BH2612030002', leadName: 'Sofia Martin', departureDate: '2027-01-10', returnDate: '2027-01-19', firstCity: 'Beijing', lastCity: 'Shanghai', booking: { total: 11, toBook: 0, requested: 0, confirmed: 11 } },
  { orderId: 9103, orderNo: 'BH2612070003', leadName: 'Noah Becker', departureDate: '2027-02-02', returnDate: '2027-02-09', firstCity: 'Ho Chi Minh City', lastCity: 'Hanoi', booking: { total: 0, toBook: 0, requested: 0, confirmed: 0 } },
  { orderId: 9104, orderNo: 'BH2611200004', leadName: 'Olivia Chen', departureDate: '2026-12-28', returnDate: '2027-01-06', firstCity: 'Beijing', lastCity: 'Guilin', booking: { total: 12, toBook: 0, requested: 0, confirmed: 12 } }
];

const leg = (date: string, time: string, number: string, place: string, otherEnd: string, terminal?: string) => ({ mode: 'FLIGHT' as const, date, time, number, place, otherEnd, terminal });

const seedDetails = (): Record<string, OrderTripDetailsVO> => ({
  '9101': {
    orderId: 9101,
    travellers: [
      { travelerNo: 1, name: 'Emma Walsh', passportStatus: 'ENTERED', arrival: leg('2027-01-08', '14:35', 'XY 801', 'HAN', 'Singapore', 'T2'), departure: leg('2027-01-13', '16:20', 'XY 806', 'DAD', 'Singapore'), diet: 'NONE' },
      { travelerNo: 2, name: 'Liam Walsh', passportStatus: 'MISSING', arrival: leg('2027-01-08', '14:35', 'XY 801', 'HAN', 'Singapore', 'T2'), diet: 'VEGETARIAN', allergies: 'Peanuts' }
    ],
    roomType: 'DOUBLE',
    contactWhileTravelling: { phone: '+44 7700 900001', app: 'WHATSAPP' },
    emergencyContact: { name: 'Grace Walsh', relation: 'Sister', phone: '+44 7700 900002' },
    updatedBy: 'CUSTOMER',
    updateTime: '2026-12-19 21:04:00',
    changes: [
      { id: 1, field: 'traveller.1.arrival', label: 'Arrival: Emma Walsh', oldValue: 'XY 803 · 2027-01-08 09:10 · HAN T2', newValue: 'XY 801 · 2027-01-08 14:35 · HAN T2', changedAt: '2026-12-19 21:04:00', changedBy: 'CUSTOMER' },
      { id: 2, field: 'traveller.2.arrival', label: 'Arrival: Liam Walsh', oldValue: 'XY 803 · 2027-01-08 09:10 · HAN T2', newValue: 'XY 801 · 2027-01-08 14:35 · HAN T2', changedAt: '2026-12-19 21:04:00', changedBy: 'CUSTOMER' }
    ]
  },
  '9102': {
    orderId: 9102,
    travellers: [
      { travelerNo: 1, name: 'Sofia Martin', passportStatus: 'VERIFIED', arrival: leg('2027-01-10', '06:05', 'ZQ 120', 'PEK', 'Madrid', 'T3'), departure: leg('2027-01-19', '23:50', 'ZQ 121', 'PVG', 'Madrid', 'T1'), diet: 'NONE' },
      { travelerNo: 2, name: 'Lucas Martin', passportStatus: 'VERIFIED', arrival: leg('2027-01-10', '06:05', 'ZQ 120', 'PEK', 'Madrid', 'T3'), departure: leg('2027-01-19', '23:50', 'ZQ 121', 'PVG', 'Madrid', 'T1'), diet: 'NONE' },
      { travelerNo: 3, name: 'Mia Martin', passportStatus: 'VERIFIED', arrival: leg('2027-01-10', '17:40', 'WK 77', 'PEK', 'Paris', 'T2'), departure: leg('2027-01-19', '23:50', 'ZQ 121', 'PVG', 'Madrid', 'T1'), diet: 'OTHER', allergies: 'Gluten free', mobility: 'Knee problem: no long climbs' }
    ],
    roomType: 'TWIN',
    roomNote: 'Mia in a single room',
    contactWhileTravelling: { phone: '+34 600 000 003', app: 'WHATSAPP' },
    emergencyContact: { name: 'Carmen Martin', relation: 'Mother', phone: '+34 600 000 004' },
    updatedBy: 'STAFF',
    updatedByName: 'Admin',
    updateTime: '2026-12-15 10:12:00',
    changes: []
  },
  '9104': {
    orderId: 9104,
    travellers: [1, 2, 3, 4].map(n => ({
      travelerNo: n,
      name: ['Olivia Chen', 'Ethan Chen', 'Ava Chen', 'Leo Chen'][n - 1],
      passportStatus: 'VERIFIED' as const,
      arrival: leg('2026-12-28', '13:15', 'ZQ 302', 'PEK', 'Sydney', 'T3'),
      departure: leg('2027-01-06', '10:45', 'ZQ 377', 'KWL', 'Hong Kong'),
      diet: 'NONE'
    })),
    roomType: 'FAMILY',
    contactWhileTravelling: { phone: '+61 400 000 005', app: 'WHATSAPP' },
    emergencyContact: { name: 'Jack Chen', relation: 'Brother', phone: '+61 400 000 006' },
    changes: []
  }
});

const person = (name: string, phone: string) => ({ name, phone });
const seedConfirmations = (): Record<string, FinalConfirmationVO> => ({
  '9102': {
    orderId: 9102,
    hotels: [
      { fromDay: 1, toDay: 4, checkIn: '2027-01-10', nights: 4, city: 'Beijing', name: 'Lantern Court Hotel', nameLocal: '灯笼庭院酒店', address: '18 Example Hutong, Dongcheng, Beijing', addressLocal: '北京市东城区示例胡同18号', phone: '+86 10 0000 0001' },
      { fromDay: 5, toDay: 9, checkIn: '2027-01-14', nights: 5, city: 'Shanghai', name: 'Riverside Garden Hotel', nameLocal: '江畔花园酒店', address: '88 Sample Road, Huangpu, Shanghai', addressLocal: '上海市黄浦区样例路88号', phone: '+86 21 0000 0002' }
    ],
    guides: [person('Wang Fang', '+86 139 0000 0001')],
    drivers: [person('Li Qiang', '+86 139 0000 0002')],
    emergencyNumber: EMERGENCY_NUMBER,
    legs: [
      { date: '2027-01-10', mode: 'FLIGHT', number: 'ZQ 120', from: 'Madrid', to: 'PEK T3', arrive: '06:05' },
      { date: '2027-01-14', mode: 'TRAIN', number: 'G 1', from: 'Beijing South', to: 'Shanghai Hongqiao', depart: '07:00', arrive: '11:30' },
      { date: '2027-01-19', mode: 'FLIGHT', number: 'ZQ 121', from: 'PVG T1', to: 'Madrid', depart: '23:50' }
    ],
    meetings: Array.from({ length: 10 }, (_v, i) => ({ dayNumber: i + 1, date: `2027-01-${String(10 + i).padStart(2, '0')}`, time: i === 0 ? '08:00' : '09:00', place: i < 4 ? 'Hotel lobby' : 'Hotel lobby (Shanghai)' })),
    checked: ['HOTELS', 'PEOPLE', 'EMERGENCY', 'LEGS'],
    updateTime: '2026-12-18 16:20:00',
    updateByName: 'Admin'
  },
  '9104': {
    orderId: 9104,
    hotels: [{ fromDay: 1, toDay: 9, checkIn: '2026-12-28', nights: 9, city: 'Beijing', name: 'Lantern Court Hotel', nameLocal: '灯笼庭院酒店', address: '18 Example Hutong, Dongcheng, Beijing', addressLocal: '北京市东城区示例胡同18号' }],
    guides: [person('Zhao Min', '+86 139 0000 0003')],
    drivers: [person('Sun Hao', '+86 139 0000 0004')],
    emergencyNumber: EMERGENCY_NUMBER,
    legs: [{ date: '2026-12-28', mode: 'FLIGHT', number: 'ZQ 302', from: 'Sydney', to: 'PEK T3', arrive: '13:15' }],
    meetings: Array.from({ length: 10 }, (_v, i) => ({ dayNumber: i + 1, time: '09:00', place: 'Hotel lobby' })),
    checked: ['HOTELS', 'PEOPLE', 'EMERGENCY', 'LEGS', 'MEETINGS'],
    releasedAt: '2026-12-16 09:30:00',
    releasedByName: 'Admin',
    releaseVersion: 1
  }
});

export const createTripMock = (ctx: TripMockContext): Array<[string, RegExp, Handler]> => {
  const details = seedDetails();
  const confirmations = seedConfirmations();
  const documents: Record<string, { at: string; by: string }> = { '9104': { at: '2026-12-16 09:35:00', by: 'Admin' } };
  let seq = 100;

  const counts = (id: string): BookingCountsVO => {
    const saved = ctx.bookingItems[id];
    if (saved?.length) return bookingProgress(saved);
    return MOCK_TRIP_ORDERS.find(o => String(o.orderId) === id)?.booking || { total: 0, toBook: 0, requested: 0, confirmed: 0 };
  };
  const trip = (id: string): OrderTripVO => ({
    orderId: id,
    details: details[id] ?? null,
    booking: counts(id),
    confirmation: confirmations[id] ?? null,
    documentsSentAt: documents[id]?.at,
    documentsSentByName: documents[id]?.by,
    docsToResend: (ctx.docStates[id] || []).filter(s => s.needsResend).length
  });

  const saveDetails = (id: string, body: OrderTripDetailsVO) => {
    if (!Array.isArray(body?.travellers)) ctx.fail('Travellers are required');
    const before = details[id];
    const booking = counts(id);
    const at = ctx.now();
    // Changes count once a supplier was requested or confirmed
    const changes = booking.requested + booking.confirmed > 0 ? diffTripDetails(before, body, 'STAFF', at, 'Admin').map(c => ({ ...c, id: ++seq })) : [];
    details[id] = { ...body, orderId: id, editUntil: before?.editUntil, updatedBy: 'STAFF', updatedByName: 'Admin', updateTime: at, changes: [...(before?.changes || []), ...changes] };
    // Documents sent with the old flights / rooms / travellers must be sent again
    const affects = (key: string) =>
      changes.some(c =>
        /\.(arrival|departure)$/.test(c.field) ? /^(HOTEL|VEHICLE|GUIDE|ARRIVALS)/.test(key) : c.field === 'roomType' ? key.startsWith('HOTEL') : /\.(diet|mobility)$/.test(c.field) ? /^(HOTEL|GUIDE|RESTAURANT)/.test(key) : false
      );
    ctx.docStates[id] = (ctx.docStates[id] || []).map(s => (s.status !== 'NOT_SENT' && affects(s.key) ? { ...s, needsResend: true } : s));
    return details[id];
  };

  const release = (id: string) => {
    const conf = confirmations[id] ?? ctx.fail('Save the confirmation first');
    if (!canRelease(conf)) ctx.fail('Every section must be complete and checked');
    confirmations[id] = { ...conf, releasedAt: ctx.now(), releasedByName: 'Admin', releaseVersion: (conf.releaseVersion || 0) + 1 };
    return confirmations[id];
  };

  const arrivals = (p: Record<string, any>) => {
    const from = String(p.from || '');
    const to = String(p.to || '');
    if (!from || !to) ctx.fail('Choose a date range');
    const rows = buildArrivalRows(
      MOCK_TRIP_ORDERS.map(o => ({ ...o, details: details[String(o.orderId)] ?? null, confirmation: confirmations[String(o.orderId)] ?? null })),
      from,
      to
    );
    return p.type ? rows.filter(r => r.type === p.type) : rows;
  };

  return [
    ['get', /^\/boxhilltravel_manager\/order\/trip-summaries$/, (_m, p) => String(p.orderIds || '').split(',').filter(Boolean).map(trip)],
    ['get', /^\/boxhilltravel_manager\/order\/arrivals$/, (_m, p) => arrivals(p)],
    ['get', /^\/boxhilltravel_manager\/order\/(\d+)\/trip$/, m => trip(m[1])],
    ['put', /^\/boxhilltravel_manager\/order\/(\d+)\/trip-details$/, (m, _p, b) => saveDetails(m[1], b)],
    [
      'put',
      /^\/boxhilltravel_manager\/order\/(\d+)\/trip-details\/edit-until$/,
      (m, _p, b) => {
        if (b?.editUntil && !/^\d{4}-\d{2}-\d{2}$/.test(b.editUntil)) ctx.fail('Date as YYYY-MM-DD');
        details[m[1]] = { ...(details[m[1]] || { orderId: m[1], travellers: [], changes: [] }), editUntil: b?.editUntil || undefined };
      }
    ],
    [
      'put',
      /^\/boxhilltravel_manager\/order\/(\d+)\/trip-changes\/acknowledge$/,
      m => {
        const d = details[m[1]];
        if (d) d.changes = d.changes.map(c => (c.acknowledgedAt ? c : { ...c, acknowledgedAt: ctx.now(), acknowledgedByName: 'Admin' }));
      }
    ],
    [
      'put',
      /^\/boxhilltravel_manager\/order\/(\d+)\/final-confirmation$/,
      (m, _p, b: FinalConfirmationVO) => {
        const old = confirmations[m[1]];
        // Saving after a release keeps the release; the customer sees the new text after "release again"
        confirmations[m[1]] = { ...b, orderId: m[1], releasedAt: old?.releasedAt, releasedByName: old?.releasedByName, releaseVersion: old?.releaseVersion, updateTime: ctx.now(), updateByName: 'Admin' };
        return confirmations[m[1]];
      }
    ],
    ['post', /^\/boxhilltravel_manager\/order\/(\d+)\/final-confirmation\/release$/, m => release(m[1])],
    [
      'put',
      /^\/boxhilltravel_manager\/order\/(\d+)\/documents-sent$/,
      (m, _p, b) => {
        if (b?.sent) documents[m[1]] = { at: ctx.now(), by: 'Admin' };
        else delete documents[m[1]];
      }
    ]
  ];
};
