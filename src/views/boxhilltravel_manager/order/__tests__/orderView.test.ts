import { describe, expect, it } from 'vitest';
import {
  buildCsv,
  extraTypeKey,
  isAbandonedCheckout,
  maskPassport,
  parseExtraDates,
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
