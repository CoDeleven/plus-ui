/**
 * Quote page sections approved on 2026-12-21 (holidays#240, website PR holidays#249): themed
 * headline, advisor letter and profile, unique-experience highlights, transport per day, a
 * "Good to know" tip per activity and optional extras. The website shows each section only when
 * its field is filled, so empty values are sent as null / [] and the page looks as before.
 *
 * The backend of 2026-12-19 does not know these fields yet. Its JSON reader ignores unknown fields
 * (spring.jackson.deserialization.fail_on_unknown_properties: false), so saving still works but the
 * sections are dropped. `droppedSections` finds out which ones after a save so the editor can keep
 * them on screen and say so, instead of losing what staff typed.
 */
import type { TmAddOn, TmAdvisor, TmDay, TmHighlight, TmQuoteSections, TmTransportLeg, TmTransportMode } from '@/api/boxhilltravel_manager/tm_proposal/types';

/** Editor model of the version-level sections (the headline lives in the trip form) */
export interface QuoteSectionsModel {
  advisorLetter?: string | null;
  advisor: Partial<TmAdvisor>;
  highlights: Partial<TmHighlight>[];
  addOns: Partial<TmAddOn>[];
}

export const TRANSPORT_MODES: TmTransportMode[] = ['TRAIN', 'FLIGHT', 'CAR', 'BOAT'];

export const QUOTE_LIMITS = {
  headline: 200,
  highlightTitle: 60,
  highlightSummary: 100,
  highlights: 7,
  tip: 200,
  role: 60
};

const text = (value?: string | null) => {
  const t = String(value ?? '').trim();
  return t ? t : null;
};
const wholeOrNull = (value?: number | string | null) => {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : null;
};
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Only digits, country code included: "+1 (617) 251-6434" → "16172516434" */
export const whatsappDigits = (value?: string | null) => {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits || null;
};

export const cleanAdvisor = (advisor?: Partial<TmAdvisor> | null): TmAdvisor | null => {
  const name = text(advisor?.name);
  if (!name) return null;
  return {
    name,
    role: text(advisor?.role),
    yearsExperience: wholeOrNull(advisor?.yearsExperience),
    photoUrl: text(advisor?.photoUrl),
    whatsapp: whatsappDigits(advisor?.whatsapp),
    email: text(advisor?.email),
    userId: advisor?.userId ?? null
  };
};

export const cleanHighlights = (list?: Partial<TmHighlight>[]): TmHighlight[] =>
  (list || [])
    .filter(item => text(item.title))
    .slice(0, QUOTE_LIMITS.highlights)
    .map(item => ({ title: text(item.title)!, summary: text(item.summary), imageUrl: text(item.imageUrl), dayNumber: wholeOrNull(item.dayNumber) }));

export const cleanAddOns = (list?: Partial<TmAddOn>[]): TmAddOn[] =>
  (list || [])
    .filter(item => text(item.title))
    .map(item => ({
      title: text(item.title)!,
      description: text(item.description),
      pricePerPerson: Math.round((Number(item.pricePerPerson) || 0) * 100) / 100,
      dayNumber: wholeOrNull(item.dayNumber),
      durationText: text(item.durationText),
      imageUrl: text(item.imageUrl)
    }));

export const cleanTransport = (list?: Partial<TmTransportLeg>[]): TmTransportLeg[] =>
  (list || [])
    .filter(leg => text(leg.from) || text(leg.to))
    .map(leg => ({
      mode: (TRANSPORT_MODES.includes(leg.mode as TmTransportMode) ? leg.mode : 'TRAIN') as TmTransportMode,
      number: text(leg.number),
      className: text(leg.className),
      from: text(leg.from) || '',
      to: text(leg.to) || '',
      departTime: text(leg.departTime),
      arriveTime: text(leg.arriveTime),
      note: text(leg.note)
    }));

/** Version-level sections in the exact shape of the website's VO */
export const cleanQuoteSections = (form: TmQuoteSections): Required<TmQuoteSections> => ({
  headline: text(form.headline),
  advisorLetter: text(form.advisorLetter),
  advisor: cleanAdvisor(form.advisor),
  highlights: cleanHighlights(form.highlights),
  addOns: cleanAddOns(form.addOns)
});

/** What would make the page wrong; i18n keys */
export const quoteSectionProblems = (form: TmQuoteSections, days: Pick<TmDay, 'dayNumber' | 'transport' | 'activities'>[]): string[] => {
  const problems = new Set<string>();
  if ((text(form.headline) || '').length > QUOTE_LIMITS.headline) problems.add('tmQProblemHeadline');
  const advisor = form.advisor;
  if (advisor && !text(advisor.name) && (text(advisor.role) || text(advisor.email) || text(advisor.whatsapp) || text(advisor.photoUrl))) problems.add('tmQProblemAdvisorName');
  if (advisor?.email && text(advisor.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(advisor.email).trim())) problems.add('tmQProblemAdvisorEmail');
  const highlights = (form.highlights || []).filter(h => text(h.title) || text(h.summary) || text(h.imageUrl));
  if (highlights.some(h => !text(h.title))) problems.add('tmQProblemHighlightTitle');
  if (highlights.some(h => (text(h.title) || '').length > QUOTE_LIMITS.highlightTitle || (text(h.summary) || '').length > QUOTE_LIMITS.highlightSummary)) problems.add('tmQProblemHighlightLength');
  if (highlights.length > QUOTE_LIMITS.highlights) problems.add('tmQProblemHighlightCount');
  const addOns = (form.addOns || []).filter(a => text(a.title) || text(a.description) || Number(a.pricePerPerson));
  if (addOns.some(a => !text(a.title) || !(Number(a.pricePerPerson) > 0))) problems.add('tmQProblemAddOn');
  days.forEach(day => {
    (day.transport || []).forEach(leg => {
      if (!text(leg.from) || !text(leg.to)) problems.add('tmQProblemTransportFromTo');
      if ((leg.departTime && !TIME.test(leg.departTime)) || (leg.arriveTime && !TIME.test(leg.arriveTime))) problems.add('tmQProblemTransportTime');
    });
    if ((day.activities || []).some(act => (text(act.tip) || '').length > QUOTE_LIMITS.tip)) problems.add('tmQProblemTip');
  });
  return [...problems];
};

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export type QuoteSectionKey = 'headline' | 'advisorLetter' | 'advisor' | 'highlights' | 'addOns' | 'transport' | 'tips';

/**
 * Sections whose saved content differs from what was sent: the server did not store them (the
 * backend of 2026-12-19 ignores these fields). Both sides are cleaned first, so null / missing /
 * empty and whitespace differences do not count.
 */
export const droppedSections = (
  sent: Required<TmQuoteSections> & { days: Pick<TmDay, 'transport' | 'activities'>[] },
  received: TmQuoteSections & { days?: Pick<TmDay, 'transport' | 'activities'>[] }
): QuoteSectionKey[] => {
  const got = cleanQuoteSections(received);
  const want = cleanQuoteSections(sent);
  const dropped: QuoteSectionKey[] = (['headline', 'advisorLetter', 'advisor', 'highlights', 'addOns'] as const).filter(key => !same(want[key], got[key]));
  const legs = (days?: Pick<TmDay, 'transport'>[]) => (days || []).map(d => cleanTransport(d.transport));
  if (!same(legs(sent.days), legs(received.days).slice(0, sent.days.length))) dropped.push('transport');
  const tips = (days?: Pick<TmDay, 'activities'>[]) => (days || []).map(d => (d.activities || []).map(a => text(a.tip)));
  if (!same(tips(sent.days), tips(received.days).slice(0, sent.days.length))) dropped.push('tips');
  return dropped;
};

/** Re-applies the sections the server dropped, so what staff typed stays on screen */
export const keepDropped = <F extends TmQuoteSections>(
  form: F,
  days: Array<Pick<TmDay, 'dayNumber' | 'transport' | 'activities'>>,
  sent: Required<TmQuoteSections> & { days: Pick<TmDay, 'dayNumber' | 'transport' | 'activities'>[] },
  dropped: QuoteSectionKey[]
) => {
  const next = { ...form } as F;
  (['headline', 'advisorLetter', 'advisor', 'highlights', 'addOns'] as const).forEach(key => {
    if (dropped.includes(key)) (next as any)[key] = JSON.parse(JSON.stringify(sent[key]));
  });
  days.forEach((day, i) => {
    const source = sent.days[i];
    if (!source) return;
    if (dropped.includes('transport')) day.transport = JSON.parse(JSON.stringify(source.transport || []));
    if (dropped.includes('tips'))
      (day.activities || []).forEach((act, j) => {
        const tip = source.activities?.[j]?.tip;
        if (tip) act.tip = tip;
      });
  });
  return next;
};

/** Same content, ignoring how empty values are written */
export const sameSections = (a: TmQuoteSections, b: TmQuoteSections) => same(cleanQuoteSections(a), cleanQuoteSections(b));
