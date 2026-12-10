import { ElLoading, ElMessageBox } from 'element-plus';
import { h } from 'vue';
import { listOrder } from '@/api/boxhilltravel_manager/order';
import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { useAppStore } from '@/store/modules/app';
import { bookingsByDeparture, fetchAllPages } from '../order/orderView';
import type { DepartureBookings } from '../order/orderView';
import { useBoxhillI18n } from '../useBoxhillI18n';
import { discountOf } from './departureView';

interface DepartureRow {
  id?: string | number;
  departureDate?: string;
  bookedCount?: number;
}

/**
 * Active orders (pending payment, paid, confirmed, completed) per departure, read from the order
 * list. The order API has no departure filter yet, so every order is read and grouped here.
 * Undefined when the orders could not all be read (no permission, error, too many).
 */
export const loadDepartureBookings = async (): Promise<Map<string, DepartureBookings> | undefined> => {
  try {
    const { rows, complete } = await fetchAllPages<OrderVO>(
      async (pageNum, pageSize) => (await listOrder({ pageNum, pageSize })).data,
      { maxRows: 10000 }
    );
    return complete ? bookingsByDeparture(rows) : undefined;
  } catch {
    return undefined;
  }
};

/** Labels and confirmations shared by the Departures page and the tour editor. */
export const useDepartureGuard = () => {
  const { bt } = useBoxhillI18n();
  const appStore = useAppStore();

  /** "15% off" / "85折（省15%）" */
  const discountLabel = (basePrice?: number | string, salePrice?: number | string) => {
    const discount = discountOf(basePrice, salePrice);
    if (!discount) return '-';
    if (discount.kind === 'none') return bt('noDiscount');
    if (discount.kind === 'above') return bt('aboveBasePrice', { n: discount.above });
    return bt('discountOff', { off: discount.off, zhe: discount.zhe });
  };

  const formatDate = (value?: string) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ''));
    if (!match) return value || '-';
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    const zh = String(appStore.language || '').startsWith('zh');
    return new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en-AU', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  };

  /**
   * Ask before deleting or cancelling departures, naming their dates and the orders booked on them.
   * Rejects (like modal.confirm) when the user does not confirm.
   */
  const confirmWithBookings = async (action: 'delete' | 'cancel', rows: DepartureRow[]) => {
    const dates = rows.map(row => formatDate(row.departureDate)).join(', ');
    const checking = ElLoading.service({ text: bt('checkingOrders') });
    const bookings = await loadDepartureBookings().finally(() => checking.close());
    const seats = rows.reduce((sum, row) => sum + (Number(row.bookedCount) || 0), 0);
    const warning = bt(action === 'delete' ? 'departureDeleteWithOrdersWarning' : 'departureCancelWithOrdersWarning');
    const lines: string[] = [bt(action === 'delete' ? 'confirmDeleteDepartureDate' : 'confirmCancelDepartureDate', { dates })];
    let strong = true;
    if (bookings) {
      const found = rows.map(row => bookings.get(String(row.id))).filter((item): item is DepartureBookings => Boolean(item));
      const orders = found.reduce((sum, item) => sum + item.orders, 0);
      const travellers = found.reduce((sum, item) => sum + item.travellers, 0);
      const pending = found.reduce((sum, item) => sum + item.pending, 0);
      if (orders > 0) {
        lines.push(bt('departureHasOrders', { orders, travellers }));
        if (pending > 0) lines.push(bt('departureHasPendingOrders', { n: pending }));
        lines.push(warning);
      } else if (seats > 0) {
        lines.push(bt('departureSeatsButNoOrders', { seats }));
      } else {
        strong = false;
        lines.push(bt('departureNoOrders'));
      }
    } else {
      lines.push(bt('departureOrdersUnknown', { seats }));
      lines.push(warning);
    }
    await ElMessageBox.confirm(
      h('div', { class: 'departure-confirm' }, lines.map(line => h('p', line))),
      bt(action === 'delete' ? 'deleteDeparture' : 'cancelDeparture'),
      {
        type: 'warning',
        confirmButtonText: bt(strong ? (action === 'delete' ? 'deleteAnyway' : 'cancelDepartureAnyway') : 'confirm'),
        cancelButtonText: bt('cancel'),
        confirmButtonClass: strong ? 'el-button--danger' : undefined,
        customClass: 'departure-confirm-box'
      }
    );
  };

  return { discountLabel, formatDate, confirmWithBookings };
};
