/**
 * Tailor-made enquiry pipeline (#142 Step 1). Field names follow the backend branch
 * RuoYi-Vue-Plus `feature-tailor-made-step1` (EnquiryController, EnquiryBo, EnquiryListVo, EnquiryDetailVo).
 */
import type { TmProposalWithVersionsVO } from '@/api/boxhilltravel_manager/tm_proposal/types';

/**
 * Customer follow-up (CRM) fields, see the developer issue "Backend: customer follow-up (CRM) on
 * Enquiries + one-time import of the lead sheet". Optional until the backend returns them.
 */
export interface EnquiryCrmFields {
  /** WEBSITE, META_LEAD_FORM, META_AD, WHATSAPP, EMAIL, REFERRAL, REPEAT, OTHER, UNKNOWN */
  leadSource?: string;
  /** Ad campaign name, e.g. "Beijing & Shanghai" */
  campaign?: string;
  /** Link to the conversation (Meta Business inbox, WhatsApp, Gmail thread); staff only */
  chatUrl?: string;
  firstContactDate?: string;
  quoteSentDate?: string;
  /** Free text quote summary from before quotes were made in the admin */
  quotedPriceText?: string;
  /** Always USD. Filled by the server from the order when the deposit is paid (other currencies at the day rate, original in a note); staff may correct it */
  finalPriceUsd?: number;
  confirmedDepartureDate?: string;
  openToGroup?: boolean;
  groupCode?: string;
  tripRequirements?: string;
  /** LEAD_SHEET_2026_12 for imported rows */
  importBatch?: string;
}

/** EnquiryPipelineStatus (Java enum). ACCEPTED and WON are set by the system only. */
/** NEGOTIATING is new with the CRM issue (owner's step between Quote sent and Deposit paid). */
export type EnquiryStatus = 'NEW' | 'CONTACTED' | 'PROPOSAL_SENT' | 'NEGOTIATING' | 'ACCEPTED' | 'WON' | 'ON_HOLD' | 'LOST';
export type EnquiryCategory = 'GENERAL' | 'TAILOR_MADE';
export type EnquiryNoteType = 'NOTE' | 'CALL' | 'EMAIL' | 'WHATSAPP' | 'STATUS' | 'SYSTEM';

/** GET /list query (EnquiryBo + PageQuery) */
export interface EnquiryQuery {
  pageNum: number;
  pageSize: number;
  enquiryCategory?: EnquiryCategory | '';
  /** Several statuses allowed; sent as a comma list */
  pipelineStatus?: string;
  /** A user id, or "me" */
  assigneeId?: string;
  customerUserId?: string | number;
  keyword?: string;
  createTimeFrom?: string;
  createTimeTo?: string;
  nextFollowUpBefore?: string;
  overdueFollowUp?: boolean;
}

/** EnquiryListVo */
export interface EnquiryListVO extends EnquiryCrmFields {
  id: string | number;
  createTime?: string;
  enquiryCategory?: EnquiryCategory;
  pipelineStatus?: EnquiryStatus;
  fullName?: string;
  emailAddress?: string;
  phoneNumber?: string;
  replyChannel?: string;
  destination?: string;
  tourId?: string | number;
  tourName?: string;
  travelWhen?: string;
  adults?: number;
  children?: number;
  assigneeId?: string | number;
  assigneeName?: string;
  lastContactTime?: string;
  nextFollowUp?: string;
  latestProposalVersion?: number;
  latestProposalStatus?: string;
  proposalExpiresAt?: string;
  orderId?: string | number;
  orderNo?: string;
  lostReason?: string;
  readStatus?: number;
}

/** HolidaysEnquiryNoteVo */
export interface EnquiryNoteVO {
  id: string | number;
  enquiryId: string | number;
  noteType: EnquiryNoteType;
  content: string;
  statusFrom?: string;
  statusTo?: string;
  createBy?: string | number;
  createByName?: string;
  createTime?: string;
}

/** EnquiryDetailVo */
export interface EnquiryDetailVO extends Omit<EnquiryListVO, 'latestProposalVersion' | 'latestProposalStatus' | 'proposalExpiresAt' | 'readStatus'> {
  message?: string;
  enquiryType?: string;
  startDate?: string;
  budgetPerPerson?: string;
  sourcePage?: string;
  customerUserId?: string | number;
  customerName?: string;
  customerEmail?: string;
  lostNote?: string;
  /** Order status int (0 pending … 5 refunded) */
  orderStatus?: number;
  notes?: EnquiryNoteVO[];
  proposals?: TmProposalWithVersionsVO[];
}

/** EnquirySummaryVo */
export interface EnquirySummaryVO {
  countsByStatus: Partial<Record<EnquiryStatus, number>>;
  total: number;
}

/** PUT /{id}/status (EnquiryStatusBo) */
export interface EnquiryStatusForm {
  status: EnquiryStatus;
  lostReason?: string;
  lostNote?: string;
  note?: string;
}

/** PUT /{id}/assign and PUT /assign (EnquiryAssignBo) */
export interface EnquiryAssignForm {
  ids?: Array<string | number>;
  assigneeId?: string | number;
}

/** PUT /{id} (EnquiryUpdateBo) */
export interface EnquiryUpdateForm extends Omit<EnquiryCrmFields, 'importBatch'> {
  destination?: string;
  tourId?: string | number;
  travelWhen?: string;
  startDate?: string;
  adults?: number;
  children?: number;
  budgetPerPerson?: string;
  replyChannel?: string;
  nextFollowUp?: string;
  customerUserId?: string | number;
}

/** POST /{id}/notes (EnquiryNoteBo): staff can add these four types only */
export interface EnquiryNoteForm {
  noteType: 'NOTE' | 'CALL' | 'EMAIL' | 'WHATSAPP';
  content: string;
}

/** GET /staff-options (StaffOptionVo) */
export interface StaffOptionVO {
  userId: string | number;
  nickName: string;
}

/** POST /enquiry (CRM): a customer who wrote by WhatsApp, email, Messenger or a Meta form */
export interface EnquiryCreateForm extends Omit<EnquiryCrmFields, 'importBatch' | 'finalPriceUsd'> {
  fullName: string;
  emailAddress?: string;
  phoneNumber?: string;
  replyChannel?: string;
  destination?: string;
  tourId?: string | number;
  travelWhen?: string;
  startDate?: string;
  adults?: number;
  children?: number;
  assigneeId?: string | number;
  nextFollowUp?: string;
  /** Received date when it is not today ('YYYY-MM-DD') */
  receivedDate?: string;
  /** Becomes the first entry of the notes history */
  firstNote?: string;
}

/** GET /enquiry/report?month=YYYY-MM (CRM) */
export interface EnquiryReportLineVO {
  key: string;
  leads: number;
  quotes: number;
  won: number;
  lost: number;
  revenueUsd: number;
  conversion: number;
}
export interface EnquiryReportVO {
  month: string;
  totals: EnquiryReportLineVO;
  bySource: EnquiryReportLineVO[];
  byRep: EnquiryReportLineVO[];
}
