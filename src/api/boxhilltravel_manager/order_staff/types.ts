/**
 * Bookings agreed by chat: orders staff create for a customer, payments received outside the
 * website (bank transfer and similar), and where each order came from. Backend: holidays developer
 * issue "staff-created orders, offline payments, order source and supplier booking documents".
 */

export type OrderSource = 'WEBSITE' | 'WHATSAPP' | 'EMAIL' | 'REFERRAL' | 'OTHER';
export const ORDER_SOURCES: OrderSource[] = ['WEBSITE', 'WHATSAPP', 'EMAIL', 'REFERRAL', 'OTHER'];

export interface StaffOrderTravellerForm {
  firstName: string;
  lastName: string;
}

/** POST /boxhilltravel_manager/order/staff-create */
export interface StaffOrderForm {
  tourId?: string | number;
  departureId?: string | number;
  customerEmail: string;
  customerName?: string;
  customerPhone?: string;
  travellers: StaffOrderTravellerForm[];
  orderSource: OrderSource;
  sourceNote?: string;
  /** The trip has started (or is about to): no pay link, payments are recorded offline */
  alreadyUnderWay: boolean;
  /** Email the customer a pay link (deposit or full amount) */
  sendPayLink: boolean;
  staffRemark?: string;
  /** What staff saw in the form; the backend recomputes and refuses when it differs (price changed meanwhile) */
  expectedTotal?: number;
  expectedAmountDue?: number;
}

export interface StaffOrderResultVO {
  orderId: string | number;
  orderNo: string;
  /** A new customer account was created (else the existing one with this email was used) */
  customerCreated: boolean;
  /** "Set your password" invitation emailed (new accounts, and accounts without a password) */
  invitationSent: boolean;
  payLinkSent: boolean;
  payLinkUrl?: string;
  paymentKind: 'DEPOSIT' | 'FULL' | 'NONE';
  amountDue: number;
  currency: string;
}

export type OfflineMethod = 'BANK_TRANSFER' | 'CASH' | 'CARD_TERMINAL' | 'PAYPAL' | 'WISE' | 'OTHER';
export const OFFLINE_METHODS: OfflineMethod[] = ['BANK_TRANSFER', 'WISE', 'PAYPAL', 'CARD_TERMINAL', 'CASH', 'OTHER'];

/** POST /boxhilltravel_manager/order/{id}/offline-payments */
export interface OfflinePaymentForm {
  amount?: number;
  currency: string;
  /** Amount credited to the order in the order currency (when paid in another currency) */
  creditedAmount?: number;
  /** YYYY-MM-DD the money arrived */
  paidOn: string;
  method: OfflineMethod;
  reference: string;
  note?: string;
}

export interface OfflinePaymentVO extends OfflinePaymentForm {
  id: string | number;
  orderId: string | number;
  createTime: string;
  createByName: string;
}

export interface SourceCountVO {
  source: OrderSource;
  count: number;
}
