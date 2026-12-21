/**
 * Resource library used by the tailor-made quote editor: hotels, sights, experiences, restaurants,
 * vehicles, guides, intercity transport and other services, by country and city, plus a rate card
 * per country and a cost sheet per proposal version. The backend does not exist yet: field names
 * and paths are the ones in the developer issue CoDeleven/holidays#251.
 *
 * Every record belongs to a country (holidays_destination level 2) and usually a city (level 3).
 * Cost prices live in their own rows (ResourceCostVO) and are only returned to users with the
 * permission `boxhilltravel_manager:resource:cost`.
 */

export type ResourceType = 'HOTEL' | 'SIGHT' | 'EXPERIENCE' | 'RESTAURANT' | 'VEHICLE' | 'GUIDE' | 'TRANSPORT' | 'SERVICE';

/** 1 = active (can be picked in the quote editor), 0 = inactive (kept, hidden from the picker) */
export type ResourceStatus = 0 | 1;

/** Fields every library record has */
export interface ResourceBaseVO {
  id: string | number;
  /** English name, shown to customers */
  name: string;
  /** Chinese or local name, staff only (search, booking with suppliers); never shown to customers */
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
  /** IMPORT = created by the pre-fill job: hidden until someone checks it and adds a picture */
  origin?: 'MANUAL' | 'IMPORT';
  /** True for imported records nobody has checked yet */
  needsReview?: boolean;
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
  /** dict holidays_hotel_type: BOUTIQUE, RYOKAN, RESORT, ... */
  hotelType?: string;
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
  /** Optional sale price per person in USD: the default when offered as an optional extra (editable per quote) */
  pricePerPerson?: number;
}

export type MealType = 'LUNCH' | 'DINNER';

/** holidays_res_restaurant: a named restaurant; plain group meals use the rate card */
export interface RestaurantVO extends ResourceBaseVO {
  /** "Peking duck", "Sichuan hotpot" */
  cuisine?: string;
  /** Comma separated MealType codes the restaurant is used for */
  mealTypes?: string;
  address?: string;
  description?: string;
  tip?: string;
}

/** holidays_res_vehicle: a supplier vehicle with driver for a country or city */
export interface VehicleVO extends ResourceBaseVO {
  /** Rate card vehicle class code it prices, e.g. VEHICLE_7 */
  vehicleClass?: string;
  /** Passenger seats */
  seats?: number;
  /** Most guests it is used for (with guide and luggage) */
  maxGuests?: number;
  /** "Buick GL8 or similar" */
  modelText?: string;
  luggageText?: string;
  /** Hours a day included before overtime */
  hoursIncluded?: number;
  description?: string;
}

/** holidays_res_guide: a guide rate (or a named guide) for a country or city */
export interface GuideVO extends ResourceBaseVO {
  /** Comma separated language codes: EN, ZH, FR, DE, ES, ... */
  languages?: string;
  hoursIncluded?: number;
  /** Short intro; shown to customers only when the quote shows the guide */
  description?: string;
}

export type TransportMode = 'TRAIN' | 'FLIGHT' | 'BUS' | 'BOAT' | 'CAR';

/** holidays_res_transport: one intercity leg; `cityId` = from, `toCityId` = to */
export interface TransportVO extends ResourceBaseVO {
  toCityId?: string | number;
  toCityName?: string;
  mode: TransportMode;
  /** "Second class", "Economy" */
  className?: string;
  /** Typical train or flight number, e.g. G87 */
  typicalNumber?: string;
  durationText?: string;
  /** Driving distance in km (rules: intercity transport and guide accommodation above the rate card limit) */
  distanceKm?: number;
  description?: string;
}

export type ServiceCategory = 'VISA' | 'INSURANCE' | 'SIM' | 'PORTERAGE' | 'TIPS' | 'SHOW' | 'CRUISE' | 'OTHER';
export type ServiceUnit = 'PER_PERSON' | 'PER_GROUP' | 'PER_DAY' | 'PER_ITEM';

/** holidays_res_service: anything else (visa help, insurance, SIM, porterage, tips, ...) */
export interface ServiceVO extends ResourceBaseVO {
  category: ServiceCategory;
  unit: ServiceUnit;
  /** Optional USD sale price per unit (default, editable per quote) */
  pricePerUnit?: number;
  description?: string;
}

export type ResourceVO = HotelVO | SightVO | ExperienceVO | RestaurantVO | VehicleVO | GuideVO | TransportVO | ServiceVO;
/** All fields of all types (forms work on this) */
export type AnyResource = Partial<HotelVO & SightVO & ExperienceVO & RestaurantVO & VehicleVO & GuideVO & TransportVO & ServiceVO>;

/** How a cost row is charged */
export type CostUnit = 'PER_ROOM_NIGHT' | 'PER_PERSON' | 'PER_GROUP' | 'PER_DAY' | 'PER_HOUR' | 'PER_TRANSFER' | 'PER_NIGHT' | 'PER_MEAL' | 'PER_ITEM';

/**
 * What a cost row is for, so the cost sheet can find it:
 * HOTEL ROOM; SIGHT TICKET (peak adult); EXPERIENCE/SERVICE PRICE; RESTAURANT MEAL;
 * VEHICLE DAY / OVERTIME / TRANSFER; GUIDE DAY / OVERTIME / ACCOMMODATION / MEAL_ALLOWANCE / NO_VEHICLE;
 * TRANSPORT FARE.
 */
export type CostKind =
  | 'ROOM'
  | 'TICKET'
  | 'PRICE'
  | 'MEAL'
  | 'DAY'
  | 'OVERTIME'
  | 'TRANSFER'
  | 'ACCOMMODATION'
  | 'MEAL_ALLOWANCE'
  | 'NO_VEHICLE'
  | 'FARE';

/**
 * holidays_res_cost: cost price rows of one record (permission boxhilltravel_manager:resource:cost).
 */
export interface ResourceCostVO {
  id?: string | number;
  kind: CostKind;
  /** Hotel only: the room type the price is for */
  roomTypeId?: string | number;
  /** Hotel room type name (filled by the server) */
  roomTypeName?: string;
  /** "Peak season", "Standard", "Lunch" */
  label: string;
  /** 'YYYY-MM-DD', both empty = all year */
  dateFrom?: string;
  dateTo?: string;
  unit: CostUnit;
  /** Adult / room / vehicle price */
  costAdult?: number;
  costChild?: number;
  /** ISO code, default USD; other currencies are converted with the rate card */
  currency: string;
  supplier?: string;
  /** Where the price comes from (official site URL, supplier contract) */
  source?: string;
  /** 'YYYY-MM-DD' the price was last checked */
  checkedOn?: string;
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
  /** Imported records still to check */
  needsReview?: boolean;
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

/* ---------------- Rate card (one per country) ---------------- */

/** What a rounding step applies to */
export type RoundingKey = 'ACCOMMODATION' | 'MEAL' | 'VEHICLE' | 'GUIDE' | 'TRANSPORT' | 'PUBLIC_TRANSPORT' | 'HOURLY' | 'TICKET' | 'OTHER';

/** Default unit rates, per city group, in USD */
export type RateKey =
  | 'MEAL_PP'
  | 'HOTEL_STANDARD_3'
  | 'HOTEL_SUPERIOR_4'
  | 'HOTEL_DELUXE_5'
  | 'VEHICLE_OVERTIME_HOUR'
  | 'GUIDE_DAY'
  | 'GUIDE_OVERTIME_HOUR'
  | 'GUIDE_ACCOMMODATION_NIGHT'
  | 'GUIDE_MEAL_ALLOWANCE'
  | 'PUBLIC_TRANSPORT_PP_DAY'
  | 'GUIDE_NO_VEHICLE_DAY'
  /** One key per vehicle class: VEHICLE_<code> */
  | `VEHICLE_${string}`;

export interface CityGroup {
  /** "A", "B" */
  code: string;
  name?: string;
  /** Destination ids of the cities in the group (empty for the default group) */
  cityIds: Array<string | number>;
  /** Names of `cityIds` (filled by the server) */
  cityNames?: string[];
  /** The group of every city not listed elsewhere */
  isDefault?: boolean;
}

export interface VehicleClass {
  /** Code used in rate keys: "5" -> VEHICLE_5 */
  code: string;
  /** "5 seats" */
  label: string;
  /** Largest group (guests) it is used for */
  maxGuests: number;
}

/** A period with a suggested holiday surcharge (Chinese New Year, Golden Week, ...) */
export interface HolidayPeriod {
  name: string;
  dateFrom: string;
  dateTo: string;
  /** Suggested holiday surcharge in % of the price after margin */
  surchargePct: number;
}

export interface RateCardRules {
  /** Rounding step in USD per kind; converted prices are rounded UP to it */
  steps: Partial<Record<RoundingKey, number>>;
  /** Minimum ticket price in USD */
  ticketMinimum?: number;
  /** Children and seniors pay the adult ticket price */
  childrenPayAdultTickets?: boolean;
  /** Flight cost = full economy fare x this factor */
  flightFareFactor?: number;
  vehicleHoursPerDay?: number;
  guideHoursPerDay?: number;
  /** Guide accommodation only on multi-city trips with driving distance above this */
  guideAccommodationMinKm?: number;
  /** Guide meal allowance per day (only when the whole tour has no meals) */
  guideMealsPerDay?: number;
  /** Intercity transport only when the driving distance is above this */
  intercityMinKm?: number;
}

/** holidays_res_rate_card (+ its groups, rates, vehicle classes and holiday periods) */
export interface RateCardVO {
  id?: string | number;
  countryId: string | number;
  countryName?: string;
  /** Local currency of the suppliers, e.g. CNY */
  currency: string;
  /** Exchange rates as "local units per 1 USD", e.g. { CNY: <rate> } */
  exchangeRates: Record<string, number>;
  rules: RateCardRules;
  cityGroups: CityGroup[];
  vehicleClasses: VehicleClass[];
  /** rates[groupCode][rateKey] = USD */
  rates: Record<string, Partial<Record<RateKey, number>>>;
  holidays: HolidayPeriod[];
  /** Default margin / payment fee for new cost sheets, in % */
  defaultMarginPct?: number;
  defaultPaymentFeePct?: number;
  status: ResourceStatus;
  note?: string;
  updateTime?: string;
  updateByName?: string;
}

/* ---------------- Cost sheet (one per proposal version, staff only) ---------------- */

/** Everything the cost sheet needs, frozen when the sheet is first built ("rate snapshot") */
export interface CostingSnapshot {
  takenAt: string;
  /** Rate cards of the countries the trip visits, by country id */
  rateCards: Record<string, RateCardVO>;
  /** City/area id -> its country id (level-3 destinations of the trip) */
  cityCountry: Record<string, string | number>;
  /** Names of the places, for the line text */
  placeNames: Record<string, string>;
  /** Library records the trip uses (and vehicles/guides/legs of its cities), with their cost rows */
  resources: Array<{ type: ResourceType; record: AnyResource & { id: string | number }; costs: ResourceCostVO[] }>;
}

export type CostCategory = 'HOTEL' | 'MEAL' | 'VEHICLE' | 'GUIDE' | 'TICKET' | 'EXPERIENCE' | 'TRANSPORT' | 'SERVICE' | 'OTHER';

export interface CostLine {
  /** Stable key (same days -> same key), so overrides survive a rebuild */
  key: string;
  category: CostCategory;
  label: string;
  /** How quantity and rate were found: "2 rooms x 3 nights, group A, rate card" */
  basis: string;
  quantity: number;
  /** USD per unit from the snapshot (after conversion and rounding) */
  unitRate: number;
  /** Staff override of the unit rate */
  override?: number;
  /** Something staff must look at (no rate found, closed on that day, ...) */
  warning?: string;
  /** Added by hand (kept when rebuilding) */
  manual?: boolean;
  source?: { type: ResourceType | 'RATE_CARD'; id?: string | number };
}

export interface CostSheetInputs {
  travellers: number;
  rooms: number;
  withVehicle: boolean;
  withGuide: boolean;
  /** Rate card vehicle class code; empty = by group size */
  vehicleClass?: string;
  /** The guide travels between cities more than the rate card distance apart (guide accommodation) */
  guideTravels: boolean;
  /** Days that are only a transfer (no guide meal allowance) */
  transferOnlyDays: number;
  vehicleOvertimeHours: number;
  guideOvertimeHours: number;
  marginPct: number;
  holidaySurchargePct: number;
  paymentFeePct: number;
}

export interface CostSheetVO {
  versionId: string | number;
  inputs: CostSheetInputs;
  lines: CostLine[];
  snapshot: CostingSnapshot;
  updateTime?: string;
  updateByName?: string;
}

/** POST /resource/costing-snapshot */
export interface SnapshotRequest {
  /** Every destination id the days use (cities or countries) */
  destinationIds: Array<string | number>;
  /** Library records the days use */
  resources: Array<{ type: ResourceType; id: string | number }>;
}
