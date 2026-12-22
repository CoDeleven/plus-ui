/**
 * "Find anything" (top bar search): looks up orders, tours, customers and messages with the
 * existing list endpoints, a few rows each, in parallel. Only sections the user may open are
 * searched. There is no single search endpoint yet, so:
 * - orders: by booking ref (orderNo, part of it) and by customer login name / account email
 *   (customerKeyword); the traveller (contact) name is not searchable in the backend yet;
 * - tours: by name (part of it) and by code (the whole code; the backend compares codes exactly);
 * - customers: by email when the text has an @, otherwise by login name and by display name;
 * - messages: by sender name, or by email when the text has an @.
 */
import { listOrder } from '@/api/boxhilltravel_manager/order';
import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { listTour } from '@/api/boxhilltravel_manager/tour';
import type { TourVO } from '@/api/boxhilltravel_manager/tour/types';
import { listCustomerUser } from '@/api/boxhilltravel_manager/customer_user';
import type { CustomerUserVO } from '@/api/boxhilltravel_manager/customer_user/types';
import { listCustomerContactUs } from '@/api/boxhilltravel_manager/contact_us';
import type { CustomerContactUsVO } from '@/api/boxhilltravel_manager/contact_us/types';
import tab from '@/plugins/tab';
import { listEnquiry } from '@/api/boxhilltravel_manager/enquiry';
import { enquiryPagePath } from '@/views/boxhilltravel_manager/enquiry/inboxLinks';
import { checkPermi } from '@/utils/permission';
import { useBoxhillI18n } from '@/views/boxhilltravel_manager/useBoxhillI18n';
import { useMenuNav } from '@/views/boxhilltravel_manager/useMenuNav';

export type FoundRecord = {
  kind: 'order' | 'tour' | 'customer' | 'message';
  id: string | number;
  icon: string;
  title: string;
  sub?: string;
  badge?: string;
  open: () => void;
};

/** Rows per section */
const PER_SECTION = 5;
/** Wait after the last key press before searching */
const DEBOUNCE_MS = 300;
const MIN_LENGTH = 2;

const ORDER_STATUS_KEYS = ['pendingPayment', 'paid', 'confirmed', 'completed', 'cancelled', 'refunded'];

type Page<T> = Promise<{ data?: { rows?: T[] } } | undefined>;

/** Rows of a list call; a failed call (no access, backend error) just finds nothing */
const rowsOf = async <T>(call: Page<T>): Promise<T[]> => {
  try {
    const res = await call;
    return res?.data?.rows ?? [];
  } catch {
    return [];
  }
};

const uniqueBy = <T>(rows: T[], key: (row: T) => string | number): T[] => {
  const seen = new Set<string | number>();
  return rows.filter(row => {
    const k = key(row);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

const join = (...parts: (string | number | undefined | null)[]) => parts.filter(p => p !== undefined && p !== null && String(p).trim() !== '').join(' · ');

export const useRecordSearch = () => {
  const { bt } = useBoxhillI18n();
  const router = useRouter();
  const { openPage } = useMenuNav();

  const results = ref<FoundRecord[]>([]);
  const loading = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let run = 0;

  const page = { pageNum: 1, pageSize: PER_SECTION };

  const findOrders = async (q: string): Promise<FoundRecord[]> => {
    if (!checkPermi(['boxhilltravel_manager:order:list'])) return [];
    const [byNo, byCustomer] = await Promise.all([
      rowsOf<OrderVO>(listOrder({ ...page, orderNo: q } as any) as any),
      rowsOf<OrderVO>(listOrder({ ...page, customerKeyword: q } as any) as any)
    ]);
    return uniqueBy([...byNo, ...byCustomer], o => o.id)
      .slice(0, PER_SECTION)
      .map(o => ({
        kind: 'order' as const,
        id: o.id,
        icon: 'shopping',
        title: join(o.orderNo, o.contactName || o.customerUsername),
        sub: join(o.tourName, o.departureDate, o.contactEmail || o.customerEmail),
        badge: ORDER_STATUS_KEYS[Number(o.status)] ? bt(ORDER_STATUS_KEYS[Number(o.status)]) : undefined,
        open: () => openPage('boxhilltravel_manager/order', { orderNo: o.orderNo, id: String(o.id) })
      }));
  };

  const findTours = async (q: string): Promise<FoundRecord[]> => {
    if (!checkPermi(['boxhilltravel_manager:tour:list'])) return [];
    const [byCode, byName] = await Promise.all([
      /\s/.test(q) ? Promise.resolve([]) : rowsOf<TourVO>(listTour({ ...page, code: q.toUpperCase() } as any) as any),
      rowsOf<TourVO>(listTour({ ...page, name: q } as any) as any)
    ]);
    const canEdit = checkPermi(['boxhilltravel_manager:tour:edit']);
    return uniqueBy([...byCode, ...byName], t => t.id)
      .slice(0, PER_SECTION)
      .map(t => ({
        kind: 'tour' as const,
        id: t.id,
        icon: 'guide',
        title: t.name,
        sub: join(t.code, t.durationDays ? `${t.durationDays} ${bt('days')}` : undefined),
        badge: Number(t.status) === 1 ? bt('published') : bt('unpublished'),
        open: () => {
          if (canEdit) tab.openPage('/boxhilltravel_manager/tour_editor', bt('teEditTourTab') + t.name, { tourId: t.id });
          else openPage('boxhilltravel_manager/tour', { name: t.name });
        }
      }));
  };

  const findCustomers = async (q: string): Promise<FoundRecord[]> => {
    if (!checkPermi(['boxhilltravel_manager:customer_user:list'])) return [];
    const calls = q.includes('@')
      ? [rowsOf<CustomerUserVO>(listCustomerUser({ ...page, email: q } as any) as any)]
      : [
          rowsOf<CustomerUserVO>(listCustomerUser({ ...page, nickName: q } as any) as any),
          rowsOf<CustomerUserVO>(listCustomerUser({ ...page, userName: q } as any) as any),
          rowsOf<CustomerUserVO>(listCustomerUser({ ...page, email: q } as any) as any)
        ];
    const rows = (await Promise.all(calls)).flat();
    return uniqueBy(rows, c => c.userId)
      .slice(0, PER_SECTION)
      .map(c => ({
        kind: 'customer' as const,
        id: c.userId,
        icon: 'peoples',
        title: c.nickName || c.userName,
        sub: join(c.email, c.phoneNumber, c.nickName && c.userName !== c.nickName ? c.userName : undefined),
        open: () => openPage('boxhilltravel_manager/customer_user', { email: c.email || '', userName: c.email ? '' : c.userName, id: String(c.userId) })
      }));
  };

  /** Enquiries and messages (one page now: Bookings > Enquiries); opens the record there */
  const findMessages = async (q: string): Promise<FoundRecord[]> => {
    let rows: CustomerContactUsVO[];
    if (checkPermi(['boxhilltravel_manager:contact_us:list'])) {
      rows = await rowsOf<CustomerContactUsVO>(
        listCustomerContactUs({ ...page, ...(q.includes('@') ? { emailAddress: q } : { fullName: q }) } as any) as any
      );
    } else if (checkPermi(['boxhilltravel_manager:enquiry:list'])) {
      rows = await rowsOf<CustomerContactUsVO>(listEnquiry({ ...page, keyword: q } as any) as any);
    } else {
      return [];
    }
    return rows.map(m => ({
      kind: 'message' as const,
      id: m.id,
      icon: 'email',
      title: join(m.fullName, m.enquiryType),
      sub: join(m.emailAddress, (m.message || '').replace(/\s+/g, ' ').slice(0, 70)),
      badge: Number(m.readStatus) === 0 ? bt('unread') : undefined,
      open: () => router.push({ path: enquiryPagePath(), query: { id: String(m.id) } })
    }));
  };

  const searchNow = async (q: string) => {
    const mine = ++run;
    loading.value = true;
    const found = (await Promise.all([findOrders(q), findTours(q), findCustomers(q), findMessages(q)])).flat();
    if (mine !== run) return;
    results.value = found;
    loading.value = false;
  };

  /** Search after a short pause; shorter than 2 letters clears the records */
  const search = (text: string) => {
    clearTimeout(timer);
    const q = (text || '').trim();
    if (q.length < MIN_LENGTH) {
      run++;
      results.value = [];
      loading.value = false;
      return;
    }
    loading.value = true;
    timer = setTimeout(() => searchNow(q), DEBOUNCE_MS);
  };

  const clear = () => search('');

  return { results, loading, search, clear };
};
