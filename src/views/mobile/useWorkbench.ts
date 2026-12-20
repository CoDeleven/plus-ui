import type { TagProps } from 'element-plus';
import { computed, toRefs } from 'vue';
import type { OrderAmount, PaymentStatus, RefundStatus } from '@/api/boxhilltravel_manager/order/types';
import { useAppStore } from '@/store/modules/app';
import { useDict } from '@/utils/dict';
import { checkPermi } from '@/utils/permission';
import { enquiryTypeKey } from '@/views/boxhilltravel_manager/contact_us/contactView';
import { useBoxhillI18n } from '@/views/boxhilltravel_manager/useBoxhillI18n';
import { daysUntil, relativeServerTime } from '@/views/dashboard/homeData';

/** List permissions of the workbench sections (same as the desktop pages). */
export const WORKBENCH_PERMS = {
  orders: 'boxhilltravel_manager:order:list',
  orderDetail: 'boxhilltravel_manager:order:query',
  orderEdit: 'boxhilltravel_manager:order:edit',
  messages: 'boxhilltravel_manager:contact_us:list',
  messageDetail: 'boxhilltravel_manager:contact_us:query',
  messageEdit: 'boxhilltravel_manager:contact_us:edit',
  messageReply: 'boxhilltravel_manager:contact_us:reply',
  reviews: 'boxhilltravel_manager:review:list',
  reviewAudit: 'boxhilltravel_manager:review:audit',
  departures: 'boxhilltravel_manager:departure:list',
  tours: 'boxhilltravel_manager:tour:list'
} as const;

export const canDo = (perm: keyof typeof WORKBENCH_PERMS) => checkPermi([WORKBENCH_PERMS[perm]]);

const ORDER_STATUS_KEYS: Record<number, string> = {
  0: 'pendingPayment',
  1: 'paid',
  2: 'confirmed',
  3: 'completed',
  4: 'cancelled',
  5: 'refunded'
};
const PAYMENT_STATUS_KEYS: Record<PaymentStatus, string> = {
  PENDING: 'pendingPayment',
  CHECKOUT_CREATED: 'pendingPayment',
  PROCESSING: 'paymentProcessing',
  PAID: 'paid',
  PAYMENT_FAILED: 'paymentFailed',
  EXPIRED: 'paymentExpired',
  PARTIALLY_REFUNDED: 'partiallyRefunded',
  REFUNDED: 'refunded'
};
const REFUND_STATUS_KEYS: Record<RefundStatus, string> = {
  PENDING: 'refundPending',
  SUCCEEDED: 'refundSucceeded',
  FAILED: 'refundFailed',
  CANCELED: 'refundCanceled'
};

/** Labels and formatting shared by the workbench screens (one language at a time). */
export const useWorkbench = () => {
  const { bt } = useBoxhillI18n();
  const appStore = useAppStore();
  const { holidays_currency_unit } = toRefs<any>(useDict('holidays_currency_unit'));
  const isZh = computed(() => String(appStore.language || '').startsWith('zh'));
  const locale = computed(() => (isZh.value ? 'zh-CN' : 'en-AU'));

  const orderStatusLabel = (status?: number) =>
    status != null && ORDER_STATUS_KEYS[status] ? bt(ORDER_STATUS_KEYS[status]) : '-';
  const orderStatusType = (status?: number): TagProps['type'] => {
    if (status === 0) return 'warning';
    if (status === 2) return 'primary';
    if (status === 1 || status === 3) return 'success';
    return 'info';
  };
  const paymentStatusLabel = (status?: PaymentStatus) =>
    status ? (PAYMENT_STATUS_KEYS[status] ? bt(PAYMENT_STATUS_KEYS[status]) : status) : '-';
  const refundStatusLabel = (status?: RefundStatus) =>
    status ? (REFUND_STATUS_KEYS[status] ? bt(REFUND_STATUS_KEYS[status]) : status) : '-';
  const refundStatusType = (status?: RefundStatus): TagProps['type'] => {
    if (status === 'SUCCEEDED') return 'success';
    if (status === 'FAILED') return 'danger';
    return status === 'CANCELED' ? 'info' : 'warning';
  };

  const currencyCode = (currency?: string) => {
    const dictLabel = holidays_currency_unit.value?.find(
      (item: DictDataOption) => String(item.value) === String(currency)
    )?.label;
    const code = String(dictLabel || currency || '')
      .trim()
      .toUpperCase();
    return /^[A-Z]{3}$/.test(code) ? code : '';
  };

  const formatMoney = (amount?: OrderAmount, currency?: string) => {
    const code = currencyCode(currency);
    if (!code) return `${amount ?? '-'} ${currency || ''}`.trim();
    return new Intl.NumberFormat(locale.value, { style: 'currency', currency: code }).format(Number(amount || 0));
  };

  const toLocalDate = (value?: string) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
    return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : undefined;
  };

  /** "12 Dec" / "12月12日". */
  const shortDate = (value?: string) => {
    const date = toLocalDate(value);
    return date ? new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short' }).format(date) : value || '-';
  };

  /** "Fri, 12 Dec 2026" / "2026年12月12日 周五". */
  const longDate = (value?: string) => {
    const date = toLocalDate(value);
    return date
      ? new Intl.DateTimeFormat(locale.value, {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        }).format(date)
      : value || '-';
  };

  const daysLeftText = (value: string | undefined, today: Date) => {
    const days = daysUntil(value, today);
    if (days === undefined) return '';
    return days === 0 ? bt('homeToday') : bt('homeInDays', { n: days });
  };

  /** "5 min ago" etc. (server times are UTC+8 without a zone). */
  const relativeTime = (value?: string) => {
    const ago = relativeServerTime(value, Date.now());
    if (!ago) return '';
    if (ago.unit === 'date') return ago.text;
    if (ago.unit === 'now') return bt('homeJustNow');
    if (ago.unit === 'minutes') return bt('homeMinutesAgo', { n: ago.n });
    if (ago.unit === 'hours') return bt('homeHoursAgo', { n: ago.n });
    return bt('homeDaysAgo', { n: ago.n });
  };

  const enquiryTypeLabel = (type?: string) => {
    const key = enquiryTypeKey(type);
    return key ? bt(key) : type || '';
  };

  return {
    bt,
    isZh,
    orderStatusLabel,
    orderStatusType,
    paymentStatusLabel,
    refundStatusLabel,
    refundStatusType,
    formatMoney,
    shortDate,
    longDate,
    daysLeftText,
    relativeTime,
    enquiryTypeLabel
  };
};
