import { ElLoading, ElMessageBox } from 'element-plus';
import { h } from 'vue';
import { getDeparture } from '@/api/boxhilltravel_manager/departure';
import { useAppStore } from '@/store/modules/app';
import { useBoxhillI18n } from '../useBoxhillI18n';
import { DEPARTURE_STATE_TAG, discountOf, sumDepartureBookings } from './departureView';
import type { DepartureBookings, DepartureState } from './departureView';

interface DepartureRow {
  id?: string | number;
  departureDate?: string;
  bookedCount?: number;
}

/**
 * Active orders (pending payment, paid, confirmed, completed) and their travellers on these
 * departures, as counted by the backend (GET /departure/{id}).
 * Undefined when they could not all be read (no permission, error, older backend).
 */
export const loadDepartureBookings = async (ids: Array<string | number>): Promise<DepartureBookings | undefined> => {
  try {
    const details = await Promise.all(ids.map(async id => (await getDeparture(id)).data));
    return sumDepartureBookings(details);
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
    const ids = rows.map(row => row.id).filter((id): id is string | number => id !== undefined && id !== null && id !== '');
    const bookings = await loadDepartureBookings(ids).finally(() => checking.close());
    const seats = rows.reduce((sum, row) => sum + (Number(row.bookedCount) || 0), 0);
    const title = bt(action === 'delete' ? 'deleteDeparture' : 'cancelDeparture');
    const lines: string[] = [bt(action === 'delete' ? 'confirmDeleteDepartureDate' : 'confirmCancelDepartureDate', { dates })];
    let strong = true;
    if (bookings && bookings.orders > 0) {
      const booked = bt('departureHasOrders', { orders: bookings.orders, travellers: bookings.travellers });
      if (action === 'delete') {
        // The backend refuses to delete a departure with bookings: say so instead of offering a button that fails
        const blocked = [bt('departureCannotDelete', { dates }), booked, bt('departureDeleteBlocked')];
        await ElMessageBox.alert(h('div', { class: 'departure-confirm' }, blocked.map(line => h('p', line))), title, {
          type: 'warning',
          confirmButtonText: bt('confirm'),
          customClass: 'departure-confirm-box'
        });
        throw 'cancel';
      }
      lines.push(booked, bt('departureCancelWithOrdersWarning'));
    } else if (bookings) {
      strong = false;
      lines.push(bt('departureNoOrders'));
    } else {
      lines.push(bt('departureOrdersUnknown', { seats }));
      lines.push(bt(action === 'delete' ? 'departureDeleteWithOrdersWarning' : 'departureCancelWithOrdersWarning'));
    }
    await ElMessageBox.confirm(
      h('div', { class: 'departure-confirm' }, lines.map(line => h('p', line))),
      title,
      {
        type: 'warning',
        confirmButtonText: bt(strong ? (action === 'delete' ? 'deleteAnyway' : 'cancelDepartureAnyway') : 'confirm'),
        cancelButtonText: bt('cancel'),
        confirmButtonClass: strong ? 'el-button--danger' : undefined,
        customClass: 'departure-confirm-box'
      }
    );
  };

  const STATE_LABEL_KEYS: Record<DepartureState, string> = {
    available: 'available',
    full: 'full',
    ended: 'ended',
    cancelled: 'cancelled',
    salesClosed: 'salesClosed',
    cutoff: 'bookingClosedCutoff'
  };
  /** Status tag text: Available / Full / Ended / Cancelled / Sales closed / Closed (7-day) */
  const stateLabel = (state?: DepartureState) => (state ? bt(STATE_LABEL_KEYS[state]) : '-');
  const stateTag = (state?: DepartureState) => (state ? DEPARTURE_STATE_TAG[state] : 'info');
  const stateTip = (state?: DepartureState) => (state === 'cutoff' ? bt('bookingClosedCutoffTip') : '');

  return { discountLabel, formatDate, confirmWithBookings, stateLabel, stateTag, stateTip };
};
