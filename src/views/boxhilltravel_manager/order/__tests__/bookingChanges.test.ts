import { describe, expect, it } from 'vitest';
import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import {
  BOOKING_CHANGE_EVENT_KEYS,
  departureUnitPrice,
  enoughSeats,
  isAmendable,
  isOddRoomShare,
  previewAddTraveller,
  previewChangeDeparture,
  previewRoomArrangement,
  removalRoomCheck,
  singleRoomsUnavailable
} from '../bookingChanges';

// 3 travellers at 1,000 each, 1 single room at 300, 50 of extras: total 3,350.
const order = (overrides: Partial<OrderVO> = {}): OrderVO =>
  ({
    id: 1,
    orderNo: 'BHT1',
    status: 1,
    travelerCount: 3,
    singleRooms: 1,
    unitPrice: 1000,
    singleSupplement: 300,
    extrasAmount: 50,
    totalAmount: 3350,
    currency: 'AUD',
    ...overrides
  }) as OrderVO;

describe('isAmendable', () => {
  it('allows open orders and blocks completed, cancelled and refunded ones', () => {
    expect(isAmendable(order({ status: 0 }))).toBe(true);
    expect(isAmendable(order({ status: 1 }))).toBe(true);
    expect(isAmendable(order({ status: 2 }))).toBe(true);
    expect(isAmendable(order({ status: 3 }))).toBe(false);
    expect(isAmendable(order({ status: 4 }))).toBe(false);
    expect(isAmendable(order({ status: 5 }))).toBe(false);
    expect(isAmendable(undefined)).toBe(false);
  });
});

describe('previewAddTraveller', () => {
  it('adds one traveller at the booked per-person price and asks the customer to pay', () => {
    const preview = previewAddTraveller(order());
    expect(preview.newTotal).toBe(4350);
    expect(preview.difference).toBe(1000);
    expect(preview.outcome).toBe('payLink');
  });

  it('accepts amounts sent as strings', () => {
    const preview = previewAddTraveller(order({ unitPrice: '999.99', totalAmount: '3349.97', extrasAmount: '50' }));
    expect(preview.difference).toBe(999.99);
  });
});

describe('previewRoomArrangement', () => {
  it('charges the supplement for an extra single room', () => {
    const preview = previewRoomArrangement(order(), 2);
    expect(preview.difference).toBe(300);
    expect(preview.outcome).toBe('payLink');
  });

  it('refunds the supplement when going back to sharing', () => {
    const preview = previewRoomArrangement(order(), 0);
    expect(preview.difference).toBe(-300);
    expect(preview.outcome).toBe('refund');
  });

  it('shows no change for the same arrangement', () => {
    expect(previewRoomArrangement(order(), 1).outcome).toBe('none');
  });

  it('flags single rooms when the tour has no supplement', () => {
    expect(singleRoomsUnavailable(order({ singleSupplement: undefined }), 1)).toBe(true);
    expect(singleRoomsUnavailable(order({ singleSupplement: undefined }), 0)).toBe(false);
    expect(singleRoomsUnavailable(order(), 1)).toBe(false);
  });
});

describe('previewChangeDeparture', () => {
  it('uses the sale price when there is one', () => {
    expect(departureUnitPrice({ salePrice: 900, basePrice: 1100 })).toBe(900);
    const preview = previewChangeDeparture(order(), { salePrice: 900, basePrice: 1100 });
    expect(preview.difference).toBe(-300);
    expect(preview.outcome).toBe('refund');
  });

  it('falls back to the base price', () => {
    const preview = previewChangeDeparture(order(), { salePrice: null, basePrice: 1100 });
    expect(preview.difference).toBe(300);
    expect(preview.outcome).toBe('payLink');
  });
});

describe('removalRoomCheck', () => {
  it('warns when the remaining travellers become odd', () => {
    // 3 travellers, 1 single -> 2 left, 1 single -> 1 sharing: odd
    expect(removalRoomCheck(order())).toEqual({ remaining: 2, singleRooms: 1, roomsReduced: false, oddRooms: true });
    // 3 travellers, 0 single -> 2 left: even
    expect(removalRoomCheck(order({ singleRooms: 0 })).oddRooms).toBe(false);
  });

  it('reduces single rooms that no longer fit', () => {
    expect(removalRoomCheck(order({ travelerCount: 2, singleRooms: 2 }))).toEqual({
      remaining: 1,
      singleRooms: 1,
      roomsReduced: true,
      oddRooms: false
    });
  });

  it('matches the backend room-share rule', () => {
    expect(isOddRoomShare(3, 0)).toBe(true);
    expect(isOddRoomShare(3, 1)).toBe(false);
    expect(isOddRoomShare(2, 0)).toBe(false);
  });
});

describe('enoughSeats', () => {
  it('needs a seat for every traveller', () => {
    expect(enoughSeats(3, 3)).toBe(true);
    expect(enoughSeats(2, 3)).toBe(false);
    expect(enoughSeats(undefined, 3)).toBe(true);
  });
});

describe('BOOKING_CHANGE_EVENT_KEYS', () => {
  it('covers every booking-change event the backend logs', () => {
    expect(Object.keys(BOOKING_CHANGE_EVENT_KEYS).toSorted()).toEqual(
      ['DATES_ADJUSTED', 'DEPARTURE_CHANGED', 'ROOM_ARRANGEMENT_CHANGED', 'TRAVELER_ADDED', 'TRAVELER_REMOVED', 'TRAVELER_REPLACED'].toSorted()
    );
  });
});
