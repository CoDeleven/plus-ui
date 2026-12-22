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

export type ResourceType = 'HOTEL' | 'SIGHT' | 'EXPERIENCE' | 'RESTAURANT' | 'VEHICLE' | 'GUIDE' | 'TRANSPORT' | 'SERVICE' | 'PACKAGE';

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
  /** Supplier contact (hotels, guides, vehicle companies, restaurants): fills in the booking documents. Staff only. */
  contactName?: string;
  contactPhone?: string;
  contactWechat?: string;
  contactWhatsapp?: string;
  contactEmail?: string;
  /** Language of the booking documents for this supplier: zh, en or vi (default: zh in China, en elsewhere) */
  docLanguage?: string;
  /** Vehicle company / guide agency name, when it differs from the record name */
  supplierName?: string;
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

/**
 * holidays_res_package: a multi-night product priced per person (Yangtze cruise, desert camp ...).
 * Placed on a day of the plan it covers that many nights of accommodation (and their meals when
 * `coversMeals`), so the cost sheet does not count hotels and meals for them again.
 */
export interface PackageVO extends ResourceBaseVO {
  nights: number;
  cruiseDirection?: 'DOWNSTREAM' | 'UPSTREAM';
  sailings?: Array<{ date: string; status: 'CONFIRMED' | 'ON_REQUEST' | 'BLOCKED' }>;

  /** "Balcony cabin", shown to customers */
  cabinText?: string;
  coversMeals: boolean;
  /** What is included (meals, excursions) */
  description?: string;
  tip?: string;
}

export type ResourceVO = HotelVO | SightVO | ExperienceVO | RestaurantVO | VehicleVO | GuideVO | TransportVO | ServiceVO | PackageVO;
/** All fields of all types (forms work on this) */
export type AnyResource = Partial<HotelVO & SightVO & ExperienceVO & RestaurantVO & VehicleVO & GuideVO & TransportVO & ServiceVO & PackageVO>;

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
  | 'FARE'
  | 'CABIN';

/**
 * holidays_res_cost: cost price rows of one record (permission boxhilltravel_manager:resource:cost).
 */
export interface ResourceCostVO {
  id?: string | number;
  kind: CostKind;
  /** Hotel only: the room type the price is for */
  roomTypeId?: string | number;
  /** Package only: the hotel level this cabin is priced for (side-by-side levels) */
  level?: string;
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
  singleCost?: number;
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
  /** Surcharge per day for a guide in another language than the card's base languages */
  | 'GUIDE_OTHER_LANGUAGE_DAY'
  /** Fixed guide allowance per holiday day (on top of the percentage holiday surcharge) */
  | 'GUIDE_HOLIDAY_DAY'
  /** Per km beyond the km included in the vehicle day rate */
  | 'VEHICLE_EXTRA_KM'
  /**
   * Per vehicle class: VEHICLE_<code> (day hire), VEHICLE_OT_<code> (overtime per hour),
   * DRIVER_TIP_<code> (per vehicle per day), TRANSFER_<code> (one airport / station / pier transfer)
   */
  | `VEHICLE_${string}`
  | `DRIVER_TIP_${string}`
  | `TRANSFER_${string}`;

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

/** A public holiday period of the country (dates include the year) */
export interface HolidayPeriod {
  name: string;
  dateFrom: string;
  dateTo: string;
  /** False = expected dates, to check against the official notice */
  confirmed?: boolean;
  /** Where the dates come from, or what to check */
  note?: string;
}

/** Which nights the guide's accommodation is paid for */
export type GuideAccommodationRule =
  /** Every night except nights in the guide's home city (China) */
  | 'AWAY_FROM_HOME'
  /** Every night, but only on multi-city trips with a leg over the card's km limit (Vietnam) */
  | 'MULTI_CITY_LONG_LEGS';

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
  /** MULTI_CITY_LONG_LEGS rule: a leg longer than this makes the trip "long legs" */
  guideAccommodationMinKm?: number;
  guideAccommodationRule?: GuideAccommodationRule;
  /** Guide meal allowance per day (only when the whole tour has no meals) */
  guideMealsPerDay?: number;
  /** Meal allowance only for groups of at most this many guests (empty = any size) */
  guideMealAllowanceMaxGuests?: number;
  /** Intercity transport only when the driving distance is above this */
  intercityMinKm?: number;
  /** Km included in the vehicle day rate (more km: VEHICLE_EXTRA_KM per km) */
  vehicleKmPerDay?: number;
  /** Without a private vehicle guests pay their own transport: no cost line */
  publicTransportPaidByGuests?: boolean;
  /** The guide rides public transport with the guests: count the guide in PUBLIC_TRANSPORT_PP_DAY */
  publicTransportCountsGuide?: boolean;
  /** Soft warning when public transport is chosen for more guests than this (default 6) */
  publicTransportMaxGuests?: number;
  /** New cost sheets include driver tips (DRIVER_TIP_<class>) */
  driverTipDefault?: boolean;
  /** Default holiday surcharge in %, applied pro rata to the holiday share of the trip, after margin */
  holidaySurchargePct?: number;
  /** Selling price per person is rounded up to this many USD */
  sellPriceStep?: number;
  /** Transfer estimate when no supplier quote: this % of the same vehicle size's day hire ... */
  transferEstimatePct?: number;
  /** ... rounded up to this many USD */
  transferEstimateStep?: number;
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
  /** Rates that are estimates to replace with a supplier quote, as "<group>:<rateKey>" */
  estimatedRates?: string[];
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

export type CostCategory = 'HOTEL' | 'PACKAGE' | 'TRANSFER' | 'VEHICLE' | 'GUIDE' | 'TRANSPORT' | 'TICKET' | 'EXPERIENCE' | 'MEAL' | 'SERVICE' | 'OTHER';

/** The groups customers see as subtotals (never line prices) */
export type CostGroup = 'ACCOMMODATION' | 'PACKAGE' | 'TRANSFER' | 'CAR' | 'GUIDE' | 'TRANSPORT' | 'ENTRANCE' | 'MEALS' | 'OTHER';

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
  blocking?: boolean;
  /** Added by hand (kept when rebuilding) */
  manual?: boolean;
  /** Set on lines that depend on the hotel level (hotels, packages); other lines are shared by all levels */
  level?: string;
  source?: { type: ResourceType | 'RATE_CARD'; id?: string | number };
}

/** What staff enter per day of the trip */
/** In-city transport of a day: private car with driver, public transport (metro, taxi), or none (walking / free day) */
export type DayTransport = 'CAR' | 'PUBLIC' | 'NONE';

export interface CostDayInput {
  /** Empty = the sheet default (private car, or public transport when the vehicle switch is off) */
  transport?: DayTransport;
  /** Only a transfer: no guide meal allowance that day */
  transferOnly?: boolean;
  vehicleOvertimeHours?: number;
  guideOvertimeHours?: number;
  /** Km beyond the km included in the vehicle day rate */
  extraKm?: number;
  /** Airport / station / pier transfers that day (a transfer-only day has no day hire; default 1 transfer) */
  transfers?: number;
  /** City-change day: staff confirm that the guide and vehicle of BOTH cities are paid that day */
  bothCities?: boolean;
}

export interface CostSheetInputs {
  cruisePlans?: Record<string, { direction?: 'DOWNSTREAM' | 'UPSTREAM'; nights?: number }>;
  travellers: number;
  rooms: number;
  withVehicle: boolean;
  withGuide: boolean;
  /** Rate card vehicle class code; empty = chosen by group size */
  vehicleClass?: string;
  /** How many vehicles of `vehicleClass` (only with an override); empty = as many as needed */
  vehicleCount?: number;
  /** MULTI_CITY_LONG_LEGS rule: the trip has a leg over the card's km limit */
  guideTravels: boolean;
  /** AWAY_FROM_HOME rule: no guide accommodation for nights in this city */
  guideHomeCityId?: string | number;
  /** Guide in another language than the base languages */
  otherLanguageGuide?: boolean;
  /** Driver tips per vehicle per day (off when guests tip themselves) */
  driverTip?: boolean;
  /** Per day, keyed by day number */
  days: Record<string, CostDayInput>;
  /** Hotel levels priced side by side; the first is the plan's own level (its picked hotels) */
  levels: string[];
  /** Hotels picked for the other levels: levelHotels[level][cityId] = library hotel id */
  levelHotels?: Record<string, Record<string, string | number>>;
  /** Group sizes for the "price by group size" table */
  groupSizes: number[];
  /** Single-room supplement in USD (total), typed by staff */
  singleSupplement?: number;
  marginPct: number;
  /** Holiday surcharge on/off for this quote, and its percentage */
  holidaySurchargeOn: boolean;
  holidaySurchargePct: number;
  paymentFeePct: number;
}

/** One hotel-level price option (what the customer may see: subtotals per group and the totals) */
export interface PriceOption {
  level: string;
  perPerson: number;
  total: number;
  travellers: number;
  /** Selling-price share of each customer-visible group (margin, holiday and fee spread pro rata) */
  groups: Array<{ group: CostGroup; total: number }>;
}

/** Includes / Not included / Notes, generated from what was picked and edited by staff */
export interface QuoteTexts {
  includes: string[];
  excludes: string[];
  notes: string[];
}

export interface CostSheetVO {
  versionId: string | number;
  inputs: CostSheetInputs;
  lines: CostLine[];
  snapshot: CostingSnapshot;
  /** Price options per hotel level, as last computed (for the proposal and the one-page overview) */
  priceOptions?: PriceOption[];
  texts?: QuoteTexts;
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
