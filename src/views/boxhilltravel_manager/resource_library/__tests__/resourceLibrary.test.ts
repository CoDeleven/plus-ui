import { describe, expect, it } from 'vitest';
import { closedOn, dedupeKey, findDuplicate, normalizeName, parseWeekdays, pickFrom, stringifyWeekdays } from '@/api/boxhilltravel_manager/resource/rules';
import type { ExperienceVO, HotelVO, SightVO } from '@/api/boxhilltravel_manager/resource/types';
import { activityToResource, firstOssId, hotelToResource, toAddOn, toDayActivity, toDayHotel, toHighlight } from '../snapshot';

const sight = (over: Partial<SightVO>): SightVO => ({ id: 1, name: 'X', countryId: 101, status: 1, ...over }) as SightVO;

describe('dedupe (same city + same name)', () => {
  it('ignores case, spaces and punctuation', () => {
    expect(normalizeName('  Forbidden City (Palace Museum) ')).toBe('forbidden city palace museum');
    expect(dedupeKey({ name: 'Forbidden  City – Palace Museum', countryId: 101, cityId: 2101 })).toBe(dedupeKey({ name: 'forbidden city (palace museum)', countryId: 101, cityId: 2101 }));
  });
  it('treats the same name in another city as different', () => {
    const rows = [sight({ id: 1, name: 'Old Town Walk', cityId: 2101 })];
    expect(findDuplicate(rows, { name: 'old town walk', countryId: 101, cityId: 2102 })).toBeUndefined();
    expect(findDuplicate(rows, { name: 'old town walk', countryId: 101, cityId: 2101 })?.id).toBe(1);
  });
  it('does not flag the record itself when it is edited', () => {
    const rows = [sight({ id: 1, name: 'Yu Garden', cityId: 2103 })];
    expect(findDuplicate(rows, { id: 1, name: 'Yu Garden', countryId: 101, cityId: 2103 })).toBeUndefined();
  });
  it('uses the country when there is no city', () => {
    expect(dedupeKey({ name: 'Rail pass', countryId: 102 })).toBe('country:102|rail pass');
  });
});

describe('closed weekdays', () => {
  it('parses, sorts and drops unknown codes', () => {
    expect(parseWeekdays('sun, MON,xyz')).toEqual(['MON', 'SUN']);
    expect(stringifyWeekdays(['SUN', 'MON'])).toBe('MON,SUN');
  });
  it('knows the weekday of a date', () => {
    expect(closedOn('MON', '2026-12-21')).toBe(true); // a Monday
    expect(closedOn('MON', '2026-12-22')).toBe(false);
    expect(closedOn('MON', undefined)).toBe(false);
  });
});

describe('picker: city first, then country', () => {
  const rows = [
    sight({ id: 1, name: 'Forbidden City', cityId: 2101, useCount: 5 }),
    sight({ id: 2, name: 'Temple of Heaven', cityId: 2101, useCount: 9 }),
    sight({ id: 3, name: 'Terracotta Warriors', cityId: 2102 }),
    sight({ id: 4, name: 'Great Wall (any section)' }),
    sight({ id: 5, name: 'Closed museum', cityId: 2101, status: 0 }),
    sight({ id: 6, name: 'Fushimi Inari', countryId: 102, cityId: 2002 })
  ];
  const beijing = { level: 3, parentId: 101 };
  it('shows only active records of the city, most used first', () => {
    const result = pickFrom(rows, { destinationId: 2101 }, beijing);
    expect(result.matchedBy).toBe('CITY');
    expect(result.rows.map(r => r.id)).toEqual([2, 1]);
  });
  it('falls back to the country when the city has nothing', () => {
    const result = pickFrom(rows, { destinationId: 2104 }, { level: 3, parentId: 101 });
    expect(result.matchedBy).toBe('COUNTRY');
    expect(result.rows.map(r => r.id).toSorted()).toEqual([1, 2, 3, 4]);
  });
  it('falls back to the country when the keyword finds nothing in the city', () => {
    const result = pickFrom(rows, { destinationId: 2101, keyword: 'terracotta' }, beijing);
    expect(result.matchedBy).toBe('COUNTRY');
    expect(result.rows.map(r => r.id)).toEqual([3]);
  });
  it('shows the whole country on request, the city first', () => {
    const result = pickFrom(rows, { destinationId: 2101, scope: 'COUNTRY' }, beijing);
    expect(result.rows.slice(0, 2).map(r => r.id)).toEqual([2, 1]);
    expect(result.rows).toHaveLength(4);
  });
  it('shows everything without a destination', () => {
    expect(pickFrom(rows, {}).rows).toHaveLength(5);
  });
});

describe('snapshot: the quote keeps a copy', () => {
  const forbidden = sight({
    id: 401,
    name: 'Forbidden City',
    description: 'Home to 24 emperors. Walk the great halls.',
    tip: 'Bring your passport.',
    durationText: '3-4 hours',
    images: '9011,9012',
    imageUrls: ['https://static.example/a.webp', 'https://static.example/b.webp']
  });
  it('copies a sight into a day activity with its source', () => {
    expect(toDayActivity('SIGHT', forbidden)).toEqual({
      title: 'Forbidden City',
      subtitle: '3-4 hours',
      description: 'Home to 24 emperors. Walk the great halls.',
      tip: 'Bring your passport.',
      icon: 'fa fa-landmark',
      imageUrl: 'https://static.example/a.webp',
      resourceType: 'SIGHT',
      resourceId: 401
    });
  });
  it('is a copy: changing it does not change the library record', () => {
    const copy = toDayActivity('SIGHT', forbidden);
    copy.description = 'Changed for this customer';
    expect(forbidden.description).toBe('Home to 24 emperors. Walk the great halls.');
  });
  it('fills the hotel fields of a day', () => {
    const hotel = { id: 301, name: 'Courtyard Garden Hotel', hotelLevel: 'SUPERIOR_4', countryId: 101, status: 1, breakfastIncluded: true } as HotelVO;
    expect(toDayHotel(hotel)).toEqual({ hotelName: 'Courtyard Garden Hotel', hotelLevel: 'SUPERIOR_4', hotelResourceId: 301 });
  });
  it('makes highlights within the quote page limits', () => {
    const long = sight({ id: 9, name: 'A'.repeat(80), description: `${'B'.repeat(150)}. Second sentence.` });
    const highlight = toHighlight('SIGHT', long, 3);
    expect(highlight.title).toHaveLength(60);
    expect(highlight.summary?.length).toBeLessThanOrEqual(100);
    expect(highlight.dayNumber).toBe(3);
    expect(toHighlight('SIGHT', forbidden).summary).toBe('Home to 24 emperors.');
  });
  it('makes an optional extra from an experience with its USD price', () => {
    const exp = { id: 504, name: 'Huangpu River night cruise', pricePerPerson: 45, durationText: 'About 1 hour', countryId: 101, status: 1 } as ExperienceVO;
    expect(toAddOn(exp, 9)).toEqual({ title: 'Huangpu River night cruise', description: undefined, pricePerPerson: 45, dayNumber: 9, durationText: 'About 1 hour', imageUrl: undefined, resourceType: 'EXPERIENCE', resourceId: 504 });
  });
  it('turns hand-typed text into a new library record', () => {
    expect(activityToResource({ title: ' Night market ', description: 'Street food', subtitle: '2 hours' }, { countryId: 101, cityId: 2102 })).toMatchObject({
      name: 'Night market',
      description: 'Street food',
      durationText: '2 hours',
      countryId: 101,
      cityId: 2102,
      status: 1
    });
    expect(hotelToResource({ hotelName: 'Lake Hotel', hotelLevel: 'MIXED' }, { countryId: 101 }).hotelLevel).toBeUndefined();
  });
  it('takes the first OSS id for the day picture', () => {
    expect(firstOssId(forbidden)).toBe('9011');
    expect(firstOssId(sight({ images: '' }))).toBeUndefined();
  });
});
