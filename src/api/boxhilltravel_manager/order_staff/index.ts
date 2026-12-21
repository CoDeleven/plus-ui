/** Staff-created orders, offline payments and order source (mock with VITE_RESOURCE_LIBRARY_MOCK until the backend issue ships) */
import type { AxiosPromise } from '@/utils/api-types';
import { resRequest, resourceMockOn } from '../resource/mock/resRequest';
import type { OfflinePaymentForm, OfflinePaymentVO, OrderSource, SourceCountVO, StaffOrderForm, StaffOrderResultVO } from './types';

/** Calls these endpoints only on the dev-server mock, or once the backend is deployed and the build sets VITE_STAFF_ORDER_API=true */
export const staffOrderApiOn = (): boolean => resourceMockOn() || import.meta.env.VITE_STAFF_ORDER_API === 'true';

const base = '/boxhilltravel_manager/order';

/** Creates the order, finds or creates the customer account, emails the invitation and the pay link */
export const createStaffOrder = (data: StaffOrderForm): AxiosPromise<StaffOrderResultVO> => resRequest({ url: `${base}/staff-create`, method: 'post', data });

export const listOfflinePayments = (orderId: string | number): AxiosPromise<OfflinePaymentVO[]> => resRequest({ url: `${base}/${orderId}/offline-payments`, method: 'get' });

/** Logged with who and when; updates paid amount and deposit / balance status like an online payment */
export const recordOfflinePayment = (orderId: string | number, data: OfflinePaymentForm): AxiosPromise<OfflinePaymentVO> =>
  resRequest({ url: `${base}/${orderId}/offline-payments`, method: 'post', data });

export const setOrderSource = (orderId: string | number, orderSource: OrderSource, sourceNote?: string): AxiosPromise<void> =>
  resRequest({ url: `${base}/${orderId}/source`, method: 'put', data: { orderSource, sourceNote } });

/** Orders per source for the current list filters */
export const countOrdersBySource = (query: Record<string, unknown>): AxiosPromise<SourceCountVO[]> => resRequest({ url: `${base}/source-counts`, method: 'get', params: query });
