/** Supplier documents and guide expense report of an order (mock until the backend issue ships) */
import type { AxiosPromise } from '@/utils/api-types';
import { resRequest } from '../resource/mock/resRequest';
import type { GuideExpenseReportVO, SupplierDocStateVO } from './types';

const base = (orderId: string | number) => `/boxhilltravel_manager/order/${orderId}`;

/** Status, confirmation number, language and "sent with" fingerprint per document */
export const listDocStates = (orderId: string | number): AxiosPromise<SupplierDocStateVO[]> => resRequest({ url: `${base(orderId)}/supplier-docs`, method: 'get' });

/**
 * Saves one document's state. SENT moves its to-book items from "to book" to "requested";
 * CONFIRMED marks them confirmed with the supplier and the confirmation number.
 */
export const saveDocState = (orderId: string | number, state: SupplierDocStateVO & { bookingKeys: string[]; supplier?: string }): AxiosPromise<SupplierDocStateVO> =>
  resRequest({ url: `${base(orderId)}/supplier-docs/${encodeURIComponent(state.key)}`, method: 'put', data: state });

export const getGuideExpenses = (orderId: string | number): AxiosPromise<GuideExpenseReportVO | null> => resRequest({ url: `${base(orderId)}/guide-expenses`, method: 'get' });

export const saveGuideExpenses = (orderId: string | number, report: GuideExpenseReportVO): AxiosPromise<GuideExpenseReportVO> =>
  resRequest({ url: `${base(orderId)}/guide-expenses`, method: 'put', data: report });
