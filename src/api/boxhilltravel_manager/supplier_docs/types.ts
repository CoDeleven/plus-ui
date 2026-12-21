/**
 * Supplier booking documents, generated from the order (accepted cost sheet, to-book list, trip
 * details, final confirmation), never retyped. Each document shows only what that supplier needs
 * and never the customer's selling price. Backend: holidays developer issue "staff-created orders,
 * offline payments, order source and supplier booking documents".
 */

export type DocType = 'HOTEL' | 'VEHICLE' | 'GUIDE' | 'RESTAURANT' | 'TICKETS' | 'ARRIVALS' | 'WELCOME_SIGN';
export type DocStatus = 'NOT_SENT' | 'SENT' | 'CONFIRMED';
export type DocLanguage = 'zh' | 'en' | 'vi';

export interface SupplierContactVO {
  supplierName?: string;
  name?: string;
  phone?: string;
  wechat?: string;
  whatsapp?: string;
  email?: string;
}

/** What staff did with one document (saved per order; the content itself is generated) */
export interface SupplierDocStateVO {
  key: string;
  status: DocStatus;
  confirmationNo?: string;
  /** Chosen language (default from the supplier, else the country) */
  language?: DocLanguage;
  /** Show the supplier's own agreed price on the document */
  showPrice?: boolean;
  /** Fingerprint of the data the document was sent with: a change means "needs resending" */
  sentFingerprint?: string;
  sentAt?: string;
  sentByName?: string;
  confirmedAt?: string;
  /** Set by the backend when trip details the document uses changed after it was sent */
  needsResend?: boolean;
  note?: string;
}

/** A block of a rendered document */
export type DocBlock =
  | { kind: 'fields'; title?: string; rows: Array<[string, string]> }
  | { kind: 'table'; title?: string; head: string[]; body: string[][] }
  | { kind: 'list'; title?: string; items: string[] }
  | { kind: 'sign'; lines: string[] };

export interface SupplierDoc {
  key: string;
  type: DocType;
  /** Who it is for (library entry name or the document name) */
  supplierLabel: string;
  contact: SupplierContactVO;
  /** Default language: the supplier's, else zh for China and en elsewhere */
  defaultLanguage: DocLanguage;
  /** To-book items this document books (status and confirmation number flow back to them) */
  bookingKeys: string[];
  /** Day range, for sorting and display */
  dayNumber: number;
  /** Changes when guests, flights, rooms or dates the document uses change */
  fingerprint: string;
  /** Whether an agreed supplier price can be shown (cost permission and a priced line) */
  hasPrice: boolean;
}

export interface RenderedDoc {
  title: string;
  blocks: DocBlock[];
}

/** One line of the guide expense report: planned (cost sheet) and actual spend */
export interface ExpenseLineVO {
  key: string;
  label: string;
  category: string;
  planned: number;
  actual?: number;
  note?: string;
}

export interface GuideExpenseReportVO {
  orderId: string | number;
  lines: ExpenseLineVO[];
  /** Extra spend not on the cost sheet (taxi, parking, tips…) */
  extras: Array<{ label: string; actual: number; note?: string }>;
  guideName?: string;
  submittedAt?: string;
  updateTime?: string;
  updateByName?: string;
}
