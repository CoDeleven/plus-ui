import { describe, it, expect } from 'vitest';
import { buildCostLines, costRowFor, defaultInputs, priceOptions } from '@/api/boxhilltravel_manager/resource/costing';
import type { CostingSnapshot, ResourceCostVO } from '@/api/boxhilltravel_manager/resource/types';
// Fictional amounts; no supplier prices.
const rates: ResourceCostVO[] = [{ kind: 'CABIN', label: 'Demo spring', dateFrom: '2027-04-01', dateTo: '2027-04-30', unit: 'PER_PERSON', costAdult: 17, singleCost: 23, currency: 'USD', source: 'Fictional fixture', checkedOn: '2026-12-22' }];
const run = (date = '2027-04-02', status = 'CONFIRMED', single = false, direction = 'DOWNSTREAM', costs = rates) => {
  const inputs = { ...defaultInputs(single ? 1 : 2, []), levels: ['DEMO'], cruisePlans: { '1:9': { direction, nights: 3 } } };
  const snap = { resources: [{ type: 'PACKAGE', record: { id: 9, name: 'Fictional ship', nights: 3, cruiseDirection: 'DOWNSTREAM', sailings: [{ date: '2027-04-02', status }] }, costs }], rateCards: {}, cityCountry: {}, places: [] } as unknown as CostingSnapshot;
  const lines = buildCostLines({ days: [{ dayNumber: 1, dayDate: date, activities: [{ resourceType: 'PACKAGE', resourceId: 9 }] }], inputs }, snap);
  return { inputs, lines, line: lines.find(l => l.category === 'PACKAGE')! };
};
describe('cruise date validation', () => {
  it('prices confirmed sailing and displays provenance', () => { const { line } = run(); expect(line.unitRate).toBe(17); expect(line.blocking).toBe(false); expect(line.basis).toContain('Fictional fixture'); });
  it('uses the published single total', () => expect(run(undefined, undefined, true).line.unitRate).toBe(23));
  it.each(['BLOCKED', 'ON_REQUEST'])('blocks %s sailings', status => { const r = run(undefined, status); expect(r.line.blocking).toBe(true); expect(priceOptions(r.lines, r.inputs)).toEqual([]); });
  it('blocks dates absent from sailing list', () => expect(run('2027-04-03').line.blocking).toBe(true));
  it('blocks wrong direction', () => expect(run(undefined, undefined, false, 'UPSTREAM').line.blocking).toBe(true));
  it('does not fall back to all-year cruise price', () => expect(run(undefined, undefined, false, undefined, [{ ...rates[0], dateFrom: undefined, dateTo: undefined }]).line.blocking).toBe(true));
  it('requires a single rule', () => expect(run(undefined, undefined, true, undefined, [{ ...rates[0], singleCost: undefined }]).line.blocking).toBe(true));
  it('never chooses an expired general row', () => expect(costRowFor(rates, 'CABIN', '2028-01-01')).toBeUndefined());
  it('rejects overlapping prices', () => expect(run(undefined, undefined, false, undefined, [...rates, { ...rates[0] }]).line.blocking).toBe(true));
});
