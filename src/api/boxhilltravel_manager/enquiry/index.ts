/**
 * Admin enquiry pipeline API (#142 Step 1): /boxhilltravel_manager/enquiry
 * Permissions: boxhilltravel_manager:enquiry:list | query | edit | assign | convert
 */
import type {
  EnquiryAssignForm,
  EnquiryCreateForm,
  EnquiryFollowUpForm,
  EnquiryDetailVO,
  EnquiryListVO,
  EnquiryNoteForm,
  EnquiryQuery,
  EnquiryReportVO,
  EnquiryStatusForm,
  EnquirySummaryVO,
  EnquiryUpdateForm,
  StaffOptionVO
} from './types';
import type { PageResult } from '@/api/types';
import type { AxiosPromise } from '@/utils/api-types';
import { tmRequest } from '../tailor_made_mock/tmRequest';

const BASE = '/boxhilltravel_manager/enquiry';

/** Drops empty filters so the backend does not get `assigneeId=` or `pipelineStatus=` */
const cleanQuery = (query?: Partial<EnquiryQuery>) =>
  Object.fromEntries(Object.entries(query || {}).filter(([, value]) => value !== undefined && value !== null && value !== '' && value !== false));

export const listEnquiry = (query: EnquiryQuery): AxiosPromise<PageResult<EnquiryListVO>> =>
  tmRequest({ url: `${BASE}/list`, method: 'get', params: cleanQuery(query) });

/** Counts per status under the same filters (the status filter itself is ignored by the backend) */
export const getEnquirySummary = (query?: Partial<EnquiryQuery>): AxiosPromise<EnquirySummaryVO> => {
  const { pageNum, pageSize, ...rest } = query || {};
  return tmRequest({ url: `${BASE}/summary`, method: 'get', params: cleanQuery(rest) });
};

export const getEnquiry = (id: string | number): AxiosPromise<EnquiryDetailVO> => tmRequest({ url: `${BASE}/${id}`, method: 'get' });

export const updateEnquiryStatus = (id: string | number, data: EnquiryStatusForm): AxiosPromise<void> =>
  tmRequest({ url: `${BASE}/${id}/status`, method: 'put', data });

export const assignEnquiry = (id: string | number, assigneeId?: string | number): AxiosPromise<void> =>
  tmRequest({ url: `${BASE}/${id}/assign`, method: 'put', data: { assigneeId } satisfies EnquiryAssignForm });

export const bulkAssignEnquiry = (data: EnquiryAssignForm): AxiosPromise<void> => tmRequest({ url: `${BASE}/assign`, method: 'put', data });

export const updateEnquiry = (id: string | number, data: EnquiryUpdateForm): AxiosPromise<void> => tmRequest({ url: `${BASE}/${id}`, method: 'put', data });

export const addEnquiryNote = (id: string | number, data: EnquiryNoteForm): AxiosPromise<void> =>
  tmRequest({ url: `${BASE}/${id}/notes`, method: 'post', data });

export const listEnquiryStaffOptions = (): AxiosPromise<StaffOptionVO[]> => tmRequest({ url: `${BASE}/staff-options`, method: 'get' });

/* ---------- customer follow-up (CRM); backend: see the CRM developer issue ---------- */

/** Add a customer by hand (WhatsApp, email, Messenger, Meta form); returns the new id */
export const createEnquiry = (data: EnquiryCreateForm): AxiosPromise<string | number> => tmRequest({ url: BASE, method: 'post', data });

/** Leads received in the month, with quotes, won, lost and revenue by source/campaign and by rep */
export const getEnquiryReport = (month: string): AxiosPromise<EnquiryReportVO> => tmRequest({ url: `${BASE}/report`, method: 'get', params: { month } });

/** Other open customers for the same tour and travel month (group matching) */
export const getEnquiryGroupMatches = (id: string | number): AxiosPromise<EnquiryListVO[]> => tmRequest({ url: `${BASE}/${id}/group-matches`, method: 'get' });

/** Log a cadence follow-up (day 1, 3, 7, 14); the server sets the next follow-up date */
export const logEnquiryFollowUp = (id: string | number, data: EnquiryFollowUpForm): AxiosPromise<void> =>
  tmRequest({ url: `${BASE}/${id}/follow-ups`, method: 'post', data });
