/**
 * Order side of tailor-made quotes (staff only): the cost sheet frozen with the accepted version,
 * the "to book" list built from it, and the refund calculator of the 2026-12-21 cancellation rule.
 * Backend shapes: CoDeleven/holidays#251 (cost snapshot, to-book list) and #250 (refund calculation).
 */
import type { CostingDay } from '@/api/boxhilltravel_manager/resource/costing';
import type { CostSheetVO } from '@/api/boxhilltravel_manager/resource/types';

/** GET /boxhilltravel_manager/order/{id}/cost-snapshot (permission boxhilltravel_manager:resource:cost) */
export interface OrderCostSnapshotVO {
  orderId: string | number;
  proposalId: string | number;
  proposalNo: string;
  versionId: string | number;
  versionNo: number;
  /** Hotel level the customer accepted */
  acceptedLevel: string;
  /** Selling price of the accepted option (USD) */
  sellingTotal: number;
  travellers: number;
  /** The accepted version's days, as costed */
  days: CostingDay[];
  /** The saved cost sheet (rates frozen when the quote was costed) */
  sheet: CostSheetVO;
  takenAt: string;
}

export type BookingStatus = 'TO_BOOK' | 'REQUESTED' | 'CONFIRMED';
export type BookingType = 'HOTEL' | 'PACKAGE' | 'GUIDE' | 'VEHICLE' | 'TRANSFER' | 'TRANSPORT' | 'TICKET' | 'EXPERIENCE' | 'RESTAURANT' | 'SERVICE';

/** holidays_order_booking_item: one thing staff must book for the order */
export interface BookingItemVO {
  id?: string | number;
  /** Stable key from the snapshot (same snapshot -> same keys), so statuses survive a rebuild */
  key: string;
  type: BookingType;
  dayNumber: number;
  /** Last day for multi-day items (hotel stays, cruises) */
  toDayNumber?: number;
  dayDate?: string;
  cityName?: string;
  title: string;
  /** "1 room × 2 nights", "2 guests", "1 × 7 seats" */
  detail: string;
  status: BookingStatus;
  supplier?: string;
  /** Booking / confirmation number */
  reference?: string;
  note?: string;
  updateTime?: string;
  updateByName?: string;
}

/** Cancellation bands: from `minDays` days before departure, `percent` is charged */
export interface RefundBand {
  minDays: number;
  percent: number;
}
