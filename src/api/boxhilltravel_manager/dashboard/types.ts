import type { OrderAmount } from '@/api/boxhilltravel_manager/order/types';

export interface MoneyAmount {
  currency: string;
  amount: OrderAmount;
}

export interface DashboardTodos {
  paidAwaitingConfirmation: number;
  departingSoon30: number;
  passportsIncomplete: number;
  passportsIncompleteDeparting60: number;
  /** null until an order plan has a balance due date to count (deposit payments). */
  balanceDue: number | null;
  balanceOverdue: number | null;
  unreadEnquiries: number;
  pendingReviews: number;
}

export interface DashboardMonthSummary {
  month: string;
  orders: number;
  travellers: number;
  cancellations: number;
  revenue: MoneyAmount[];
  refunds: MoneyAmount[];
}

export interface DashboardTopTour {
  tourId: string | number;
  tourName: string;
  orders: number;
  travellers: number;
  revenue: MoneyAmount[];
}

export interface DashboardUpcomingDeparture {
  departureId: string | number;
  tourId: string | number;
  tourName: string;
  departureDate: string;
  returnDate?: string;
  maxCapacity: number;
  minCapacity: number;
  bookedCount: number;
  availableCount: number;
  paidTravellers: number;
  orders: number;
  nearlyFull: boolean;
  full: boolean;
  lowNumbers: boolean;
  passportsIncomplete: number;
}

export interface DashboardSummaryVO {
  generatedAt: string;
  timezone: string;
  todos: DashboardTodos;
  thisMonth: DashboardMonthSummary;
  lastMonth: DashboardMonthSummary;
  monthly: DashboardMonthSummary[];
  topTours: DashboardTopTour[];
  upcomingDepartures: DashboardUpcomingDeparture[];
}
