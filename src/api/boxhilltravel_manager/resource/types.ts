/**
 * Resource library (hotels, sights, experiences by country and city) used by the tailor-made
 * quote editor. The backend does not exist yet: field names and paths are the ones proposed in the
 * developer issue "[Needs developer] Backend: resource library ..." (CoDeleven/holidays).
 *
 * Every record belongs to a country (holidays_destination level 2) and usually a city (level 3).
 * Cost prices live in their own rows (ResourceCostVO) and are only returned to users with the
 * permission `boxhilltravel_manager:resource:cost`.
 */

export type ResourceType = 'HOTEL' | 'SIGHT' | 'EXPERIENCE';

/** 1 = active (can be picked in the quote editor), 0 = inactive (kept, hidden from the picker) */
export type ResourceStatus = 0 | 1;

/** Fields every library record has */
export interface ResourceBaseVO {
  id: string | number;
  /** English name, shown to customers */
  name: string;
  /** Chinese or local name, staff only (search, booking with suppliers) */
  nameLocal?: string;
  countryId: string | number;
  countryName?: string;
  cityId?: string | number;
  cityName?: string;
  /** OSS ids, comma separated (same as holidays_tour.images) */
  images?: string;
  /** URLs of `images`, in the same order (filled by the server) */
  imageUrls?: string[];
  /** Staff-only note, never copied into a quote */
  internalNote?: string;
  status: ResourceStatus;
  sortOrder?: number;
  /** How many quotes have used this record (filled by the server when a quote is saved) */
  useCount?: number;
  updateTime?: string;
  updateByName?: string;
}

/** holidays_res_hotel_room */
export interface HotelRoomType {
  id?: string | number;
  /** "Deluxe King", "Superior Twin" */
  name: string;
  /** e.g. "1 king bed" */
  bedText?: string;
  maxOccupancy?: number;
  breakfastIncluded?: boolean;
  sortOrder?: number;
}

/** holidays_res_hotel */
export interface HotelVO extends ResourceBaseVO {
  /** dict holidays_hotel_level (MIXED is not used for a single hotel) */
  hotelLevel: string;
  address?: string;
  /** Short intro shown to customers, at most 500 characters */
  intro?: string;
  /** Default for the hotel; a room type can override it */
  breakfastIncluded: boolean;
  website?: string;
  roomTypes?: HotelRoomType[];
}

/** Weekday codes for closed days */
export type Weekday = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

/** holidays_res_sight */
export interface SightVO extends ResourceBaseVO {
  /** Standard description shown to customers */
  description?: string;
  /** "Good to know" line, at most 200 characters */
  tip?: string;
  /** Suggested time on site, free text: "2-3 hours" */
  durationText?: string;
  /** Comma separated weekday codes, e.g. "MON" */
  closedWeekdays?: string;
  /** Free text: "Closed Mondays except public holidays; closed 1-3 Jan" */
  closedNote?: string;
}

/** holidays_res_experience */
export interface ExperienceVO extends ResourceBaseVO {
  description?: string;
  tip?: string;
  durationText?: string;
  /** Optional sale price per person in USD, so it can be offered as an optional extra */
  pricePerPerson?: number;
}

export type ResourceVO = HotelVO | SightVO | ExperienceVO;

/** How a cost row is charged */
export type CostUnit = 'PER_ROOM_NIGHT' | 'PER_PERSON' | 'PER_GROUP';

/**
 * holidays_res_cost: cost price rows of one record (permission boxhilltravel_manager:resource:cost).
 * Hotel: one row per room type and season. Sight: ticket price (adult/child). Experience: per person
 * or per group. Version 1 only stores them; quotes are not calculated from them.
 */
export interface ResourceCostVO {
  id?: string | number;
  /** Hotel only: the room type the price is for */
  roomTypeId?: string | number;
  /** Hotel room type name (filled by the server) */
  roomTypeName?: string;
  /** "Peak season", "Low season", "Weekend", "Standard" */
  label: string;
  /** 'YYYY-MM-DD', both empty = all year */
  dateFrom?: string;
  dateTo?: string;
  unit: CostUnit;
  /** Adult / room price */
  costAdult?: number;
  costChild?: number;
  /** ISO code, default CNY (suppliers are paid locally) */
  currency: string;
  /** Supplier name or booking note */
  supplier?: string;
  note?: string;
}

export interface ResourceQuery {
  pageNum: number;
  pageSize: number;
  /** Name or local name contains */
  keyword?: string;
  /** A country (all its records) or a city (that city's records) */
  destinationId?: string | number;
  status?: ResourceStatus;
  /** Hotels only */
  hotelLevel?: string;
  params?: Record<string, unknown>;
}

/** GET /resource/picker */
export interface PickerQuery {
  type: ResourceType;
  /** The day's city (or a country). Empty = all countries */
  destinationId?: string | number;
  keyword?: string;
  /** AUTO: the city, or its country when the city has nothing. COUNTRY: the whole country. */
  scope?: 'AUTO' | 'COUNTRY';
  limit?: number;
}

export interface PickerResult<T extends ResourceVO = ResourceVO> {
  /** What the rows were matched on */
  matchedBy: 'CITY' | 'COUNTRY' | 'ALL';
  cityId?: string | number;
  cityName?: string;
  countryId?: string | number;
  countryName?: string;
  rows: T[];
}
