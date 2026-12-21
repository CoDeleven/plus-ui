/**
 * Turns a library record into the text a quote stores. A quote keeps a COPY: staff can change it
 * for this customer, and later edits in the library never change quotes already written.
 * `resourceType` + `resourceId` only say where the copy came from (for "used in N quotes").
 *
 * The shapes match the quote page fields agreed in holidays#240 (2026-12-21): day activities with
 * `tip`, `version.highlights[]` and `version.addOns[]`.
 */
import type { TmDayActivity } from '@/api/boxhilltravel_manager/tm_proposal/types';
import type { ExperienceVO, HotelVO, PackageVO, ResourceType, ResourceVO, RestaurantVO, SightVO, TransportVO } from '@/api/boxhilltravel_manager/resource/types';
import { TYPE_META } from './config';

/** Where a copy came from. Flat keys so the Java side only adds two fields per class. */
export interface ResourceSource {
  resourceType?: ResourceType;
  resourceId?: string | number;
}

/** A day activity as stored in holidays_tm_proposal_day.activities (new keys: tip, imageUrl, resourceType, resourceId) */
export interface PickedActivity extends TmDayActivity, ResourceSource {
  tip?: string;
  imageUrl?: string;
}

/** The hotel fields of a day */
export interface PickedHotel {
  hotelName: string;
  hotelLevel?: string;
  /** holidays_tm_proposal_day.hotel_resource_id */
  hotelResourceId: string | number;
}

/** version.highlights[] (holidays#240) */
export interface PickedHighlight extends ResourceSource {
  title: string;
  summary?: string;
  imageUrl?: string;
  dayNumber?: number;
}

/** version.addOns[] (holidays#240) */
export interface PickedAddOn extends ResourceSource {
  title: string;
  description?: string;
  pricePerPerson?: number;
  dayNumber?: number;
  durationText?: string;
  imageUrl?: string;
}

export const TYPE_ICON = (type: ResourceType): string => TYPE_META[type].activityIcon;

/** Limits of the quote page fields */
export const LIMITS = { highlightTitle: 60, highlightSummary: 100, tip: 200 };

const clip = (text: string | undefined, max: number): string | undefined => {
  const value = String(text || '').trim();
  if (!value) return undefined;
  return value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`;
};

/** First sentence, for one-line summaries */
const firstSentence = (text?: string) => String(text || '').trim().split(/(?<=[.!?])\s/)[0];

export const firstImage = (row: Pick<ResourceVO, 'imageUrls'>): string | undefined => row.imageUrls?.find(Boolean);

/** First OSS id of the record's pictures (for the day picture, which is an image-upload field) */
export const firstOssId = (row: Pick<ResourceVO, 'images'>): string | undefined =>
  String(row.images || '')
    .split(',')
    .map(v => v.trim())
    .find(Boolean);

const sourceOf = (type: ResourceType, row: ResourceVO): ResourceSource => ({ resourceType: type, resourceId: row.id });

export type DayActivityType = 'SIGHT' | 'EXPERIENCE' | 'RESTAURANT' | 'PACKAGE';

export const toDayActivity = (type: DayActivityType, row: SightVO | ExperienceVO | RestaurantVO | PackageVO): PickedActivity => ({
  title: row.name,
  subtitle: (row as SightVO).durationText || (row as RestaurantVO).cuisine || (row as PackageVO).cabinText || undefined,
  description: row.description || undefined,
  tip: clip(row.tip, LIMITS.tip),
  icon: TYPE_ICON(type),
  imageUrl: firstImage(row),
  ...sourceOf(type, row)
});

export const toDayHotel = (hotel: HotelVO): PickedHotel => ({
  hotelName: hotel.name,
  hotelLevel: hotel.hotelLevel || undefined,
  hotelResourceId: hotel.id
});

export const toHighlight = (type: ResourceType, row: ResourceVO, dayNumber?: number): PickedHighlight => {
  const text = (row as SightVO).description || (row as HotelVO).intro;
  return {
    title: clip(row.name, LIMITS.highlightTitle) as string,
    summary: clip(firstSentence(text), LIMITS.highlightSummary),
    imageUrl: firstImage(row),
    dayNumber,
    ...sourceOf(type, row)
  };
};

export const toAddOn = (row: ExperienceVO, dayNumber?: number): PickedAddOn => ({
  title: row.name,
  description: row.description || undefined,
  pricePerPerson: row.pricePerPerson ?? undefined,
  dayNumber,
  durationText: row.durationText || undefined,
  imageUrl: firstImage(row),
  ...sourceOf('EXPERIENCE', row)
});

/**
 * "Save to library" from a hand-typed activity: a new library record with the same text. The day's
 * city (or country) is the place; the user checks it in the form before saving.
 */
export const activityToResource = (
  activity: PickedActivity,
  place: { countryId?: string | number; cityId?: string | number }
): Partial<SightVO & ExperienceVO> => ({
  name: activity.title?.trim(),
  description: activity.description || undefined,
  tip: activity.tip || undefined,
  durationText: activity.subtitle || undefined,
  countryId: place.countryId,
  cityId: place.cityId,
  status: 1
});

/** "Save to library" from a hand-typed hotel name */
export const hotelToResource = (
  day: { hotelName?: string; hotelLevel?: string },
  place: { countryId?: string | number; cityId?: string | number }
): Partial<HotelVO> => ({
  name: day.hotelName?.trim(),
  hotelLevel: day.hotelLevel && day.hotelLevel !== 'MIXED' ? day.hotelLevel : undefined,
  breakfastIncluded: true,
  countryId: place.countryId,
  cityId: place.cityId,
  status: 1,
  roomTypes: []
});

/** version.days[].transport[] (holidays#240) from a library leg; times are left for staff */
export interface PickedTransportLeg extends ResourceSource {
  mode: 'TRAIN' | 'FLIGHT' | 'CAR' | 'BOAT';
  number?: string;
  className?: string;
  from: string;
  to: string;
  departTime?: string;
  arriveTime?: string;
  note?: string;
}

/** The quote page knows TRAIN, FLIGHT, CAR and BOAT; a bus leg is shown as CAR */
export const toTransportLeg = (leg: TransportVO): PickedTransportLeg => ({
  mode: leg.mode === 'BUS' ? 'CAR' : leg.mode,
  number: leg.typicalNumber || undefined,
  className: leg.className || undefined,
  from: leg.cityName || '',
  to: leg.toCityName || '',
  note: leg.mode === 'BUS' ? 'Coach' : undefined,
  ...sourceOf('TRANSPORT', leg)
});
