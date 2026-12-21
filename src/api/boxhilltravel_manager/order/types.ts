export type OrderAmount = number | string;

export type PaymentStatus =
  | 'PENDING'
  | 'CHECKOUT_CREATED'
  | 'PROCESSING'
  | 'PAID'
  | 'PAYMENT_FAILED'
  | 'EXPIRED'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED';

export type RefundStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED';

export interface OrderRefundForm {
  amount: string;
  reason: string;
}

export interface OrderRefundVO {
  id: string | number;
  orderId: string | number;
  stripeRefundId?: string;
  amount: OrderAmount;
  currency: string;
  status: RefundStatus;
  reason: string;
  createBy?: string | number;
  /** Who in the admin requested this refund; blank for Stripe-initiated or system-recovered refunds. */
  createByName?: string;
  createTime?: string;
}

export interface OrderTravelerVO {
  id: string | number;
  orderId: string | number;
  travelerNo: number;
  primaryTraveler: boolean;
  title?: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  noMiddleName?: boolean;
  dateOfBirth?: string;
  email?: string;
  phone?: string;
  placeOfBirth?: string;
  nationality?: string;
  passportNumber?: string;
  passportExpiryDate?: string;
  address?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
}

export interface OrderExtraVO {
  id: string | number;
  orderId: string | number;
  extraType: string;
  refId?: string | number;
  title: string;
  description?: string;
  amount: OrderAmount;
  quantity: number;
  metadata?: string;
}

export interface OrderPaymentVO {
  id: string | number;
  orderId: string | number;
  paymentNo: string;
  paymentMethod: string;
  amount: OrderAmount;
  currency: string;
  status: PaymentStatus;
  stripeCheckoutSessionId?: string;
  stripePaymentIntentId?: string;
  checkoutExpiresAt?: string;
  paidTime?: string;
}

export interface OrderVO {
  id: string | number;
  orderNo: string;
  /** Where the booking came from: WEBSITE (default), WHATSAPP, EMAIL, REFERRAL, OTHER */
  orderSource?: string;
  sourceNote?: string;
  /** Created by staff for the customer (name of the staff member) */
  createdByStaffName?: string;
  customerUserId: string | number;
  customerUsername: string;
  customerEmail: string;
  tourId: string | number;
  tourCode?: string;
  tourName: string;
  tourCoverImage?: string;
  departureId: string | number;
  departureDate?: string;
  returnDate?: string;
  travelerCount: number;
  currency: string;
  unitPrice: OrderAmount;
  tourAmount: OrderAmount;
  extrasAmount: OrderAmount;
  totalAmount: OrderAmount;
  paidAmount: OrderAmount;
  refundedAmount?: OrderAmount;
  paymentDeadline?: string;
  status: number;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactAddress?: string;
  contactCity?: string;
  contactRegion?: string;
  contactPostalCode?: string;
  contactCountry?: string;
  /** WHATSAPP, WECHAT, TELEGRAM, LINE, VIBER or OTHER (holidays#78). */
  contactMessagingApp?: string;
  /** App name typed by the customer; only set when contactMessagingApp is OTHER. */
  contactMessagingAppName?: string;
  /** Number or ID on the messaging app. */
  contactMessagingId?: string;
  /** EMAIL, PHONE, WHATSAPP, WECHAT or OTHER_APP. */
  contactPreferredMethod?: string;
  termsAccepted?: boolean;
  remark?: string;
  /** Internal note for staff only; never shown to the customer. */
  staffRemark?: string;
  createTime?: string;
  /** True when every traveller has a passport number and expiry date on file. Only set on the
   * list view; undefined on the single-order detail view. */
  passportComplete?: boolean;
  travelers?: OrderTravelerVO[];
  extras?: OrderExtraVO[];
  payment?: OrderPaymentVO;
  refunds?: OrderRefundVO[];
}

export interface OrderQuery extends PageQuery {
  orderNo?: string;
  customerKeyword?: string;
  tourName?: string;
  status?: number;
  /** When true and status is not set, excludes cancelled/abandoned (checkout never paid) orders. */
  excludeAbandoned?: boolean;
  /** Departure-date range filter, inclusive. */
  fromDepartureDate?: string;
  toDepartureDate?: string;
  /** WEBSITE, WHATSAPP, EMAIL, REFERRAL, OTHER (backend: staff-created orders issue) */
  orderSource?: string;
  /** Trip progress filter (DETAILS_MISSING, BALANCE_DUE, TO_BOOK, NOT_RELEASED, DOCS_NOT_SENT, CHANGED, ...); backend: trip details issue */
  tripProgress?: string;
  params?: any;
}

export interface OrderCancelForm {
  reason: string;
  /** Omit or 0 for no refund. */
  refundAmount?: string | number;
}

export interface StaffTravelerEditForm {
  primaryTraveler?: boolean;
  title?: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  noMiddleName?: boolean;
  dateOfBirth: string;
  email?: string;
  phone?: string;
  placeOfBirth?: string;
  nationality: string;
  passportNumber: string;
  passportExpiryDate: string;
  address?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
}

export interface OrderEventVO {
  id: string | number;
  orderId: string | number;
  statusFrom?: number;
  statusTo?: number;
  eventType: string;
  note?: string;
  actorUserId?: string | number;
  actorName?: string;
  createTime?: string;
}

export interface NonRefundableItemForm {
  label: string;
  amount: string | number;
}

export interface CancellationQuoteForm {
  cancellingTravelerCount: number;
  requestReceivedDate?: string;
  nonRefundableItems?: NonRefundableItemForm[];
}

export interface CancellationQuoteVO {
  cancellingTravelerCount: number;
  requestReceivedDate: string;
  departureDate: string;
  daysBeforeDeparture: number;
  bandPercent: number;
  appliedPolicyCode?: string;
  bandCharge: OrderAmount;
  nonRefundableTotal: OrderAmount;
  totalChargeBeforeCap: OrderAmount;
  totalCharge: OrderAmount;
  capApplied: boolean;
  chargeBase: OrderAmount;
  amountConsidered: OrderAmount;
  suggestedRefund: OrderAmount;
}
