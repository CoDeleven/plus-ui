import { describe, expect, it } from 'vitest';
import { cleanQuoteSections, cleanTransport, droppedSections, keepDropped, quoteSectionProblems, whatsappDigits } from '../quoteSections';

describe('cleanQuoteSections (exact shapes of holidays#240)', () => {
  it('sends empty sections as null / [] so the page looks as before', () => {
    expect(cleanQuoteSections({ headline: '  ', advisorLetter: '', advisor: { role: 'x' }, highlights: [{ title: '' }], addOns: [] })).toEqual({
      headline: null,
      advisorLetter: null,
      advisor: null,
      highlights: [],
      addOns: []
    });
  });
  it('trims, keeps 7 highlights at most, and writes WhatsApp as digits', () => {
    const out = cleanQuoteSections({
      headline: ' A Graduation Journey ',
      advisor: { name: 'Grace Liu', role: 'China travel advisor', yearsExperience: 12, whatsapp: '+1 (617) 251-6434', email: 'info@example.com' },
      highlights: Array.from({ length: 9 }, (_, i) => ({ title: `H${i}`, summary: '', dayNumber: i + 1 })),
      addOns: [{ title: 'Night cruise', pricePerPerson: 45.005, dayNumber: 9, durationText: 'About 1 hour' }]
    });
    expect(out.headline).toBe('A Graduation Journey');
    expect(out.advisor).toEqual({ name: 'Grace Liu', role: 'China travel advisor', yearsExperience: 12, photoUrl: null, whatsapp: '16172516434', email: 'info@example.com', userId: null });
    expect(out.highlights).toHaveLength(7);
    expect(out.highlights[0]).toEqual({ title: 'H0', summary: null, imageUrl: null, dayNumber: 1 });
    expect(out.addOns).toEqual([{ title: 'Night cruise', description: null, pricePerPerson: 45.01, dayNumber: 9, durationText: 'About 1 hour', imageUrl: null }]);
  });
  it('cleans transport legs', () => {
    expect(cleanTransport([{ mode: 'TRAIN', number: 'G87', from: 'Beijing West', to: "Xi'an North", departTime: '14:00', arriveTime: '18:24' }, { from: '', to: '' } as any])).toEqual([
      { mode: 'TRAIN', number: 'G87', className: null, from: 'Beijing West', to: "Xi'an North", departTime: '14:00', arriveTime: '18:24', note: null }
    ]);
    expect(whatsappDigits('')).toBeNull();
  });
});

describe('quoteSectionProblems', () => {
  it('lists what would break the page', () => {
    const problems = quoteSectionProblems(
      { headline: 'x'.repeat(201), advisor: { email: 'bad' }, highlights: [{ summary: 'no title' }], addOns: [{ title: 'Cruise' }] },
      [{ dayNumber: 1, transport: [{ mode: 'TRAIN', from: 'A', to: '', departTime: '25:00' }], activities: [{ title: 'a', tip: 'y'.repeat(201) }] }]
    );
    expect(problems).toEqual(
      expect.arrayContaining(['tmQProblemHeadline', 'tmQProblemAdvisorName', 'tmQProblemAdvisorEmail', 'tmQProblemHighlightTitle', 'tmQProblemAddOn', 'tmQProblemTransportFromTo', 'tmQProblemTransportTime', 'tmQProblemTip'])
    );
  });
  it('passes empty and complete sections', () => {
    expect(quoteSectionProblems({}, [])).toEqual([]);
    expect(
      quoteSectionProblems({ headline: 'H', advisor: { name: 'Grace', email: 'a@b.co' }, highlights: [{ title: 'T' }], addOns: [{ title: 'C', pricePerPerson: 45 }] }, [
        { dayNumber: 1, transport: [{ mode: 'TRAIN', from: 'A', to: 'B', departTime: '09:30' }], activities: [{ title: 'a', tip: 'ok' }] }
      ])
    ).toEqual([]);
  });
});

describe('droppedSections / keepDropped (backend that ignores the new fields)', () => {
  const sent = {
    ...cleanQuoteSections({ headline: 'H', advisorLetter: 'Dear …', highlights: [{ title: 'T' }], addOns: [] }),
    days: [{ dayNumber: 1, transport: [{ mode: 'TRAIN' as const, from: 'A', to: 'B' }], activities: [{ title: 'a', tip: 'tip' }] }]
  };
  it('names the sections that came back empty', () => {
    expect(droppedSections(sent, { days: [{ activities: [{ title: 'a' }] }] })).toEqual(['headline', 'advisorLetter', 'highlights', 'transport', 'tips']);
    expect(droppedSections(sent, { ...sent })).toEqual([]);
  });
  it('puts them back on screen', () => {
    const days = [{ dayNumber: 1, activities: [{ title: 'a' }] as any[] }] as any[];
    const kept = keepDropped({}, days, sent, ['headline', 'highlights', 'transport', 'tips']);
    expect(kept.headline).toBe('H');
    expect(kept.highlights).toEqual(sent.highlights);
    expect(days[0].transport).toEqual(sent.days[0].transport);
    expect(days[0].activities[0].tip).toBe('tip');
  });
});
