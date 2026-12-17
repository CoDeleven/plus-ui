import { describe, expect, it } from 'vitest';
import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import {
  backFromTrip,
  bookingsByDeparture,
  buildCsv,
  extraTypeKey,
  fetchAllPages,
  isAbandonedCheckout,
  isBackFromTrip,
  markTraveledState,
  refundReasonKey,
  maskPassport,
  messagingAppLabel,
  messagingContact,
  parseExtraDates,
  preferredContactLabel,
  passportExpiryState,
  whatsappLink
} from '../orderView';

describe('isAbandonedCheckout', () => {
  it('matches cancelled orders with nothing paid', () => {
    expect(isAbandonedCheckout({ status: 4, paidAmount: '0.00' })).toBe(true);
    expect(isAbandonedCheckout({ status: 4, paidAmount: 0 })).toBe(true);
    expect(isAbandonedCheckout({ status: 4, paidAmount: undefined as any })).toBe(true);
  });
  it('keeps paid or non-cancelled orders', () => {
    expect(isAbandonedCheckout({ status: 4, paidAmount: '10.00' })).toBe(false);
    expect(isAbandonedCheckout({ status: 0, paidAmount: '0.00' })).toBe(false);
    expect(isAbandonedCheckout({ status: 5, paidAmount: '0' })).toBe(false);
  });
});

describe('parseExtraDates', () => {
  it('reads dates from metadata JSON', () => {
    expect(parseExtraDates({ metadata: '{"baseDate":"2027-03-10","requestedDate":"2027-03-08"}' })).toEqual({
      baseDate: '2027-03-10',
      requestedDate: '2027-03-08'
    });
  });
  it('tolerates missing or broken metadata', () => {
    expect(parseExtraDates({})).toEqual({});
    expect(parseExtraDates({ metadata: 'not json' })).toEqual({});
    expect(parseExtraDates({ metadata: 'null' })).toEqual({});
  });
  it('maps known extra types', () => {
    expect(extraTypeKey('TRAVEL_ARRIVE_EARLIER')).toBe('arriveEarlier');
    expect(extraTypeKey('TRAVEL_DEPART_LATER')).toBe('departLater');
    expect(extraTypeKey('OTHER')).toBeUndefined();
  });
});

describe('passportExpiryState', () => {
  it('warns when the passport expires less than 6 months after return', () => {
    expect(passportExpiryState('2027-09-09', '2027-03-10')).toBe('expiresSoon');
    expect(passportExpiryState('2027-09-10', '2027-03-10')).toBe('ok');
    expect(passportExpiryState('2030-01-01', '2027-03-10')).toBe('ok');
  });
  it('falls back to departure date and reports missing data', () => {
    expect(passportExpiryState('2027-05-01', undefined, '2027-03-01')).toBe('expiresSoon');
    expect(passportExpiryState(undefined, '2027-03-10')).toBe('missing');
    expect(passportExpiryState('2027-05-01')).toBe('unknown');
  });
});

describe('maskPassport', () => {
  it('shows only the first and last two characters', () => {
    expect(maskPassport('E12345678')).toBe('E1•••••78');
    expect(maskPassport('AB1')).toBe('•••');
    expect(maskPassport(undefined)).toBe('');
  });
});

describe('whatsappLink', () => {
  it('builds wa.me links for international numbers', () => {
    expect(whatsappLink('+61 412 345 678')).toBe('https://wa.me/61412345678');
    expect(whatsappLink('0061-412-345-678')).toBe('https://wa.me/61412345678');
    expect(whatsappLink('8613800138000')).toBe('https://wa.me/8613800138000');
  });
  it('skips local or invalid numbers', () => {
    expect(whatsappLink('0412 345 678')).toBe('');
    expect(whatsappLink('+12')).toBe('');
    expect(whatsappLink('')).toBe('');
  });
});

describe('buildCsv', () => {
  it('escapes cells and guards against formulas', () => {
    const csv = buildCsv(['a', 'b'], [['x,y', 'say "hi"'], ['=SUM(A1)', '+61 412'], [null, 5]]);
    expect(csv).toBe('﻿a,b\r\n"x,y","say ""hi"""\r\n\'=SUM(A1),+61 412\r\n,5');
  });
});

describe('booking review helpers', () => {
  const today = new Date(2026, 11, 10);
  const order = (over: Partial<OrderVO>) => ({ id: 1, status: 1, returnDate: '2026-12-01', ...over }) as OrderVO;

  it('backFromTrip keeps paid / confirmed orders whose return date has passed, oldest first', () => {
    const rows = [
      order({ id: 1, returnDate: '2026-12-05' }),
      order({ id: 2, status: 2, returnDate: '2026-11-20' }),
      order({ id: 3, returnDate: '2026-12-10' }),
      order({ id: 4, status: 3, returnDate: '2026-11-01' }),
      order({ id: 5, returnDate: undefined })
    ];
    expect(backFromTrip(rows, today).map(row => row.id)).toEqual([2, 1]);
    expect(isBackFromTrip(rows[2], today)).toBe(false);
  });

  it('markTraveledState hides the action before the return date', () => {
    expect(markTraveledState(order({ returnDate: '2026-12-11' }), today)).toBe('hidden');
    expect(markTraveledState(order({ returnDate: '2026-12-10' }), today)).toBe('ok');
    expect(markTraveledState(order({ returnDate: '2026-11-30 00:00:00' }), today)).toBe('ok');
    expect(markTraveledState(order({ returnDate: undefined }), today)).toBe('noDate');
    expect(markTraveledState(order({ status: 3 }), today)).toBe('hidden');
    expect(markTraveledState(order({ status: 0 }), today)).toBe('hidden');
  });

  it('refundReasonKey translates system codes only', () => {
    expect(refundReasonKey('LATE_PAYMENT_AFTER_EXPIRATION')).toBe('refundReasonLatePayment');
    expect(refundReasonKey('CUSTOMER_REQUEST')).toBe('refundReasonCustomerRequest');
    expect(refundReasonKey('Customer changed plans')).toBeUndefined();
  });

  it('fetchAllPages reads every page and stops at the limit', async () => {
    const all = Array.from({ length: 250 }, (_, i) => i);
    const calls: number[] = [];
    const load = async (pageNum: number, pageSize: number) => {
      calls.push(pageNum);
      return { rows: all.slice((pageNum - 1) * pageSize, pageNum * pageSize), total: all.length };
    };
    expect(await fetchAllPages(load)).toEqual({ rows: all, total: 250, complete: true });
    expect(calls).toEqual([1, 2, 3]);
    const limited = await fetchAllPages(load, { maxRows: 150 });
    expect(limited.complete).toBe(false);
    expect(limited.rows.length).toBe(200);
    expect((await fetchAllPages(async () => ({ rows: [], total: 0 }))).rows).toEqual([]);
  });

  it('bookingsByDeparture counts active orders and travellers per departure', () => {
    const rows = [
      { departureId: 7, status: 1, travelerCount: 2 },
      { departureId: 7, status: 0, travelerCount: 1 },
      { departureId: 7, status: 4, travelerCount: 3 },
      { departureId: 7, status: 5, travelerCount: 3 },
      { departureId: 8, status: 3, travelerCount: 4 }
    ] as OrderVO[];
    const map = bookingsByDeparture(rows);
    expect(map.get('7')).toEqual({ orders: 2, travellers: 3, pending: 1 });
    expect(map.get('8')).toEqual({ orders: 1, travellers: 4, pending: 0 });
  });
});

describe('contact preference (holidays#78)', () => {
  const bt = (key: string) => `[${key}]`;

  it('labels the messaging app, using the typed name for OTHER', () => {
    expect(messagingAppLabel({ contactMessagingApp: 'WHATSAPP' }, bt)).toBe('[appWhatsApp]');
    expect(messagingAppLabel({ contactMessagingApp: 'wechat' }, bt)).toBe('[appWeChat]');
    expect(messagingAppLabel({ contactMessagingApp: 'OTHER', contactMessagingAppName: ' Zalo ' }, bt)).toBe('Zalo');
    expect(messagingAppLabel({ contactMessagingApp: 'OTHER' }, bt)).toBe('[appOther]');
    expect(messagingAppLabel({}, bt)).toBe('');
  });

  it('returns the messaging contact only when an ID is stored', () => {
    expect(messagingContact({ contactMessagingApp: 'WHATSAPP' }, bt)).toBeUndefined();
    expect(messagingContact({ contactMessagingId: '+61 400 000 000' }, bt)).toBeUndefined();
    expect(messagingContact({ contactMessagingApp: 'WHATSAPP', contactMessagingId: '+61 400 000 000' }, bt)).toEqual({
      label: '[appWhatsApp]',
      id: '+61 400 000 000',
      link: 'https://wa.me/61400000000'
    });
    expect(messagingContact({ contactMessagingApp: 'WECHAT', contactMessagingId: 'wx_amy' }, bt)).toEqual({
      label: '[appWeChat]',
      id: 'wx_amy',
      link: ''
    });
  });

  it('labels the preferred contact method', () => {
    expect(preferredContactLabel({ contactPreferredMethod: 'EMAIL' }, bt)).toBe('[contactMethodEmail]');
    expect(preferredContactLabel({ contactPreferredMethod: 'PHONE' }, bt)).toBe('[contactMethodPhone]');
    expect(preferredContactLabel({ contactPreferredMethod: 'WHATSAPP' }, bt)).toBe('[appWhatsApp]');
    expect(
      preferredContactLabel({ contactPreferredMethod: 'OTHER_APP', contactMessagingApp: 'TELEGRAM' }, bt)
    ).toBe('[appTelegram]');
    expect(preferredContactLabel({ contactPreferredMethod: 'OTHER_APP' }, bt)).toBe('[appOther]');
    expect(preferredContactLabel({}, bt)).toBe('');
  });
});
