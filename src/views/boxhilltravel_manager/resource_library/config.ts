/**
 * The eight resource libraries described as data: permissions, labels, form fields, list columns
 * and cost kinds. The list page, the edit form and the picker are built from this, so a library
 * differs only here.
 */
import type { CostKind, CostUnit, ResourceType } from '@/api/boxhilltravel_manager/resource/types';

export const RESOURCE_TYPES: ResourceType[] = ['HOTEL', 'PACKAGE', 'SIGHT', 'EXPERIENCE', 'RESTAURANT', 'VEHICLE', 'GUIDE', 'TRANSPORT', 'SERVICE'];

/** `boxhilltravel_manager:resource_hotel:list` / `:query` / `:add` / `:edit` / `:remove` */
export const perm = (type: ResourceType, action: 'list' | 'query' | 'add' | 'edit' | 'remove') =>
  `boxhilltravel_manager:resource_${type.toLowerCase()}:${action}`;

/** See and edit cost prices, rate cards and cost sheets. Given to all quote-writing roles by default. */
export const COST_PERMISSION = 'boxhilltravel_manager:resource:cost';
/** Change a rate card (exchange rate, city groups, default rates) */
export const RATE_CARD_EDIT_PERMISSION = 'boxhilltravel_manager:rate_card:edit';

/** Use the picker in the quote editor (staff who edit proposals have it through tm_proposal:edit) */
export const PICK_PERMISSIONS = ['boxhilltravel_manager:resource:pick', 'boxhilltravel_manager:tm_proposal:edit'];

/** Hotel levels a single hotel can have (MIXED only makes sense for a whole trip) */
export const HOTEL_ONLY_LEVELS = ['STANDARD_3', 'SUPERIOR_4', 'DELUXE_5'];
/** dict holidays_hotel_type */
export const HOTEL_TYPES = ['CITY', 'BOUTIQUE', 'RYOKAN', 'RESORT', 'HERITAGE', 'GUESTHOUSE', 'LODGE'];
export const MEAL_TYPES = ['LUNCH', 'DINNER'];
export const LANGUAGES = ['EN', 'ZH', 'FR', 'DE', 'ES', 'IT', 'JA', 'KO', 'RU', 'PT'];
export const TRANSPORT_MODES = ['TRAIN', 'FLIGHT', 'BUS', 'BOAT', 'CAR'];
export const SERVICE_CATEGORIES = ['VISA', 'INSURANCE', 'SIM', 'PORTERAGE', 'TIPS', 'SHOW', 'CRUISE', 'OTHER'];
export const SERVICE_UNITS = ['PER_PERSON', 'PER_GROUP', 'PER_DAY', 'PER_ITEM'];

/** Cost prices default to USD (owner, 2026-12-21); other currencies are converted with the rate card */
export const COST_CURRENCIES = ['USD', 'CNY', 'VND', 'JPY', 'EUR', 'THB', 'KRW', 'HKD'];
export const DEFAULT_COST_CURRENCY = 'USD';

/** Picture rule of the site: upload WebP or JPG, the website serves WebP in phone and desktop sizes */
export const PICTURE_TYPES = ['webp', 'jpg', 'jpeg', 'png'];
export const PICTURE_LIMIT = 8;
export const PICTURE_MAX_MB = 5;

export type FieldKind = 'text' | 'textarea' | 'number' | 'money' | 'select' | 'multi' | 'switch' | 'weekdays' | 'level' | 'toCity';

export interface FieldDef {
  key: string;
  /** i18n key */
  label: string;
  kind: FieldKind;
  /** Columns of the 3-column form grid */
  span?: 1 | 2 | 3;
  /** Codes for select / multi (labels: bt(optionPrefix + code)) */
  options?: string[];
  optionPrefix?: string;
  required?: boolean;
  max?: number;
  min?: number;
  placeholder?: string;
  hint?: string;
}

/** Which cost rows a library has, and how each is charged */
export const COST_KINDS: Record<ResourceType, Array<{ kind: CostKind; units: CostUnit[] }>> = {
  HOTEL: [{ kind: 'ROOM', units: ['PER_ROOM_NIGHT'] }],
  SIGHT: [{ kind: 'TICKET', units: ['PER_PERSON'] }],
  EXPERIENCE: [{ kind: 'PRICE', units: ['PER_PERSON', 'PER_GROUP'] }],
  RESTAURANT: [{ kind: 'MEAL', units: ['PER_PERSON'] }],
  VEHICLE: [
    { kind: 'DAY', units: ['PER_DAY'] },
    { kind: 'OVERTIME', units: ['PER_HOUR'] },
    { kind: 'TRANSFER', units: ['PER_TRANSFER'] }
  ],
  GUIDE: [
    { kind: 'DAY', units: ['PER_DAY'] },
    { kind: 'OVERTIME', units: ['PER_HOUR'] },
    { kind: 'ACCOMMODATION', units: ['PER_NIGHT'] },
    { kind: 'MEAL_ALLOWANCE', units: ['PER_MEAL'] },
    { kind: 'NO_VEHICLE', units: ['PER_DAY'] }
  ],
  TRANSPORT: [{ kind: 'FARE', units: ['PER_PERSON'] }],
  SERVICE: [{ kind: 'PRICE', units: ['PER_PERSON', 'PER_GROUP', 'PER_DAY', 'PER_ITEM'] }],
  PACKAGE: [{ kind: 'CABIN', units: ['PER_PERSON'] }]
};

export interface TypeMeta {
  /** i18n keys */
  list: string;
  one: string;
  add: string;
  hint: string;
  /** Element Plus icon used in the picker tabs */
  icon: string;
  /** Activity icon when picked into a day */
  activityIcon: string;
  /** City required (hotels, intercity legs) */
  cityRequired: boolean;
  pictures: boolean;
  /** Can be picked as a day activity */
  dayActivity: boolean;
  fields: FieldDef[];
}

const description = (label = 'rlDescription'): FieldDef => ({ key: 'description', label, kind: 'textarea', span: 3, max: 4000, placeholder: 'rlDescriptionPlaceholder' });
const tip: FieldDef = { key: 'tip', label: 'rlTip', kind: 'text', span: 3, max: 200, placeholder: 'rlTipPlaceholder' };
const duration = (label = 'rlDuration'): FieldDef => ({ key: 'durationText', label, kind: 'text', max: 50, placeholder: 'rlDurationPlaceholder' });

export const TYPE_META: Record<ResourceType, TypeMeta> = {
  HOTEL: {
    list: 'rlHotels',
    one: 'rlHotel',
    add: 'rlAddHotel',
    hint: 'rlHintHotel',
    icon: 'House',
    activityIcon: 'fa fa-hotel',
    cityRequired: true,
    pictures: true,
    dayActivity: false,
    fields: [
      { key: 'hotelLevel', label: 'rlHotelLevel', kind: 'level', required: true },
      { key: 'hotelType', label: 'rlHotelType', kind: 'select', options: HOTEL_TYPES, optionPrefix: 'rlHotelType' },
      { key: 'breakfastIncluded', label: 'rlBreakfast', kind: 'switch' },
      { key: 'address', label: 'rlAddress', kind: 'text', span: 2, max: 300, placeholder: 'rlAddressPlaceholder' },
      { key: 'website', label: 'rlWebsite', kind: 'text', max: 300, placeholder: 'https://' },
      { key: 'intro', label: 'rlIntro', kind: 'textarea', span: 3, max: 500, placeholder: 'rlIntroPlaceholder' }
    ]
  },
  SIGHT: {
    list: 'rlSights',
    one: 'rlSight',
    add: 'rlAddSight',
    hint: 'rlHintSight',
    icon: 'Camera',
    activityIcon: 'fa fa-landmark',
    cityRequired: false,
    pictures: true,
    dayActivity: true,
    fields: [
      description(),
      tip,
      duration('rlSuggestedDuration'),
      { key: 'closedWeekdays', label: 'rlClosedDays', kind: 'weekdays', span: 2 },
      { key: 'closedNote', label: 'rlClosedNote', kind: 'text', span: 3, max: 200, placeholder: 'rlClosedNotePlaceholder' }
    ]
  },
  EXPERIENCE: {
    list: 'rlExperiences',
    one: 'rlExperience',
    add: 'rlAddExperience',
    hint: 'rlHintExperience',
    icon: 'Star',
    activityIcon: 'fa fa-star',
    cityRequired: false,
    pictures: true,
    dayActivity: true,
    fields: [
      description(),
      tip,
      duration(),
      { key: 'pricePerPerson', label: 'rlPricePerPersonUsd', kind: 'money', span: 2, hint: 'rlPriceHint' }
    ]
  },
  RESTAURANT: {
    list: 'rlRestaurants',
    one: 'rlRestaurant',
    add: 'rlAddRestaurant',
    hint: 'rlHintRestaurant',
    icon: 'Food',
    activityIcon: 'fa fa-cutlery',
    cityRequired: false,
    pictures: true,
    dayActivity: true,
    fields: [
      { key: 'cuisine', label: 'rlCuisine', kind: 'text', max: 100, placeholder: 'rlCuisinePlaceholder' },
      { key: 'mealTypes', label: 'rlMealTypes', kind: 'multi', options: MEAL_TYPES, optionPrefix: 'rlMeal' },
      { key: 'address', label: 'rlAddress', kind: 'text', max: 300, placeholder: 'rlAddressPlaceholder' },
      description(),
      tip
    ]
  },
  VEHICLE: {
    list: 'rlVehicles',
    one: 'rlVehicle',
    add: 'rlAddVehicle',
    hint: 'rlHintVehicle',
    icon: 'Van',
    activityIcon: 'fa fa-car',
    cityRequired: false,
    pictures: true,
    dayActivity: false,
    fields: [
      { key: 'vehicleClass', label: 'rlVehicleClass', kind: 'text', max: 30, placeholder: 'rlVehicleClassPlaceholder', hint: 'rlVehicleClassHint' },
      { key: 'seats', label: 'rlSeats', kind: 'number', min: 1, max: 60 },
      { key: 'maxGuests', label: 'rlMaxGuestsVehicle', kind: 'number', min: 1, max: 60 },
      { key: 'modelText', label: 'rlModel', kind: 'text', max: 100, placeholder: 'rlModelPlaceholder' },
      { key: 'luggageText', label: 'rlLuggage', kind: 'text', max: 100, placeholder: 'rlLuggagePlaceholder' },
      { key: 'hoursIncluded', label: 'rlHoursIncluded', kind: 'number', min: 1, max: 24 },
      description('rlNotes')
    ]
  },
  GUIDE: {
    list: 'rlGuides',
    one: 'rlGuide',
    add: 'rlAddGuide',
    hint: 'rlHintGuide',
    icon: 'User',
    activityIcon: 'fa fa-user',
    cityRequired: false,
    pictures: true,
    dayActivity: false,
    fields: [
      { key: 'languages', label: 'rlLanguages', kind: 'multi', span: 2, options: LANGUAGES, optionPrefix: 'rlLang' },
      { key: 'hoursIncluded', label: 'rlHoursIncluded', kind: 'number', min: 1, max: 24 },
      description('rlGuideIntro')
    ]
  },
  TRANSPORT: {
    list: 'rlTransports',
    one: 'rlTransport',
    add: 'rlAddTransport',
    hint: 'rlHintTransport',
    icon: 'Promotion',
    activityIcon: 'fa fa-train',
    cityRequired: true,
    pictures: false,
    dayActivity: false,
    fields: [
      { key: 'toCityId', label: 'rlToCity', kind: 'toCity', span: 2, required: true },
      { key: 'mode', label: 'rlMode', kind: 'select', options: TRANSPORT_MODES, optionPrefix: 'rlMode', required: true },
      { key: 'className', label: 'rlClass', kind: 'text', max: 50, placeholder: 'rlClassPlaceholder' },
      { key: 'typicalNumber', label: 'rlTypicalNumber', kind: 'text', max: 30, placeholder: 'rlTypicalNumberPlaceholder' },
      duration(),
      { key: 'distanceKm', label: 'rlDistanceKm', kind: 'number', min: 0, max: 10000, hint: 'rlDistanceHint' },
      description('rlNotes')
    ]
  },
  PACKAGE: {
    list: 'rlPackages',
    one: 'rlPackage',
    add: 'rlAddPackage',
    hint: 'rlHintPackage',
    icon: 'Ship',
    activityIcon: 'fa fa-ship',
    cityRequired: false,
    pictures: true,
    dayActivity: true,
    fields: [
      { key: 'nights', label: 'rlNights', kind: 'number', min: 1, max: 30, required: true, hint: 'rlNightsHint' },
      { key: 'coversMeals', label: 'rlCoversMeals', kind: 'switch' },
      { key: 'cabinText', label: 'rlCabin', kind: 'text', max: 100, placeholder: 'rlCabinPlaceholder' },
      description('rlPackageIncluded'),
      tip
    ]
  },
  SERVICE: {
    list: 'rlServices',
    one: 'rlService',
    add: 'rlAddService',
    hint: 'rlHintService',
    icon: 'Box',
    activityIcon: 'fa fa-gift',
    cityRequired: false,
    pictures: false,
    dayActivity: false,
    fields: [
      { key: 'category', label: 'rlServiceCategory', kind: 'select', options: SERVICE_CATEGORIES, optionPrefix: 'rlServiceCat', required: true },
      { key: 'unit', label: 'rlServiceUnit', kind: 'select', options: SERVICE_UNITS, optionPrefix: 'rlUnit', required: true },
      { key: 'pricePerUnit', label: 'rlPricePerUnitUsd', kind: 'money', hint: 'rlPriceHint' },
      description()
    ]
  }
};

/** Kept for older imports */
export const TYPE_LABEL = TYPE_META;
