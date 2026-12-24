/**
 * In-browser mock of the tailor-made enquiry and proposal APIs (#142), dev server only.
 * Switched on with VITE_TAILOR_MADE_MOCK=true (see tmRequest.ts). It follows the rules of the
 * backend branches (feature-tailor-made-step1/step2/cancellation) closely enough to demo the
 * screens: allowed status moves, DRAFT-only edits, send validation, versions, extend, withdraw,
 * staff convert. Data lives in memory and resets on reload.
 */
import { ElMessage } from 'element-plus';
import type { EnquiryListVO, EnquiryNoteVO, EnquiryStatus } from '@/api/boxhilltravel_manager/enquiry/types';
import type { TmDay, TmProposalWithVersionsVO, TmVersionDetailVO } from '@/api/boxhilltravel_manager/tm_proposal/types';
import type { RuoYiAjaxResult } from '@/utils/api-types';
import type { TmRequestConfig } from './tmRequest';
import {
  type MockEnquiry,
  type MockProposal,
  type MockVersion,
  SAMPLE_TOUR_DAYS,
  SAMPLE_TOUR_EXCLUSIONS,
  SAMPLE_TOUR_INCLUSIONS,
  STAFF,
  isoDate,
  isoDateTime,
  seedEnquiries,
  seedNotes,
  seedProposals
} from './mockData';
import { CRM_SEED_FIELDS, seedCrmEnquiries, withFirstReply } from './crmMockData';
import { buildReport, cadenceNextDate, groupMatches } from '@/views/boxhilltravel_manager/enquiry/crm/crm';

const db = {
  // CRM fields (source, campaign, channel, ...) on the old seed rows, plus the CRM sample customers
  enquiries: [...seedEnquiries().map(e => ({ ...e, ...CRM_SEED_FIELDS[e.id] })), ...seedCrmEnquiries()].map(withFirstReply),
  notes: seedNotes(),
  ...seedProposals(),
  seq: 10000
};
const ME = STAFF[0];
const nextId = () => ++db.seq;
const nowText = () => isoDateTime(new Date());
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

class MockError extends Error {}
const fail = (message: string): never => {
  throw new MockError(message);
};

const findEnquiry = (id: unknown) => db.enquiries.find(e => String(e.id) === String(id)) ?? fail('Enquiry not found');
const findProposal = (id: unknown) => db.proposals.find(p => String(p.id) === String(id)) ?? fail('Proposal not found');
const findVersion = (id: unknown) => db.versions.find(v => String(v.id) === String(id)) ?? fail('Proposal version not found');
const draftVersion = (id: unknown) => {
  const version = findVersion(id);
  if (version.status !== 'DRAFT') fail('Only a draft version can be edited');
  return version;
};

const record = (enquiryId: number, noteType: EnquiryNoteVO['noteType'], content: string, statusFrom?: string, statusTo?: string) => {
  db.notes.push({ id: nextId(), enquiryId, noteType, content, statusFrom, statusTo, createBy: ME.userId, createByName: ME.nickName, createTime: nowText() });
};

/* ---------------- enquiries ---------------- */

const latestVersionOf = (proposal: MockProposal) =>
  db.versions.filter(v => v.proposalId === proposal.id).toSorted((a, b) => b.versionNo - a.versionNo)[0];

const toListRow = (e: MockEnquiry): EnquiryListVO => {
  const proposal = db.proposals.filter(p => p.enquiryId === e.id).toSorted((a, b) => b.id - a.id)[0];
  const latest = proposal ? latestVersionOf(proposal) : undefined;
  return {
    ...clone(e),
    latestProposalVersion: latest?.versionNo,
    latestProposalStatus: latest?.status,
    proposalExpiresAt: latest?.validUntil
  };
};

const filterEnquiries = (params: Record<string, any>, ignoreStatus = false) => {
  const statuses = ignoreStatus ? [] : String(params.pipelineStatus || '').split(',').filter(Boolean);
  const keyword = String(params.keyword || '').toLowerCase();
  const today = isoDate(new Date());
  return db.enquiries
    .filter(e => !params.enquiryCategory || e.enquiryCategory === params.enquiryCategory)
    .filter(e => !statuses.length || statuses.includes(e.pipelineStatus || 'NEW'))
    .filter(e => !params.assigneeId || String(e.assigneeId) === String(params.assigneeId === 'me' ? ME.userId : params.assigneeId))
    .filter(e => !keyword || [e.fullName, e.emailAddress, e.phoneNumber, e.message].some(v => String(v || '').toLowerCase().includes(keyword)))
    .filter(e => !params.createTimeFrom || String(e.createTime).slice(0, 10) >= params.createTimeFrom)
    .filter(e => !params.createTimeTo || String(e.createTime).slice(0, 10) <= params.createTimeTo)
    .filter(e => !params.nextFollowUpBefore || (e.nextFollowUp && e.nextFollowUp <= params.nextFollowUpBefore))
    .filter(e => String(params.overdueFollowUp) !== 'true' || (e.nextFollowUp && e.nextFollowUp < today && !['WON', 'LOST'].includes(e.pipelineStatus || '')))
    .toSorted((a, b) => String(b.createTime).localeCompare(String(a.createTime)));
};

const STAFF_SETTABLE: EnquiryStatus[] = ['NEW', 'CONTACTED', 'PROPOSAL_SENT', 'NEGOTIATING', 'ON_HOLD', 'LOST'];

const updateStatus = (id: unknown, body: any) => {
  const enquiry = findEnquiry(id);
  const target = body.status as EnquiryStatus;
  const current = (enquiry.pipelineStatus || 'NEW') as EnquiryStatus;
  if (!STAFF_SETTABLE.includes(target)) fail(`Status ${target} can only be set by the system, not chosen directly`);
  if (current === 'WON' && target !== current) fail("A won enquiry's status cannot be changed");
  if (current === 'LOST' && target !== 'LOST' && target !== 'CONTACTED') fail('A lost enquiry can only be reopened to Contacted');
  if (target === 'LOST') {
    if (!body.lostReason) fail('A lost reason is required');
    if (body.lostReason === 'OTHER' && !String(body.lostNote || '').trim()) fail('A note is required when the lost reason is Other');
    enquiry.lostReason = body.lostReason;
    enquiry.lostNote = body.lostNote;
  } else {
    enquiry.lostReason = undefined;
    enquiry.lostNote = undefined;
  }
  enquiry.pipelineStatus = target;
  record(enquiry.id, 'STATUS', String(body.note || '').trim() || 'Status changed', current, target);
};

const assign = (ids: unknown[], assigneeId: unknown) => {
  const staff = STAFF.find(s => String(s.userId) === String(assigneeId));
  ids.forEach(id => {
    const enquiry = findEnquiry(id);
    enquiry.assigneeId = staff?.userId;
    enquiry.assigneeName = staff?.nickName;
    record(enquiry.id, 'SYSTEM', staff ? `Assigned to ${staff.nickName}` : 'Unassigned');
  });
};

/** POST /enquiry (CRM): a customer added by hand; the first note starts the history */
const createLead = (body: any) => {
  if (!String(body.fullName || '').trim()) fail('Customer name is required');
  if (!body.emailAddress && !body.phoneNumber && !body.chatUrl) fail('An email, a phone number or a chat link is required');
  const staff = STAFF.find(s => String(s.userId) === String(body.assigneeId));
  const { firstNote, receivedDate, ...fields } = clone(body);
  const enquiry: MockEnquiry = {
    ...fields,
    id: nextId(),
    createTime: receivedDate ? `${receivedDate} 09:00:00` : nowText(),
    enquiryCategory: 'TAILOR_MADE',
    pipelineStatus: 'NEW',
    assigneeName: staff?.nickName,
    readStatus: 1,
    followUpCount: 0
  };
  db.enquiries.push(enquiry);
  record(enquiry.id, 'SYSTEM', `Customer added by ${ME.nickName}`);
  // Batch 1: the server sends the first reply by email at once (not WhatsApp)
  if (enquiry.emailAddress) {
    enquiry.autoReplySentAt = nowText();
    record(enquiry.id, 'SYSTEM', 'Automatic first reply sent by email (travel month, group size, budget)');
  }
  if (String(firstNote || '').trim()) record(enquiry.id, 'NOTE', String(firstNote).trim());
  return enquiry.id;
};

/** POST /{id}/follow-ups (batch 1): count the follow-up and move the next date along the cadence */
const logFollowUp = (id: unknown, body: any) => {
  const enquiry = findEnquiry(id);
  if (body.customerReplied) {
    enquiry.followUpCount = 0;
    enquiry.firstContactDate = isoDate(new Date());
    record(enquiry.id, 'NOTE', String(body.note || '').trim() || 'Customer replied; follow-up cadence restarted');
  } else {
    enquiry.followUpCount = Math.min(4, (enquiry.followUpCount || 0) + 1);
    record(enquiry.id, (({ EMAIL: 'EMAIL', WHATSAPP: 'WHATSAPP', PHONE: 'CALL' }) as Record<string, EnquiryNoteVO['noteType']>)[body.channel] || 'NOTE', String(body.note || '').trim() || `Follow-up ${enquiry.followUpCount} of 4 sent`);
  }
  enquiry.lastContactTime = nowText();
  enquiry.firstReplyTime ??= enquiry.lastContactTime;
  enquiry.firstContactDate ??= isoDate(new Date());
  enquiry.nextFollowUp = cadenceNextDate(enquiry);
};

/* ---------------- proposals ---------------- */

const proposalVo = (p: MockProposal): TmProposalWithVersionsVO => ({
  id: p.id,
  proposalNo: p.proposalNo,
  enquiryId: p.enquiryId,
  customerUserId: p.customerUserId,
  title: p.title,
  status: p.status as TmProposalWithVersionsVO['status'],
  currentVersionId: p.currentVersionId,
  acceptedVersionId: p.acceptedVersionId,
  orderId: p.orderId,
  orderNo: p.orderNo,
  createTime: p.createTime,
  // The real API has no link yet (holidays#142, 2026-12-18 request); the mock shows how it would look
  accessToken: p.accessToken,
  versions: db.versions
    .filter(v => v.proposalId === p.id)
    .toSorted((a, b) => b.versionNo - a.versionNo)
    .map(v => ({ id: v.id, versionNo: v.versionNo, status: v.status, sentTime: v.sentTime, validUntil: v.validUntil, totalPrice: v.totalPrice, currency: v.currency }))
});

/**
 * Set localStorage tmMockLegacyBackend = '1' to behave like the backend of 2026-12-19, which
 * ignores the quote page fields (headline, advisor, advisorLetter, highlights, addOns, day
 * transport, activity tip) without an error.
 */
const legacyBackend = () => typeof localStorage !== 'undefined' && localStorage.getItem('tmMockLegacyBackend') === '1';
const QUOTE_HEADER_KEYS = ['headline', 'advisor', 'advisorLetter', 'highlights', 'addOns'];
const stripQuoteFields = (body: any) => {
  if (!legacyBackend()) return body;
  const copy = clone(body);
  QUOTE_HEADER_KEYS.forEach(key => delete copy[key]);
  (copy.days || []).forEach((day: any) => {
    delete day.transport;
    (day.activities || []).forEach((act: any) => delete act.tip);
  });
  return copy;
};

const versionVo = (v: MockVersion): TmVersionDetailVO => ({
  ...stripQuoteFields({ ...clone(v), days: v.days }),
  expired: !!v.validUntil && new Date(v.validUntil.replace(' ', 'T')).getTime() < Date.now()
});

const createProposal = (body: any) => {
  const enquiry = findEnquiry(body.enquiryId);
  if (!String(body.title || '').trim()) fail('Title is required');
  const id = nextId();
  const today = new Date();
  const proposal: MockProposal = {
    id,
    proposalNo: `TM${String(today.getFullYear()).slice(2)}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}${String(id).slice(-4)}`,
    enquiryId: enquiry.id,
    customerUserId: enquiry.customerUserId as number | undefined,
    title: String(body.title).trim(),
    status: 'DRAFT',
    createTime: nowText(),
    accessToken: `demo-token-${id}`
  };
  db.proposals.push(proposal);
  db.versions.push({
    id: nextId(),
    proposalId: id,
    proposalNo: proposal.proposalNo,
    enquiryId: enquiry.id,
    versionNo: 1,
    status: 'DRAFT',
    startDate: enquiry.startDate,
    adults: enquiry.adults ?? 1,
    children: enquiry.children ?? 0,
    currency: 'USD',
    totalPrice: 0,
    nonRefundableAmount: 0,
    cancellationPolicyCode: 'STD-2026-12-10',
    validDays: 14,
    viewCount: 0,
    days: []
  });
  record(enquiry.id, 'SYSTEM', `Proposal ${proposal.proposalNo} created`);
  return id;
};

const updateHeader = (versionId: unknown, rawBody: any) => {
  const body = stripQuoteFields(rawBody);
  const version = draftVersion(versionId);
  if (!body.adults || body.adults < 1) fail('At least one adult is required');
  if (!body.hotelLevel) fail('Hotel level is required');
  if (!(Number(body.totalPrice) >= 0.01)) fail('Total price must be greater than zero');
  const travellers = Number(body.adults) + Number(body.children || 0);
  Object.assign(version, clone(body), {
    children: body.children ?? 0,
    currency: String(body.currency || 'USD').toUpperCase(),
    nonRefundableAmount: Number(body.nonRefundableAmount || 0),
    cancellationPolicyCode: body.cancellationPolicyCode || 'STD-2026-12-10',
    validDays: body.validDays || 14,
    pricePerPerson: travellers > 0 ? Math.round((Number(body.totalPrice) / travellers) * 100) / 100 : undefined
  });
};

const replaceDays = (versionId: unknown, rawBody: any) => {
  const body = stripQuoteFields(rawBody);
  const version = draftVersion(versionId);
  const days: TmDay[] = body?.days || [];
  if (!days.length) fail('At least one day is required');
  days.forEach(day => !String(day.title || '').trim() && fail('Day title is required'));
  version.days = clone(days).map((day, index) => ({ ...day, id: day.id ?? nextId(), sortOrder: index }));
};

const copyFromTour = (versionId: unknown, body: any) => {
  const version = draftVersion(versionId);
  if (!body.tourId) fail('Tour id is required');
  const existing = body.replace ? [] : version.days || [];
  const start = body.startDate || version.startDate;
  const copied = SAMPLE_TOUR_DAYS.map((day, index) => {
    const dayNumber = existing.length + index + 1;
    // A tour itinerary has no transport legs or tips: the real copy-from-tour does not fill them
    const { transport, ...rest } = clone(day);
    return {
      ...rest,
      activities: (rest.activities || []).map(({ tip, ...act }) => act),
      id: nextId(),
      dayNumber,
      dayDate: start ? isoDate(new Date(new Date(`${start}T00:00:00`).getTime() + (dayNumber - 1) * 86400000)) : undefined
    } as TmDay;
  });
  version.days = [...existing, ...copied];
  version.inclusions = [...SAMPLE_TOUR_INCLUSIONS];
  version.exclusions = [...SAMPLE_TOUR_EXCLUSIONS];
  version.basedOnTourId = body.tourId;
};

const newVersion = (proposalId: unknown) => {
  const proposal = findProposal(proposalId);
  const latest = latestVersionOf(proposal) ?? fail('Proposal has no versions');
  if (db.versions.some(v => v.proposalId === proposal.id && v.status === 'DRAFT')) fail('This proposal already has a draft version');
  const copy: MockVersion = {
    ...clone(latest),
    id: nextId(),
    versionNo: latest.versionNo + 1,
    status: 'DRAFT',
    sentTime: undefined,
    validUntil: undefined,
    changeRequest: undefined,
    changeRequestTime: undefined,
    acceptedTime: undefined,
    viewCount: 0,
    firstViewedTime: undefined
  };
  db.versions.push(copy);
  return copy.id;
};

const send = (versionId: unknown) => {
  const version = draftVersion(versionId);
  const proposal = findProposal(version.proposalId);
  const enquiry = findEnquiry(proposal.enquiryId);
  if (!version.days?.length) fail('Add at least one day before sending');
  if (!(Number(version.totalPrice) > 0)) fail('Total price must be greater than zero');
  if (!version.hotelLevel) fail('Hotel level is required before sending');
  if (version.startDate && version.startDate < isoDate(new Date())) fail('Start date must be today or later');
  if (!enquiry.emailAddress && !enquiry.customerUserId) fail('This enquiry has no email address and no linked customer account');
  db.versions.filter(v => v.proposalId === proposal.id && v.status === 'SENT').forEach(v => (v.status = 'SUPERSEDED'));
  const now = new Date();
  version.status = 'SENT';
  version.sentTime = isoDateTime(now);
  version.validUntil = isoDateTime(new Date(now.getTime() + (version.validDays || 14) * 86400000));
  version.depositPerPerson = 500;
  proposal.status = 'SENT';
  proposal.currentVersionId = version.id;
  const from = enquiry.pipelineStatus;
  enquiry.pipelineStatus = 'PROPOSAL_SENT';
  record(enquiry.id, 'SYSTEM', `Proposal ${proposal.proposalNo} version ${version.versionNo} sent`, from, 'PROPOSAL_SENT');
};

const extend = (versionId: unknown, body: any) => {
  const version = findVersion(versionId);
  if (version.status !== 'SENT') fail('Only a sent version can be extended');
  if (!String(body.note || '').trim()) fail('A note is required when extending a proposal');
  const base = version.validUntil ? new Date(version.validUntil.replace(' ', 'T')) : new Date();
  version.validUntil = isoDateTime(new Date(base.getTime() + Number(body.days) * 86400000));
  const proposal = findProposal(version.proposalId);
  record(proposal.enquiryId, 'SYSTEM', `Proposal ${proposal.proposalNo} extended by ${body.days} days: ${body.note}`);
};

const withdraw = (proposalId: unknown, body: any) => {
  const proposal = findProposal(proposalId);
  if (proposal.status === 'ACCEPTED') fail('An accepted proposal cannot be withdrawn');
  if (proposal.status === 'WITHDRAWN') fail('This proposal has already been withdrawn');
  if (!String(body.note || '').trim()) fail('A note is required to withdraw a proposal');
  proposal.status = 'WITHDRAWN';
  record(proposal.enquiryId, 'SYSTEM', `Proposal ${proposal.proposalNo} withdrawn: ${body.note}`);
};

const convert = (versionId: unknown, body: any) => {
  const version = findVersion(versionId);
  const proposal = findProposal(version.proposalId);
  if (proposal.orderId) return { orderId: proposal.orderId, orderNo: proposal.orderNo };
  if (version.status !== 'SENT') fail('Only the current sent version can be accepted');
  if (!String(body.note || '').trim()) fail('A note is required (who accepted, and how)');
  const enquiry = findEnquiry(proposal.enquiryId);
  if (!enquiry.customerUserId) fail(`No customer account found for ${enquiry.emailAddress}. Ask the customer to register first.`);
  version.status = 'ACCEPTED';
  version.acceptedTime = nowText();
  proposal.status = 'ACCEPTED';
  proposal.acceptedVersionId = version.id;
  proposal.orderId = nextId();
  proposal.orderNo = `BH${Date.now().toString().slice(-10)}`;
  const from = enquiry.pipelineStatus;
  enquiry.pipelineStatus = 'ACCEPTED';
  enquiry.orderId = proposal.orderId;
  enquiry.orderNo = proposal.orderNo;
  enquiry.orderStatus = 0;
  record(enquiry.id, 'SYSTEM', `Accepted by staff (${body.paymentPlan}): ${body.note}. Order ${proposal.orderNo} created`, from, 'ACCEPTED');
  return { orderId: proposal.orderId, orderNo: proposal.orderNo };
};

/* ---------------- router ---------------- */

type Handler = (match: RegExpMatchArray, params: Record<string, any>, body: any) => unknown;
const routes: Array<[string, RegExp, Handler]> = [
  ['get', /^\/boxhilltravel_manager\/enquiry\/list$/, (_m, p) => {
    const rows = filterEnquiries(p);
    const pageNum = Number(p.pageNum || 1);
    const pageSize = Number(p.pageSize || 10);
    return { total: rows.length, rows: rows.slice((pageNum - 1) * pageSize, pageNum * pageSize).map(toListRow) };
  }],
  ['get', /^\/boxhilltravel_manager\/enquiry\/summary$/, (_m, p) => {
    const rows = filterEnquiries(p, true);
    const countsByStatus: Record<string, number> = {};
    rows.forEach(e => (countsByStatus[e.pipelineStatus || 'NEW'] = (countsByStatus[e.pipelineStatus || 'NEW'] || 0) + 1));
    return { countsByStatus, total: rows.length };
  }],
  ['get', /^\/boxhilltravel_manager\/enquiry\/staff-options$/, () => clone(STAFF)],
  /* ---- CRM (customer follow-up) ---- */
  ['post', /^\/boxhilltravel_manager\/enquiry\/(\d+)\/follow-ups$/, (m, _p, b) => logFollowUp(m[1], b)],
  ['post', /^\/boxhilltravel_manager\/enquiry$/, (_m, _p, b) => createLead(b)],
  ['get', /^\/boxhilltravel_manager\/enquiry\/report$/, (_m, p) => buildReport(db.enquiries.map(toListRow), String(p.month || ''), '')],
  ['get', /^\/boxhilltravel_manager\/enquiry\/(\d+)\/group-matches$/, m => groupMatches(findEnquiry(m[1]), db.enquiries).slice(0, 20).map(toListRow)],
  ['put', /^\/boxhilltravel_manager\/enquiry\/assign$/, (_m, _p, b) => assign(b.ids || [], b.assigneeId)],
  ['get', /^\/boxhilltravel_manager\/enquiry\/(\d+)$/, m => {
    const enquiry = findEnquiry(m[1]);
    if (!enquiry.readStatus) enquiry.readStatus = 1;
    return {
      ...clone(enquiry),
      notes: db.notes.filter(n => n.enquiryId === enquiry.id).toSorted((a, b) => String(a.createTime).localeCompare(String(b.createTime))),
      proposals: db.proposals.filter(p => p.enquiryId === enquiry.id).toSorted((a, b) => b.id - a.id).map(proposalVo)
    };
  }],
  ['put', /^\/boxhilltravel_manager\/enquiry\/(\d+)\/status$/, (m, _p, b) => updateStatus(m[1], b)],
  ['put', /^\/boxhilltravel_manager\/enquiry\/(\d+)\/assign$/, (m, _p, b) => assign([m[1]], b.assigneeId)],
  ['put', /^\/boxhilltravel_manager\/enquiry\/(\d+)$/, (m, _p, b) => {
    const enquiry = findEnquiry(m[1]);
    Object.assign(enquiry, clone(b));
  }],
  ['post', /^\/boxhilltravel_manager\/enquiry\/(\d+)\/notes$/, (m, _p, b) => {
    const enquiry = findEnquiry(m[1]);
    if (!String(b.content || '').trim()) fail('Note content is required');
    record(enquiry.id, b.noteType || 'NOTE', String(b.content).trim());
    if (b.noteType && b.noteType !== 'NOTE') {
      enquiry.lastContactTime = nowText();
      enquiry.firstReplyTime ??= enquiry.lastContactTime;
    }
  }],
  ['post', /^\/boxhilltravel_manager\/tm-proposal$/, (_m, _p, b) => createProposal(b)],
  ['get', /^\/boxhilltravel_manager\/tm-proposal\/by-enquiry\/(\d+)$/, m =>
    db.proposals.filter(p => String(p.enquiryId) === m[1]).toSorted((a, b) => b.id - a.id).map(proposalVo)],
  ['get', /^\/boxhilltravel_manager\/tm-proposal\/versions\/(\d+)(?:\/preview)?$/, m => versionVo(findVersion(m[1]))],
  ['put', /^\/boxhilltravel_manager\/tm-proposal\/versions\/(\d+)$/, (m, _p, b) => updateHeader(m[1], b)],
  ['put', /^\/boxhilltravel_manager\/tm-proposal\/versions\/(\d+)\/days$/, (m, _p, b) => replaceDays(m[1], b)],
  ['post', /^\/boxhilltravel_manager\/tm-proposal\/versions\/(\d+)\/copy-from-tour$/, (m, _p, b) => copyFromTour(m[1], b)],
  ['post', /^\/boxhilltravel_manager\/tm-proposal\/(\d+)\/versions$/, m => newVersion(m[1])],
  ['post', /^\/boxhilltravel_manager\/tm-proposal\/versions\/(\d+)\/send$/, m => send(m[1])],
  ['put', /^\/boxhilltravel_manager\/tm-proposal\/versions\/(\d+)\/extend$/, (m, _p, b) => extend(m[1], b)],
  ['put', /^\/boxhilltravel_manager\/tm-proposal\/(\d+)\/withdraw$/, (m, _p, b) => withdraw(m[1], b)],
  ['post', /^\/boxhilltravel_manager\/tm-proposal\/versions\/(\d+)\/convert-to-order$/, (m, _p, b) => convert(m[1], b)]
];

export const handleMockRequest = async <T>(config: TmRequestConfig): Promise<RuoYiAjaxResult<T>> => {
  await new Promise(resolve => setTimeout(resolve, 150));
  for (const [method, pattern, handler] of routes) {
    const match = config.method === method ? config.url.match(pattern) : null;
    if (!match) continue;
    try {
      const data = handler(match, config.params || {}, config.data || {}) as T;
      return { code: 200, msg: 'ok (mock)', data: data === undefined ? data : clone(data) };
    } catch (error) {
      const message = error instanceof MockError ? error.message : String(error);
      // Same feedback as the real request helper on a business error
      ElMessage({ message, type: 'error' });
      throw new Error(message, { cause: error });
    }
  }
  ElMessage({ message: `Mock: no handler for ${config.method.toUpperCase()} ${config.url}`, type: 'error' });
  throw new Error('Mock route not found');
};
