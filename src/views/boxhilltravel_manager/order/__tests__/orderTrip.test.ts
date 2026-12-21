/** Order progress, trip details deadlines, changes after booking, final confirmation, arrivals and messages (made-up data) */
import { describe, expect, it } from 'vitest';
import { arrivalsText, buildArrivalRows } from '@/api/boxhilltravel_manager/order_trip/arrivals';
import { canRelease, confirmationProblems, legsFromDetails, prefillConfirmation } from '@/api/boxhilltravel_manager/order_trip/confirmation';
import { buildMessages } from '@/api/boxhilltravel_manager/order_trip/messages';
import {
  computeProgress,
  diffTripDetails,
  isTransferChange,
  matchesProgressFilter,
  missingDetails,
  missingText,
  openChanges,
  tripDeadlines
} from '@/api/boxhilltravel_manager/order_trip/tripProgress';
import type { FinalConfirmationVO, OrderTripDetailsVO, TravelLegVO } from '@/api/boxhilltravel_manager/order_trip/types';

const flight = (date: string, time: string, number: string, place = 'HAN'): TravelLegVO => ({ mode: 'FLIGHT', date, time, number, place });
const names = [
  { travelerNo: 1, name: 'Ann Example' },
  { travelerNo: 2, name: 'Ben Example' }
];
const complete = (): OrderTripDetailsVO => ({
  orderId: 1,
  travellers: [
    { travelerNo: 1, passportStatus: 'ENTERED', arrival: flight('2027-03-02', '14:00', 'XY 1'), departure: flight('2027-03-09', '10:00', 'XY 2', 'DAD'), diet: 'NONE', health: '' },
    { travelerNo: 2, passportStatus: 'VERIFIED', arrival: flight('2027-03-02', '14:00', 'XY 1'), ownDeparture: true, diet: 'VEGAN', mobility: 'No long climbs' }
  ],
  roomType: 'DOUBLE',
  contactWhileTravelling: { phone: '+00 1' },
  emergencyContact: { name: 'Cat Example', phone: '+00 2' },
  changes: []
});
const order = {
  status: 2,
  departureDate: '2027-03-02',
  returnDate: '2027-03-09',
  totalAmount: 2000,
  paidAmount: 500,
  currency: 'USD',
  orderNo: 'BH0001',
  tourName: 'Demo Trip',
  contactName: 'Ann Example',
  travelers: [
    { travelerNo: 2, firstName: 'Ben', lastName: 'Example' },
    { travelerNo: 1, firstName: 'Ann', lastName: 'Example' }
  ]
};

describe('trip details deadlines and missing items', () => {
  it('passport 30 days; flights, food, health, room and contacts 25 days; release 7 days before departure', () => {
    expect(tripDeadlines('2027-03-02')).toEqual({ passport: '2027-01-31', flights: '2027-02-05', details: '2027-02-05', release: '2027-02-23' });
  });

  it('lists what is missing per kind with names, and late after the deadline', () => {
    const d = complete();
    d.travellers[1] = { travelerNo: 2, passportStatus: 'MISSING' };
    delete d.roomType;
    const items = missingDetails(names, d, '2027-03-02', '2027-02-01');
    expect(items.map(i => i.kind)).toEqual(['PASSPORT', 'ARRIVAL', 'DEPARTURE', 'FOOD', 'HEALTH', 'ROOM']);
    expect(items[0]).toMatchObject({ names: ['Ben Example'], due: '2027-01-31', late: true });
    expect(items[1]).toMatchObject({ due: '2027-02-05', late: false });
    expect(items[5]).toMatchObject({ kind: 'ROOM', due: '2027-02-05', late: false });
    expect(missingText(items[0], '2027-02-01')).toBe('tpMissPASSPORT: Ben Example (tpLate {"due":"2027-01-31","days":1})');
  });

  it('own arrangements count as given; nothing saved yet means everything is missing', () => {
    expect(missingDetails(names, complete(), '2027-03-02', '2027-01-01')).toEqual([]);
    expect(missingDetails(names, null, '2027-03-02', '2027-01-01').map(i => i.kind)).toEqual(['PASSPORT', 'ARRIVAL', 'DEPARTURE', 'FOOD', 'HEALTH', 'ROOM', 'CONTACT', 'EMERGENCY']);
  });
});

describe('progress strip', () => {
  const trip = { details: complete(), booking: { total: 10, toBook: 1, requested: 2, confirmed: 7 }, confirmation: null };

  it('five steps with plain missing words', () => {
    const steps = computeProgress(order, trip, '2027-01-01');
    expect(steps.map(s => [s.key, s.state])).toEqual([
      ['DETAILS', 'done'],
      ['BALANCE', 'todo'],
      ['SUPPLIERS', 'todo'],
      ['CONFIRMATION', 'todo'],
      ['DOCUMENTS', 'todo']
    ]);
    expect(steps[1].missing).toEqual(['tpBalanceDue {"amount":"$1,500.00"}']);
    expect(steps[2].missing).toEqual(['tpToBook {"n":1}', 'tpRequested {"n":2}']);
  });

  it('final confirmation: plain until 9 days before, a warning from 9 days, late after 7 days', () => {
    const conf = (today: string) => computeProgress(order, trip, today).find(s => s.key === 'CONFIRMATION')!;
    expect(conf('2027-02-20')).toMatchObject({ state: 'todo', missing: ['tpNotReleased'] });
    expect(conf('2027-02-21')).toMatchObject({ state: 'todo', missing: ['tpReleaseBy {"due":"2027-02-23","days":2}'] });
    expect(conf('2027-02-23').state).toBe('todo');
    expect(conf('2027-02-24')).toMatchObject({ state: 'late', missing: ['tpReleaseLate {"due":"2027-02-23","days":1}'] });
  });

  it('unpaid or cancelled orders have no progress; filters', () => {
    expect(computeProgress({ ...order, status: 0 }, trip, '2027-01-01').every(s => s.state === 'na')).toBe(true);
    const steps = computeProgress({ ...order, paidAmount: 2000 }, { ...trip, booking: { total: 3, toBook: 0, requested: 0, confirmed: 3 }, confirmation: { releasedAt: '2027-02-20' } as FinalConfirmationVO, documentsSentAt: '2027-02-21' }, '2027-01-01');
    expect(steps.every(s => s.state === 'done')).toBe(true);
    expect(matchesProgressFilter('ALL_DONE', steps, 0)).toBe(true);
    expect(matchesProgressFilter('CHANGED', steps, 1)).toBe(true);
    expect(matchesProgressFilter('BALANCE_DUE', steps, 0)).toBe(false);
  });
});

describe('changes since booked', () => {
  it('records flight, food and room changes, not unchanged fields', () => {
    const before = complete();
    const after = complete();
    after.travellers[0].arrival = flight('2027-03-02', '18:30', 'XY 9');
    after.roomType = 'TWIN';
    const changes = diffTripDetails(before, after, 'CUSTOMER', '2027-01-05 10:00:00');
    expect(changes.map(c => c.field)).toEqual(['traveller.1.arrival', 'roomType']);
    expect(changes[0]).toMatchObject({ oldValue: 'XY 1 · 2027-03-02 14:00 · HAN', newValue: 'XY 9 · 2027-03-02 18:30 · HAN' });
    expect(changes.filter(isTransferChange)).toHaveLength(1);
    expect(openChanges({ ...after, changes: [...changes.slice(0, 1), { ...changes[1], acknowledgedAt: 'x' }] })).toHaveLength(1);
  });
});

describe('final confirmation', () => {
  it('pre-fills hotels from the to-book list, flights from the trip details, one meeting per day', () => {
    const c = prefillConfirmation(1, '2027-03-02', '2027-03-04', complete(), [
      { key: 'HOTEL:1:A', type: 'HOTEL', dayNumber: 1, toDayNumber: 2, cityName: 'Hanoi', title: 'Hotel A', detail: '', status: 'CONFIRMED' }
    ]);
    expect(c.hotels).toEqual([{ fromDay: 1, toDay: 2, checkIn: '2027-03-02', nights: 2, city: 'Hanoi', name: 'Hotel A' }]);
    expect(c.legs.map(l => l.number)).toEqual(['XY 1', 'XY 2']);
    expect(c.meetings.map(m => m.date)).toEqual(['2027-03-02', '2027-03-03', '2027-03-04']);
    expect(legsFromDetails(complete())).toHaveLength(2);
  });

  it('can be released only when every section is complete and checked', () => {
    const c: FinalConfirmationVO = {
      orderId: 1,
      hotels: [{ fromDay: 1, toDay: 2, name: 'Hotel A', nameLocal: 'A', address: '1 Road', addressLocal: '1 路' }],
      guides: [{ name: 'Guide', phone: '1' }],
      drivers: [],
      noDriver: true,
      emergencyNumber: '+00 9',
      legs: [{ date: '2027-03-02', mode: 'FLIGHT', number: 'XY 1', arrive: '14:00' }],
      meetings: [{ dayNumber: 1, time: '09:00', place: 'Lobby' }],
      checked: ['HOTELS', 'PEOPLE', 'EMERGENCY', 'LEGS']
    };
    expect(Object.values(confirmationProblems(c)).flat()).toEqual([]);
    expect(canRelease(c)).toBe(false);
    expect(canRelease({ ...c, checked: [...c.checked, 'MEETINGS'] })).toBe(true);
    expect(confirmationProblems({ ...c, noDriver: false, hotels: [{ ...c.hotels[0], addressLocal: '' }] })).toMatchObject({ HOTELS: ['cfHotelAddressLocal:Hotel A'], PEOPLE: ['cfNoDriver'] });
  });
});

describe('arrivals and departures', () => {
  const details = complete();
  details.travellers.forEach((t, i) => (t.name = names[i].name));
  const base = { orderId: 1, orderNo: 'BH0001', leadName: 'Ann Example', departureDate: '2027-03-02', returnDate: '2027-03-09', firstCity: 'Hanoi', lastCity: 'Hoi An', details, confirmation: null };

  it('one line per flight and order, own arrangements on the last day, in date order', () => {
    const rows = buildArrivalRows([base], '2027-03-01', '2027-03-10');
    expect(rows.map(r => [r.type, r.date, r.number, r.guests, r.own])).toEqual([
      ['ARRIVAL', '2027-03-02', 'XY 1', 2, false],
      ['DEPARTURE', '2027-03-09', 'XY 2', 1, false],
      ['DEPARTURE', '2027-03-09', undefined, 1, true]
    ]);
    expect(buildArrivalRows([base], '2027-03-03', '2027-03-08')).toEqual([]);
  });

  it('copy text groups by day', () => {
    const text = arrivalsText(buildArrivalRows([base], '2027-03-02', '2027-03-02'), '2027-03-02', '2027-03-02');
    expect(text.split('\n')).toEqual([
      'arTextTitle {"from":"2027-03-02","to":"2027-03-02"}',
      '',
      '2027-03-02 (Tue)',
      '- arArrive XY 1 14:00 HAN | Ann Example (arGuests {"n":2}: Ann Example, Ben Example) | BH0001'
    ]);
  });
});

describe('WhatsApp messages', () => {
  it('welcome with deadlines, nudge lists what is missing, arrival waits for the release', () => {
    const d = complete();
    d.travellers[1] = { travelerNo: 2, passportStatus: 'MISSING', diet: 'NONE', ownArrival: true, ownDeparture: true };
    const msgs = buildMessages(order, d, null, '2027-01-02');
    expect(msgs.map(m => m.key)).toEqual(['WELCOME', 'NUDGE', 'ARRIVAL', 'THANKS']);
    expect(msgs[0].text).toContain('Hi Ann, thank you for booking Demo Trip');
    expect(msgs[0].text).toContain('passport details by Sunday 31 January; your arrival and departure flights, food preferences, health notes, room type, a phone number while travelling and an emergency contact by Friday 5 February');
    expect(msgs[0].text).toContain('+1 (617) 942-0066');
    expect(msgs[1].text).toContain('- passport details for Ben Example (by Sunday 31 January)');
    expect(msgs[2].text).toContain('- 24-hour emergency number: +1 (617) 942-0066.');
    expect(msgs[2]).toMatchObject({ sendOn: '2027-02-28', blockedBy: 'waNeedsRelease' });
    expect(msgs[3].sendOn).toBe('2027-03-10');
    expect(buildMessages(order, complete(), null, '2027-01-02')[1].blockedBy).toBe('waNothingMissing');
  });
});
