/**
 * Trip operations of a booked order: the trip details the customer enters in My account (or staff
 * enter for them), changes made after suppliers were booked, the final trip confirmation released
 * to My trips, documents sent, and the arrivals / departures list. Backend: holidays developer
 * issue "trip details after booking" (until it ships, the dev-server mock answers).
 */

export type PassportStatus = 'MISSING' | 'ENTERED' | 'VERIFIED';
export type TravelMode = 'FLIGHT' | 'TRAIN' | 'OTHER';
export type RoomType = 'DOUBLE' | 'TWIN' | 'SINGLE' | 'TRIPLE' | 'FAMILY';

/** One arrival or departure of a traveller */
export interface TravelLegVO {
  mode: TravelMode;
  /** Flight or train number, e.g. VN 254 */
  number?: string;
  /** YYYY-MM-DD, local time at the airport / station */
  date?: string;
  /** HH:mm, local time */
  time?: string;
  /** Airport or station name or code, e.g. HAN */
  place?: string;
  terminal?: string;
  /** Arriving from / leaving to (city), for the operator */
  otherEnd?: string;
}

export interface TravellerTripVO {
  /** OrderTravelerVO.travelerNo (1 = lead traveller) */
  travelerNo: number;
  /** Name as on the order, for display */
  name?: string;
  passportStatus: PassportStatus;
  arrival?: TravelLegVO;
  departure?: TravelLegVO;
  /** Arrives / leaves on their own (no transfer needed) */
  ownArrival?: boolean;
  ownDeparture?: boolean;
  /** NONE, VEGETARIAN, VEGAN, HALAL, KOSHER, OTHER */
  diet?: string;
  allergies?: string;
  health?: string;
  mobility?: string;
}

export interface TripContactVO {
  name?: string;
  relation?: string;
  phone?: string;
  /** WHATSAPP, WECHAT, PHONE */
  app?: string;
}

/** A trip detail the customer (or staff) changed after a supplier was requested or confirmed */
export interface TripChangeVO {
  id?: string | number;
  /** Plain field path, e.g. "traveller.2.arrival" */
  field: string;
  label: string;
  oldValue?: string;
  newValue?: string;
  changedAt: string;
  /** CUSTOMER or STAFF */
  changedBy: 'CUSTOMER' | 'STAFF';
  changedByName?: string;
  acknowledgedAt?: string;
  acknowledgedByName?: string;
}

export interface OrderTripDetailsVO {
  orderId: string | number;
  travellers: TravellerTripVO[];
  roomType?: RoomType;
  roomNote?: string;
  contactWhileTravelling?: TripContactVO;
  emergencyContact?: TripContactVO;
  /** Who saved last */
  /** Last day the customer can change the details online (default departure − 25 days; staff can change it) */
  editUntil?: string;
  updatedBy?: 'CUSTOMER' | 'STAFF';
  updatedByName?: string;
  updateTime?: string;
  changes: TripChangeVO[];
}

export interface ConfirmationHotelVO {
  fromDay: number;
  toDay: number;
  /** Check-in date, YYYY-MM-DD */
  checkIn?: string;
  nights?: number;
  city?: string;
  name: string;
  /** Name in the local language, to show a taxi driver */
  nameLocal?: string;
  address?: string;
  addressLocal?: string;
  phone?: string;
}

export interface ConfirmationPersonVO {
  name?: string;
  phone?: string;
  /** Guide / driver per city; empty = whole trip */
  city?: string;
}

export interface ConfirmationLegVO {
  date?: string;
  mode: TravelMode;
  number?: string;
  from?: string;
  to?: string;
  depart?: string;
  arrive?: string;
  note?: string;
}

export interface ConfirmationMeetingVO {
  dayNumber: number;
  date?: string;
  time?: string;
  place?: string;
}

/** Sections staff tick as checked before releasing */
export type ConfirmationSection = 'HOTELS' | 'PEOPLE' | 'EMERGENCY' | 'LEGS' | 'MEETINGS';

export interface FinalConfirmationVO {
  orderId: string | number;
  hotels: ConfirmationHotelVO[];
  guides: ConfirmationPersonVO[];
  drivers: ConfirmationPersonVO[];
  /** No driver on this trip (public transport / self-drive) */
  noDriver?: boolean;
  emergencyNumber?: string;
  legs: ConfirmationLegVO[];
  meetings: ConfirmationMeetingVO[];
  noteToCustomer?: string;
  checked: ConfirmationSection[];
  updateTime?: string;
  updateByName?: string;
  /** Set when released to the customer's My trips page */
  releasedAt?: string;
  releasedByName?: string;
  /** 1, 2, … each release */
  releaseVersion?: number;
}

export interface BookingCountsVO {
  total: number;
  toBook: number;
  requested: number;
  confirmed: number;
}

/** Everything the progress strip needs for one order (list: GET /order/trip-summaries) */
export interface OrderTripVO {
  orderId: string | number;
  details: OrderTripDetailsVO | null;
  booking: BookingCountsVO;
  confirmation: FinalConfirmationVO | null;
  documentsSentAt?: string;
  documentsSentByName?: string;
  /** Supplier documents sent before a change of the data they use (resend them) */
  docsToResend?: number;
}

/** One line of the arrivals / departures list */
export interface ArrivalRowVO {
  type: 'ARRIVAL' | 'DEPARTURE';
  date: string;
  time?: string;
  orderId: string | number;
  orderNo: string;
  leadName: string;
  /** Travellers on this flight / train */
  guests: number;
  names: string[];
  mode: TravelMode;
  number?: string;
  place?: string;
  terminal?: string;
  otherEnd?: string;
  city?: string;
  hotel?: string;
  guide?: string;
  guidePhone?: string;
  driver?: string;
  driverPhone?: string;
  /** Arrives / leaves on their own: no transfer */
  own?: boolean;
  /** Changed since suppliers were booked and not yet checked */
  changed?: boolean;
}

export interface ArrivalQuery {
  from: string;
  to: string;
  type?: 'ARRIVAL' | 'DEPARTURE';
}
