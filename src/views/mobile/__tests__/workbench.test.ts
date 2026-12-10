import { describe, expect, it } from 'vitest';
import type { DepartureVO } from '@/api/boxhilltravel_manager/departure/types';
import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import {
  isOrderTab,
  mergeOrderResults,
  orderCustomer,
  orderEmail,
  seatsLeft,
  telLink,
  travellerName,
  upcomingDepartures
} from '../workbenchData';
import {
  isPhoneDevice,
  prefersWorkbench,
  readWorkbenchMode,
  redirectHomeToWorkbench,
  WORKBENCH_MODE_KEY,
  writeWorkbenchMode
} from '../workbenchMode';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID_PHONE =
  'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const ANDROID_TABLET =
  'Mozilla/5.0 (Linux; Android 15; SM-X910) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const memoryStorage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key)
  };
};

describe('workbench mode', () => {
  it('detects phones by user agent or narrow screen', () => {
    expect(isPhoneDevice(IPHONE, 1170)).toBe(true);
    expect(isPhoneDevice(ANDROID_PHONE, 1080)).toBe(true);
    expect(isPhoneDevice(ANDROID_TABLET, 1280)).toBe(false);
    expect(isPhoneDevice(MAC, 1440)).toBe(false);
    expect(isPhoneDevice(MAC, 390)).toBe(true);
  });

  it('remembers the choice per device and survives broken storage', () => {
    const storage = memoryStorage();
    expect(readWorkbenchMode(storage)).toBeUndefined();
    writeWorkbenchMode('desktop', storage);
    expect(storage.getItem(WORKBENCH_MODE_KEY)).toBe('desktop');
    expect(readWorkbenchMode(storage)).toBe('desktop');
    writeWorkbenchMode(undefined, storage);
    expect(readWorkbenchMode(storage)).toBeUndefined();
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      }
    };
    expect(readWorkbenchMode(broken)).toBeUndefined();
    expect(() => writeWorkbenchMode('mobile', broken)).not.toThrow();
    storage.setItem(WORKBENCH_MODE_KEY, 'something-else');
    expect(readWorkbenchMode(storage)).toBeUndefined();
  });

  it('phones open the workbench unless they chose the desktop version', () => {
    expect(prefersWorkbench(undefined, true)).toBe(true);
    expect(prefersWorkbench('desktop', true)).toBe(false);
    expect(prefersWorkbench(undefined, false)).toBe(false);
    expect(prefersWorkbench('mobile', false)).toBe(true);
  });

  it('only redirects the landing on the home page', () => {
    expect(redirectHomeToWorkbench('/index', '/login', undefined, true)).toBe(true);
    expect(redirectHomeToWorkbench('/index', '/', undefined, true)).toBe(true);
    expect(redirectHomeToWorkbench('/index', undefined, undefined, true)).toBe(true);
    // moving around the full admin after choosing it
    expect(redirectHomeToWorkbench('/index', '/boxhilltravel_manager/order', undefined, true)).toBe(false);
    expect(redirectHomeToWorkbench('/index', '/login', 'desktop', true)).toBe(false);
    expect(redirectHomeToWorkbench('/boxhilltravel_manager/order', '/login', undefined, true)).toBe(false);
    expect(redirectHomeToWorkbench('/index', '/login', undefined, false)).toBe(false);
  });
});

const departure = (id: number, departureDate: string, extra: Partial<DepartureVO & { tourId: number }> = {}) =>
  ({
    id,
    departureDate,
    returnDate: departureDate,
    status: 1,
    maxCapacity: 20,
    bookedCount: 5,
    availableCount: 15,
    tourId: 7,
    ...extra
  }) as DepartureVO & {
    tourId: number;
  };

describe('upcoming departures', () => {
  const today = new Date(2026, 11, 10);
  const names = new Map([['7', 'Japan Alps']]);

  it('keeps today to 60 days ahead, soonest first, without cancelled ones', () => {
    const rows = upcomingDepartures(
      [
        departure(1, '2027-01-20'),
        departure(2, '2026-12-09'),
        departure(3, '2026-12-10'),
        departure(4, '2027-02-08'),
        departure(5, '2027-02-09'),
        departure(6, '2026-12-20', { status: 4 })
      ],
      names,
      today
    );
    expect(rows.map(row => row.id)).toEqual([3, 1, 4]);
    expect(rows[0]).toMatchObject({ tourName: 'Japan Alps', daysLeft: 0 });
    expect(rows[2].daysLeft).toBe(60);
  });

  it('leaves the tour name empty when it is unknown', () => {
    expect(upcomingDepartures([departure(1, '2026-12-12', { tourId: 99 })], names, today)[0].tourName).toBe('');
  });

  it('counts seats left', () => {
    expect(seatsLeft({ availableCount: 3, maxCapacity: 10, bookedCount: 7 })).toBe(3);
    expect(seatsLeft({ availableCount: undefined as any, maxCapacity: 10, bookedCount: 12 })).toBe(0);
    expect(seatsLeft({ availableCount: null as any, maxCapacity: undefined as any, bookedCount: 1 })).toBeUndefined();
  });
});

describe('orders', () => {
  const order = (id: number, createTime: string) => ({ id, createTime }) as OrderVO;

  it('merges search results without duplicates, newest first', () => {
    const merged = mergeOrderResults(
      [order(1, '2026-12-01 10:00:00'), order(2, '2026-12-05 10:00:00')],
      [order(2, '2026-12-05 10:00:00'), order(3, '2026-12-03 09:00:00')]
    );
    expect(merged.map(row => row.id)).toEqual([2, 3, 1]);
  });

  it('builds call links only for real numbers', () => {
    expect(telLink('+61 412 345 678')).toBe('tel:+61412345678');
    expect(telLink('(03) 9000 1234')).toBe('tel:0390001234');
    expect(telLink('')).toBe('');
    expect(telLink('n/a')).toBe('');
  });

  it('names customers and travellers', () => {
    expect(orderCustomer({ contactName: ' Ann ', customerUsername: 'ann1', customerEmail: 'a@x.com' })).toBe('Ann');
    expect(orderCustomer({ contactName: '', customerUsername: '', customerEmail: 'a@x.com' })).toBe('a@x.com');
    expect(orderEmail({ contactEmail: '', customerEmail: 'a@x.com' })).toBe('a@x.com');
    expect(travellerName({ title: 'Ms', firstName: 'Li', middleName: '', lastName: 'Wang' })).toBe('Ms Li Wang');
    expect(travellerName({ firstName: '', lastName: '' })).toBe('-');
  });

  it('knows the order tabs', () => {
    expect(isOrderTab('toMark')).toBe(true);
    expect(isOrderTab('nope')).toBe(false);
  });
});
