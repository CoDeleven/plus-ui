/** Trip operations of an order (mock with VITE_RESOURCE_LIBRARY_MOCK until the backend issue ships) */
import type { AxiosPromise } from '@/utils/api-types';
import { resRequest, resourceMockOn } from '../resource/mock/resRequest';
import type { ArrivalQuery, ArrivalRowVO, FinalConfirmationVO, OrderTripDetailsVO, OrderTripVO } from './types';

/**
 * The admin calls these endpoints only when they exist: on the dev server with the mock, or once the
 * backend is deployed and the build sets VITE_ORDER_TRIP_API=true (no error toasts before that).
 */
export const tripApiOn = (): boolean => resourceMockOn() || import.meta.env.VITE_ORDER_TRIP_API === 'true';

const base = (orderId: string | number) => `/boxhilltravel_manager/order/${orderId}`;

/** Trip details, to-book counts, final confirmation and documents of one order */
export const getOrderTrip = (orderId: string | number): AxiosPromise<OrderTripVO> => resRequest({ url: `${base(orderId)}/trip`, method: 'get' });

/** The same for a page of the order list (progress columns) */
export const listTripSummaries = (orderIds: Array<string | number>): AxiosPromise<OrderTripVO[]> =>
  resRequest({ url: '/boxhilltravel_manager/order/trip-summaries', method: 'get', params: { orderIds: orderIds.join(',') } });

/** Staff enter or correct the trip details for the customer (logged as STAFF) */
export const saveTripDetails = (orderId: string | number, details: OrderTripDetailsVO): AxiosPromise<OrderTripDetailsVO> =>
  resRequest({ url: `${base(orderId)}/trip-details`, method: 'put', data: details });

/** Last day the customer may change the trip details online (null = default, departure − 25 days) */
export const saveEditUntil = (orderId: string | number, editUntil: string | null): AxiosPromise<void> =>
  resRequest({ url: `${base(orderId)}/trip-details/edit-until`, method: 'put', data: { editUntil } });

/** Staff checked the changes made after booking (transfers etc. adjusted) */
export const acknowledgeTripChanges = (orderId: string | number): AxiosPromise<void> => resRequest({ url: `${base(orderId)}/trip-changes/acknowledge`, method: 'put' });

export const saveFinalConfirmation = (orderId: string | number, confirmation: FinalConfirmationVO): AxiosPromise<FinalConfirmationVO> =>
  resRequest({ url: `${base(orderId)}/final-confirmation`, method: 'put', data: confirmation });

/** Shows the confirmation on the customer's My trips page (and emails them that it is there) */
export const releaseFinalConfirmation = (orderId: string | number): AxiosPromise<FinalConfirmationVO> =>
  resRequest({ url: `${base(orderId)}/final-confirmation/release`, method: 'post' });

export const setDocumentsSent = (orderId: string | number, sent: boolean): AxiosPromise<void> =>
  resRequest({ url: `${base(orderId)}/documents-sent`, method: 'put', data: { sent } });

export const listArrivals = (query: ArrivalQuery): AxiosPromise<ArrivalRowVO[]> => resRequest({ url: '/boxhilltravel_manager/order/arrivals', method: 'get', params: { ...query } });
