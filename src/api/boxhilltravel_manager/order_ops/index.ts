/** Order cost snapshot and to-book list (mock with VITE_RESOURCE_LIBRARY_MOCK until holidays#251 ships) */
import type { AxiosPromise } from '@/utils/api-types';
import { resRequest } from '../resource/mock/resRequest';
import type { BookingItemVO, OrderCostSnapshotVO } from './types';

const base = (orderId: string | number) => `/boxhilltravel_manager/order/${orderId}`;

/** null when the order did not come from a costed tailor-made quote */
export const getOrderCostSnapshot = (orderId: string | number): AxiosPromise<OrderCostSnapshotVO | null> =>
  resRequest({ url: `${base(orderId)}/cost-snapshot`, method: 'get' });

/** Saved to-book items (empty until staff save the list once) */
export const listBookingItems = (orderId: string | number): AxiosPromise<BookingItemVO[]> =>
  resRequest({ url: `${base(orderId)}/booking-items`, method: 'get' });

/** Replaces the order's to-book list (status, supplier, reference, note per item) */
export const saveBookingItems = (orderId: string | number, items: BookingItemVO[]): AxiosPromise<void> =>
  resRequest({ url: `${base(orderId)}/booking-items`, method: 'put', data: { items } });
