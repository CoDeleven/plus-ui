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

export type BalanceFilter = 'DUE_SOON' | 'OVERDUE';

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
  /** MALE / FEMALE / OTHER; used for the same-gender twin-share pairing */
  gender?: string;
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
  /** FULL, DEPOSIT, BALANCE or AMENDMENT (holidays#136/#137). */
  paymentType?: string;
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
  /** Number of single rooms booked (the rest share twin rooms). */
  singleRooms?: number;
  /** True when one traveller is left over after single rooms and shares with a same-gender traveller. */
  roomShare?: boolean;
  /** Supplement per single room, as booked; blank when the tour has none. */
  singleSupplement?: OrderAmount;
  singleSupplementAmount?: OrderAmount;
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
  /** FULL or DEPOSIT (holidays#136). Older orders have no value and were paid in full. */
  paymentPlan?: string;
  /** Deposit taken at checkout; only set on DEPOSIT-plan orders. */
  depositAmount?: OrderAmount;
  /** Amount still to pay after the deposit; only set on DEPOSIT-plan orders. */
  balanceAmount?: OrderAmount;
  /** Date the balance must be paid by (YYYY-MM-DD); only set on DEPOSIT-plan orders. */
  balanceDueDate?: string;
  /** When staff were told the balance is overdue (set by the nightly job). */
  balanceOverdueNotifiedAt?: string;
  createTime?: string;
  /** INCOMPLETE, PENDING_CONFIRMATION or CONFIRMED (holidays#79). CONFIRMED means the details are
   * locked: the customer can no longer edit them, only staff can. */
  travelerStatus?: string;
  /** When the traveller details were confirmed / locked. */
  travelerConfirmedAt?: string;
  /** Customer user id when the customer confirmed; empty when staff locked them or the deadline
   * auto-locked them. */
  travelerConfirmedBy?: string | number;
  /** Date the details lock automatically (departure date minus 30 days, YYYY-MM-DD). */
  travelerLockDeadline?: string;
  /** True when every traveller has a passport number and expiry date on file. Only set on the
   * list view; undefined on the single-order detail view. */
  passportComplete?: boolean;
  travelers?: OrderTravelerVO[];
  extras?: OrderExtraVO[];
  /** The order's first payment row (the deposit on a DEPOSIT-plan order). */
  payment?: OrderPaymentVO;
  /** Every payment row; not filled by the admin detail API yet. */
  payments?: OrderPaymentVO[];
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
  /** DUE_SOON or OVERDUE: deposit-paid orders whose balance is due soon or already overdue (holidays#136). */
  balanceFilter?: BalanceFilter | '';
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

/** Add a traveller to an existing order (#137): same fields as a staff edit, plus gender. */
export interface AddTravelerForm extends Omit<StaffTravelerEditForm, 'primaryTraveler'> {
  /** MALE / FEMALE / OTHER; only used for the twin-share pairing note. */
  gender?: string;
}

export interface RemoveTravelerForm {
  /** US-Eastern date the request reached the business; defaults to today on the server. */
  requestReceivedDate?: string;
  nonRefundableItems?: NonRefundableItemForm[];
}

export interface ChangeDepartureForm {
  newDepartureId: string | number;
}

export interface RoomArrangementForm {
  singleRooms: number;
}

/** Arrive earlier / depart later on the same booking; either may be omitted. */
export interface AdjustDatesForm {
  departureDate?: string;
  returnDate?: string;
}
