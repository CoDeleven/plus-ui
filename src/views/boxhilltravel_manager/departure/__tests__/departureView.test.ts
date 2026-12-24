import { describe, expect, it } from 'vitest';
import { bookingToday, departureErrors, departureState, discountOf, isPastDeparture, payPercent, salePriceAboveBase, sortByDepartureDate, sumDepartureBookings, tripDays } from '../departureView';

describe('tripDays', () => {
  it('counts departure and return day (as the tour editor does)', () => {
    expect(tripDays('2027-03-12', '2027-03-23')).toBe(12);
    expect(tripDays('2027-03-12', '2027-03-12')).toBe(1);
  });
  it('crosses month ends and daylight saving changes', () => {
    expect(tripDays('2027-03-30', '2027-04-08')).toBe(10);
    expect(tripDays('2027-10-01', '2027-10-10')).toBe(10);
  });
  it('is undefined for a missing date or a return before the departure', () => {
    expect(tripDays(undefined, '2027-03-23')).toBeUndefined();
    expect(tripDays('2027-03-23', '2027-03-12')).toBeUndefined();
  });
});

describe('discountOf', () => {
  it('85% of the base price is 15% off / 85折', () => {
    expect(discountOf(1000, 850)).toEqual({ kind: 'off', off: 15, zhe: '85' });
  });
  it('uses a one-digit 折 for whole tens', () => {
    expect(discountOf(1000, 900)).toEqual({ kind: 'off', off: 10, zhe: '9' });
  });
  it('no discount, above base, and unknown', () => {
    expect(discountOf(1000, 1000)).toEqual({ kind: 'none' });
    expect(discountOf(1000, 1100)).toEqual({ kind: 'above', above: 10 });
    expect(discountOf(0, 100)).toBeUndefined();
    expect(discountOf(undefined, 100)).toBeUndefined();
    expect(payPercent('2000', '1499')).toBe(75);
  });
});

describe('departureErrors', () => {
  it('accepts a valid departure', () => {
    expect(
      departureErrors({ departureDate: '2027-03-12', returnDate: '2027-03-23', maxCapacity: 20, minCapacity: 2, basePrice: 1000, salePrice: 900 })
    ).toEqual({});
  });
  it('flags each broken rule', () => {
    expect(departureErrors({ departureDate: '2027-03-12', returnDate: '2027-03-11' }).returnDate).toBe('returnBeforeDeparture');
    expect(departureErrors({ maxCapacity: 0 }).maxCapacity).toBe('capacityAtLeastOne');
    expect(departureErrors({ maxCapacity: 10, minCapacity: 11 }).minCapacity).toBe('minCapacityAboveMax');
    expect(departureErrors({ minCapacity: -1 }).minCapacity).toBe('minCapacityNotNegative');
    expect(departureErrors({ basePrice: -1, salePrice: -5 })).toEqual({ basePrice: 'priceNotNegative', salePrice: 'priceNotNegative' });
  });
  it('treats a sale price above the base price as a warning, not an error', () => {
    const draft = { basePrice: 1000, salePrice: 1200 };
    expect(departureErrors(draft)).toEqual({});
    expect(salePriceAboveBase(draft)).toBe(true);
    expect(salePriceAboveBase({ basePrice: 1000, salePrice: 1000 })).toBe(false);
  });
});

describe('departure list', () => {
  const today = new Date(2026, 11, 10);
  it('sorts by departure date, undated last', () => {
    const rows = [
      { id: 3, departureDate: '2027-05-01' },
      { id: 1, departureDate: undefined },
      { id: 2, departureDate: '2027-01-15 00:00:00' }
    ];
    expect(sortByDepartureDate(rows).map(row => row.id)).toEqual([2, 3, 1]);
  });
  it('a departure today is not past', () => {
    expect(isPastDeparture('2026-12-10', today)).toBe(false);
    expect(isPastDeparture('2026-12-09', today)).toBe(true);
    expect(isPastDeparture(undefined, today)).toBe(false);
  });
});

describe('sumDepartureBookings', () => {
  it('adds up the counts the backend returns per departure', () => {
    expect(sumDepartureBookings([{ activeOrderCount: 2, activeTravelerCount: 5 }, { activeOrderCount: 1, activeTravelerCount: 1 }])).toEqual({
      orders: 3,
      travellers: 6
    });
    expect(sumDepartureBookings([{ activeOrderCount: 0, activeTravelerCount: 0 }])).toEqual({ orders: 0, travellers: 0 });
  });
  it('is unknown when a departure could not be read or has no counts', () => {
    expect(sumDepartureBookings([{ activeOrderCount: 1, activeTravelerCount: 2 }, undefined])).toBeUndefined();
    expect(sumDepartureBookings([{}])).toBeUndefined();
  });
});

describe('departureState', () => {
  const today = '2027-03-08';
  it('7-day cutoff: leaves on the 15th, the 8th is the last day to book', () => {
    expect(departureState({ status: 1, departureDate: '2027-03-15' }, today)).toBe('available');
    expect(departureState({ status: 1, departureDate: '2027-03-15' }, '2027-03-09')).toBe('cutoff');
  });
  it('statuses, sales closed and past dates', () => {
    expect(departureState({ status: 2, departureDate: '2027-04-01' }, today)).toBe('full');
    expect(departureState({ status: 3, departureDate: '2027-04-01' }, today)).toBe('ended');
    expect(departureState({ status: 4, departureDate: '2027-03-01' }, today)).toBe('cancelled');
    expect(departureState({ status: 1, departureDate: '2027-04-01', salesClosed: true }, today)).toBe('salesClosed');
    expect(departureState({ status: 1, departureDate: '2027-03-01' }, today)).toBe('ended');
    expect(departureState({ status: 9, departureDate: '2027-04-01' }, today)).toBeUndefined();
  });
  it('today is counted in New York time', () => {
    expect(bookingToday(new Date('2027-01-01T03:00:00Z'))).toBe('2026-12-31');
  });
});
