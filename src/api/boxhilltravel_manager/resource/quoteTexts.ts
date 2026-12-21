/**
 * Includes / Not included / Notes generated from what the cost sheet priced (staff edit them
 * afterwards), and the rows of the one-page overview. Customer-facing text only: names, counts and
 * group subtotals, never a line's unit price or a cost price.
 */
import { GROUP_OF, GROUP_ORDER, changesCity, costedMeals, dayPlace, dayRanges, dayTransport, linesForLevel, packageCoverage, transportDays, type CostingInput, type Translate, plainT } from './costing';
import type { CostGroup, CostLine, CostingSnapshot, PriceOption, QuoteTexts } from './types';

const unique = (items: string[]) => [...new Set(items.filter(Boolean))];

/** Lunch / dinner counts of the plan, including meals on board a package */
export const mealCounts = (input: CostingInput, snap: CostingSnapshot) => {
  const coverage = packageCoverage(input.days, snap);
  let lunches = 0;
  let dinners = 0;
  input.days.forEach(day => {
    if (coverage.get(day.dayNumber)?.meals) {
      lunches += 1;
      dinners += 1;
      return;
    }
    let values: unknown[] = [];
    try {
      values = JSON.parse(day.meals || '[]');
    } catch {
      values = String(day.meals || '').split(',');
    }
    values.forEach(v => (String(v).trim() === '2' ? (lunches += 1) : String(v).trim() === '3' ? (dinners += 1) : undefined));
  });
  return { lunches, dinners, costed: input.days.reduce((n, day) => n + costedMeals(day.meals), 0) };
};

export const generateTexts = (input: CostingInput, lines: CostLine[], snap: CostingSnapshot, t: Translate = plainT): QuoteTexts => {
  const levels = input.inputs.levels?.length ? input.inputs.levels : [''];
  const own = linesForLevel(lines, levels[0], levels);
  const of = (category: CostLine['category']) => own.filter(line => line.category === category);
  const includes: string[] = [];
  const excludes: string[] = [];
  const notes: string[] = [];
  const travellers = Math.max(1, Number(input.inputs.travellers) || 1);
  const nights = Math.max(0, input.days.length - 1);
  const coverage = packageCoverage(input.days, snap);
  const hotelNights = nights - [...coverage.keys()].filter(n => n < input.days.length).length;

  if (of('HOTEL').length && hotelNights > 0) includes.push(t('ciHotels', { nights: hotelNights }));
  input.days.forEach(day =>
    (day.activities || [])
      .filter(act => act.resourceType === 'PACKAGE')
      .forEach(act => {
        const pkg = snap.resources.find(r => r.type === 'PACKAGE' && String(r.record.id) === String(act.resourceId))?.record;
        includes.push(t(pkg?.coversMeals ? 'ciPackageMeals' : 'ciPackage', { name: pkg?.name || act.title || '-', nights: pkg?.nights || 1, cabin: pkg?.cabinText || '' }));
      })
  );
  if (of('TRANSFER').length) includes.push(t('ciTransfers'));
  // In-city transport per day: car, public transport (fares included, or paid locally), on foot
  const byMode = transportDays(input.days, input.inputs);
  const hasHire = of('VEHICLE').some(line => line.key.startsWith('VEHICLE:') && !/^VEHICLE:(OT|KM|TIP):/.test(line.key));
  if (hasHire) includes.push(byMode.PUBLIC.length || byMode.NONE.length ? t('ciCarDays', { days: dayRanges(byMode.CAR) }) : t('ciCar'));
  const cardOfDay = (n: number) => {
    const day = input.days.find(d => d.dayNumber === n);
    const place = day ? dayPlace(day) : undefined;
    return place === undefined ? undefined : snap.rateCards[String(snap.cityCountry[String(place)] ?? place)];
  };
  const publicDays = input.days.filter(day => !input.inputs.days?.[String(day.dayNumber)]?.transferOnly && dayTransport(day, input.inputs) === 'PUBLIC').map(d => d.dayNumber);
  const paidLocally = publicDays.filter(n => cardOfDay(n)?.rules.publicTransportPaidByGuests);
  const included = publicDays.filter(n => !paidLocally.includes(n));
  if (included.length) includes.push(t(input.inputs.withGuide ? 'ciPublicIncluded' : 'ciPublicIncludedNoGuide', { days: dayRanges(included) }));
  if (paidLocally.length) excludes.push(t('ciPublicPaidLocally', { days: dayRanges(paidLocally) }));
  if (byMode.NONE.length) notes.push(t('ciNoCarDays', { days: dayRanges(byMode.NONE) }));
  if (of('GUIDE').length) includes.push(input.inputs.otherLanguageGuide ? t('ciGuideOther') : t('ciGuide'));
  of('TRANSPORT').forEach(line => includes.push(t('ciLeg', { leg: line.label })));
  const modeOf = (line: CostLine) => snap.resources.find(r => r.type === 'TRANSPORT' && String(r.record.id) === String(line.source?.id))?.record.mode;
  if (of('TRANSPORT').some(line => modeOf(line) === 'FLIGHT')) includes.push(t('ciFlightBaggage'));
  const sights = unique(of('TICKET').map(line => line.label.replace(/^[^:：]*[:：]\s*/, '').replace(/\s*[（(].*$/, '')));
  if (sights.length) includes.push(t('ciEntrance', { names: sights.join(', ') }));
  const experiences = unique(of('EXPERIENCE').map(line => line.label.replace(/\s*[（(].*$/, '')));
  if (experiences.length) includes.push(t('ciExperiences', { names: experiences.join(', ') }));
  const meals = mealCounts(input, snap);
  if (meals.lunches && meals.dinners) includes.push(t('ciMeals', { lunches: meals.lunches, dinners: meals.dinners }));
  else if (meals.lunches) includes.push(t('ciLunches', { n: meals.lunches }));
  else if (meals.dinners) includes.push(t('ciDinners', { n: meals.dinners }));
  includes.push(t('ciBreakfast'));

  excludes.push(t('ciNoIntlFlights'));
  excludes.push(t('ciNoMealsOther'));
  excludes.push(t('ciNoDrinks'));
  excludes.push(t('ciNoInsurance'));
  excludes.push(of('VEHICLE').some(line => line.key.startsWith('VEHICLE:TIP')) ? t('ciNoGuideTips') : t('ciNoTips'));
  excludes.push(t('ciNoOptional'));
  if (!(Number(input.inputs.singleSupplement) > 0)) excludes.push(t('ciNoSingle'));

  notes.push(t('ciNoteGuests', { n: travellers, rooms: input.inputs.rooms }));
  if (levels.length > 1) notes.push(t('ciNoteLevels'));
  if (coverage.size) notes.push(t('ciNotePackage'));
  if (input.days.some(changesCity)) notes.push(t('ciNoteSubject'));
  return { includes: unique(includes), excludes: unique(excludes), notes: unique(notes) };
};

/** One row of the overview: a customer-visible group, how many days / nights, what is in it, subtotal per level */
export interface OverviewRow {
  group: CostGroup;
  days?: number;
  details: string;
  totals: Record<string, number>;
}

export const overviewRows = (
  lines: CostLine[],
  levels: string[],
  options: PriceOption[],
  input: CostingInput,
  snap: CostingSnapshot,
  /** Customer wording for groups whose line labels are internal (car, guide, transfers, meals, other) */
  generic: Partial<Record<CostGroup, string>> = {}
): OverviewRow[] => {
  const primary = linesForLevel(lines, levels[0], levels);
  const covered = packageCoverage(input.days, snap).size;
  const daysOf: Partial<Record<CostGroup, number>> = {
    ACCOMMODATION: Math.max(0, input.days.length - 1 - covered),
    PACKAGE: covered || undefined,
    CAR: input.days.length,
    GUIDE: input.days.length
  };
  return GROUP_ORDER.map(group => {
    const groupLines = primary.filter(line => GROUP_OF[line.category] === group);
    const totals: Record<string, number> = {};
    options.forEach(option => (totals[option.level] = option.groups.find(g => g.group === group)?.total || 0));
    const details =
      generic[group] ??
      unique(groupLines.map(line => line.label.replace(/^[^:：]*[:：]\s*/, '').replace(/\s*[（(][^)）]*[)）]\s*$/, '')))
        .slice(0, 5)
        .join(' · ');
    return { group, days: groupLines.length ? daysOf[group] : undefined, details, totals };
  }).filter(row => Object.values(row.totals).some(v => v > 0));
};

/** Places of the plan in order, for the overview title line */
export const routeText = (input: CostingInput, snap: CostingSnapshot) =>
  unique(input.days.map(day => snap.placeNames[String(dayPlace(day))] || '')).join(' – ');
