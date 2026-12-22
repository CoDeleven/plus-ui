/**
 * Admin tailor-made proposal API (#142 Step 2): /boxhilltravel_manager/tm-proposal
 * Permissions: boxhilltravel_manager:tm_proposal:add | query | edit | send | convert
 */
import type {
  TmConvertForm,
  TmConvertResultVO,
  TmCopyFromTourForm,
  TmCreateForm,
  TmDay,
  TmExtendForm,
  TmProposalWithVersionsVO,
  TmSendForm,
  TmVersionDetailVO,
  TmVersionHeaderForm,
  TmWithdrawForm
} from './types';
import type { AxiosPromise } from '@/utils/api-types';
import { tmRequest } from '../tailor_made_mock/tmRequest';

const BASE = '/boxhilltravel_manager/tm-proposal';

/** Creates the proposal and its version 1 (DRAFT); returns the proposal id */
export const createProposal = (data: TmCreateForm): AxiosPromise<string | number> => tmRequest({ url: BASE, method: 'post', data });

export const listProposalsByEnquiry = (enquiryId: string | number): AxiosPromise<TmProposalWithVersionsVO[]> =>
  tmRequest({ url: `${BASE}/by-enquiry/${enquiryId}`, method: 'get' });

export const getProposalVersion = (versionId: string | number): AxiosPromise<TmVersionDetailVO> =>
  tmRequest({ url: `${BASE}/versions/${versionId}`, method: 'get' });

/** What the customer sees (today the backend returns the same VO as getProposalVersion) */
export const previewProposalVersion = (versionId: string | number): AxiosPromise<TmVersionDetailVO> =>
  tmRequest({ url: `${BASE}/versions/${versionId}/preview`, method: 'get' });

export const updateProposalVersion = (versionId: string | number, data: TmVersionHeaderForm): AxiosPromise<void> =>
  tmRequest({ url: `${BASE}/versions/${versionId}`, method: 'put', data });

/** Replaces the whole day list of a DRAFT version (at least one day) */
export const replaceProposalDays = (versionId: string | number, days: TmDay[]): AxiosPromise<void> =>
  tmRequest({ url: `${BASE}/versions/${versionId}/days`, method: 'put', data: { days } });

export const copyProposalDaysFromTour = (versionId: string | number, data: TmCopyFromTourForm): AxiosPromise<void> =>
  tmRequest({ url: `${BASE}/versions/${versionId}/copy-from-tour`, method: 'post', data });

/** New DRAFT version copied from the latest one; returns the new version id */
export const createProposalVersion = (proposalId: string | number): AxiosPromise<string | number> =>
  tmRequest({ url: `${BASE}/${proposalId}/versions`, method: 'post' });

export const sendProposalVersion = (versionId: string | number, data: TmSendForm): AxiosPromise<void> =>
  tmRequest({ url: `${BASE}/versions/${versionId}/send`, method: 'post', data });

export const extendProposalVersion = (versionId: string | number, data: TmExtendForm): AxiosPromise<void> =>
  tmRequest({ url: `${BASE}/versions/${versionId}/extend`, method: 'put', data });

export const withdrawProposal = (proposalId: string | number, data: TmWithdrawForm): AxiosPromise<void> =>
  tmRequest({ url: `${BASE}/${proposalId}/withdraw`, method: 'put', data });

/** Staff-side accept (the customer accepted by phone or WhatsApp) */
export const convertProposalToOrder = (versionId: string | number, data: TmConvertForm): AxiosPromise<TmConvertResultVO> =>
  tmRequest({ url: `${BASE}/versions/${versionId}/convert-to-order`, method: 'post', data });
