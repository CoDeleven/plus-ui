/**
 * Tailor-made proposals (#142 Step 2). Field names follow the backend branch
 * RuoYi-Vue-Plus `feature-tailor-made-step2` / `feature-tailor-made-cancellation`
 * (TmProposalController and its BOs/VOs).
 */

/** holidays_tm_proposal.status */
export type TmProposalStatus = 'DRAFT' | 'SENT' | 'CHANGES_REQUESTED' | 'ACCEPTED' | 'EXPIRED' | 'WITHDRAWN';
/** holidays_tm_proposal_version.status; a version is editable only while DRAFT */
export type TmVersionStatus = 'DRAFT' | 'SENT' | 'SUPERSEDED' | 'CHANGES_REQUESTED' | 'ACCEPTED' | 'EXPIRED';

/** TmProposalVersionSummaryVo */
export interface TmVersionSummaryVO {
  id: string | number;
  versionNo: number;
  status: TmVersionStatus;
  sentTime?: string;
  validUntil?: string;
  totalPrice?: number;
  currency?: string;
}

/** TmProposalWithVersionsVo (GET /by-enquiry/{enquiryId}) */
export interface TmProposalWithVersionsVO {
  id: string | number;
  proposalNo: string;
  enquiryId: string | number;
  customerUserId?: string | number;
  title: string;
  status: TmProposalStatus;
  currentVersionId?: string | number;
  acceptedVersionId?: string | number;
  orderId?: string | number;
  orderNo?: string;
  createTime?: string;
  versions: TmVersionSummaryVO[];
  /** Not in the API yet (holidays#142 comment of 2026-12-18): shown when the backend returns it */
  accessToken?: string;
  proposalUrl?: string;
}

/** TmProposalDayActivity */
export interface TmDayActivity {
  title: string;
  subtitle?: string;
  description?: string;
  icon?: string;
  /** "Good to know" under the visit, ≤ 200 (quote page, holidays#240 2026-12-21; not in the API yet) */
  tip?: string | null;
}

/* ---- Quote page sections approved 2026-12-21 (holidays#240, website PR holidays#249). Exact shapes the website reads. ---- */

export type TmTransportMode = 'TRAIN' | 'FLIGHT' | 'CAR' | 'BOAT';

/** days[].transport[] */
export interface TmTransportLeg {
  mode: TmTransportMode;
  number?: string | null;
  className?: string | null;
  from: string;
  to: string;
  /** "HH:mm", local time */
  departTime?: string | null;
  arriveTime?: string | null;
  note?: string | null;
}

/** version.highlights[]: unique experiences, the page shows at most 7 */
export interface TmHighlight {
  title: string;
  summary?: string | null;
  imageUrl?: string | null;
  dayNumber?: number | null;
}

/** version.addOns[]: optional extras, USD per person, never added to the total or the deposit */
export interface TmAddOn {
  title: string;
  description?: string | null;
  pricePerPerson: number;
  dayNumber?: number | null;
  durationText?: string | null;
  imageUrl?: string | null;
}

/** advisor (top level on the customer VO) */
export interface TmAdvisor {
  name: string;
  role?: string | null;
  yearsExperience?: number | null;
  photoUrl?: string | null;
  /** digits only, with country code */
  whatsapp?: string | null;
  email?: string | null;
  /** Staff user the profile was picked from (admin side only) */
  userId?: string | number | null;
}

/** The quote page fields kept on a version */
export interface TmQuoteSections {
  headline?: string | null;
  advisorLetter?: string | null;
  advisor?: TmAdvisor | null;
  highlights?: TmHighlight[];
  addOns?: TmAddOn[];
}

/** HolidaysTmProposalDayVo / TmProposalDayBo */
export interface TmDay {
  id?: string | number;
  dayNumber: number;
  dayDate?: string;
  title: string;
  description?: string;
  fromDestinationId?: string | number;
  toDestinationId?: string | number;
  /** Same format as holidays_tour_itinerary.meals: JSON list of `dining` dict values */
  meals?: string;
  hotelName?: string;
  hotelLevel?: string;
  activities?: TmDayActivity[];
  /** Transport legs of the day (quote page; not in the API yet) */
  transport?: TmTransportLeg[];
  /** OSS id(s) from the image upload, or a URL */
  imageUrl?: string;
  sortOrder?: number;
}

/** TmProposalNonRefundableItem / TmProposalItemBo */
export interface TmNonRefundableItem {
  label: string;
  amount?: number;
}

/** TmProposalVersionDetailVo (GET /versions/{id} and GET /versions/{id}/preview) */
export interface TmVersionDetailVO extends TmQuoteSections {
  id: string | number;
  proposalId: string | number;
  proposalNo?: string;
  enquiryId?: string | number;
  versionNo: number;
  status: TmVersionStatus;
  basedOnTourId?: string | number;
  startDate?: string;
  endDate?: string;
  nights?: number;
  adults?: number;
  children?: number;
  hotelLevel?: string;
  hotelNotes?: string;
  roomArrangement?: string;
  introText?: string;
  inclusions?: string[];
  exclusions?: string[];
  currency?: string;
  totalPrice?: number;
  pricePerPerson?: number;
  nonRefundableAmount?: number;
  nonRefundableItems?: TmNonRefundableItem[];
  depositPerPerson?: number;
  cancellationPolicyCode?: string;
  validDays?: number;
  sentTime?: string;
  validUntil?: string;
  expired?: boolean;
  customerMessage?: string;
  internalNote?: string;
  changeRequest?: string;
  changeRequestTime?: string;
  acceptedTime?: string;
  acceptedByUserId?: string | number;
  termsVersion?: string;
  viewCount?: number;
  firstViewedTime?: string;
  days?: TmDay[];
}

/** POST / (CreateProposalBo) */
export interface TmCreateForm {
  enquiryId: string | number;
  title: string;
}

/** PUT /versions/{id} (TmProposalVersionHeaderBo). The title is not part of it (set on create only). */
export interface TmVersionHeaderForm extends TmQuoteSections {
  basedOnTourId?: string | number;
  startDate?: string;
  endDate?: string;
  nights?: number;
  adults: number;
  children?: number;
  hotelLevel: string;
  hotelNotes?: string;
  roomArrangement?: string;
  introText?: string;
  inclusions?: string[];
  exclusions?: string[];
  currency?: string;
  totalPrice: number;
  nonRefundableAmount?: number;
  nonRefundableItems?: TmNonRefundableItem[];
  cancellationPolicyCode?: string;
  validDays?: number;
  customerMessage?: string;
  internalNote?: string;
}

/** POST /versions/{id}/copy-from-tour (CopyFromTourBo) */
export interface TmCopyFromTourForm {
  tourId: string | number;
  startDate?: string;
  replace: boolean;
}

/** POST /versions/{id}/send (SendProposalBo) */
export interface TmSendForm {
  sendEmail: boolean;
  message?: string;
}

/** PUT /versions/{id}/extend (ExtendProposalBo) */
export interface TmExtendForm {
  days: number;
  note: string;
}

/** PUT /{proposalId}/withdraw (WithdrawProposalBo) */
export interface TmWithdrawForm {
  note: string;
}

/** POST /versions/{id}/convert-to-order (StaffConvertProposalBo) */
export interface TmConvertForm {
  paymentPlan: 'FULL' | 'DEPOSIT';
  note: string;
}

/** ConvertToOrderResultVo */
export interface TmConvertResultVO {
  orderId: string | number;
  orderNo: string;
}
