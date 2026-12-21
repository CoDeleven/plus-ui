/**
 * The "to book" list of an order, built from the accepted version's days and its frozen cost
 * sheet: per day and city, which hotel (nights, rooms), cruise, guide, vehicle, transfers,
 * flights / trains, tickets, experiences and restaurants staff must book. Keys are stable, so
 * statuses, suppliers and notes staff entered survive a rebuild (mergeBookingItems).
 */
import { type CostingDay, type Translate, changesCity, dayPlace, groupOf, packageCoverage, plainT, vehiclePlan } from '../resource/costing';
import type { CostSheetVO, CostingSnapshot, RateCardVO } from '../resource/types';
import type { BookingItemVO, BookingType } from './types';

const findRecord = (snap: CostingSnapshot, type: string, id?: string | number) =>
  id === undefined || id === null ? undefined : snap.resources.find(r => r.type === type && String(r.record.id) === String(id))?.record;

const cardOf = (snap: CostingSnapshot, place?: string | number): RateCardVO | undefined => {
  if (place === undefined || place === null) return undefined;
  const country = snap.cityCountry[String(place)] ?? place;
  return snap.rateCards[String(country)];
};

export const buildBookingItems = (days: CostingDay[], sheet: CostSheetVO, acceptedLevel: string, t: Translate = plainT): BookingItemVO[] => {
  const snap = sheet.snapshot;
  const inputs = sheet.inputs;
  const travellers = Math.max(1, Number(inputs.travellers) || 1);
  const rooms = Math.max(0, Number(inputs.rooms) || 0);
  const sorted = days.toSorted((a, b) => a.dayNumber - b.dayNumber);
  const place = (id?: string | number) => (id === undefined || id === null ? '' : snap.placeNames[String(id)] || String(id));
  const items: BookingItemVO[] = [];
  const push = (type: BookingType, key: string, day: CostingDay, title: string, detail: string, extra: Partial<BookingItemVO> = {}) =>
    items.push({ key: `${type}:${key}`, type, dayNumber: day.dayNumber, dayDate: day.dayDate, cityName: place(dayPlace(day)), title, detail, status: 'TO_BOOK', ...extra });
  const dayIn = (day: CostingDay) => inputs.days?.[String(day.dayNumber)] || {};
  const levels = inputs.levels?.length ? inputs.levels : [acceptedLevel];
  const useOwnHotels = levels[0] === acceptedLevel;

  /* Hotels: consecutive nights in the same hotel and city are one booking */
  const covered = packageCoverage(sorted, snap);
  let stay: { day: CostingDay; last: number; name: string; city: string; nights: number } | undefined;
  const closeStay = () => {
    if (!stay) return;
    push('HOTEL', `${stay.day.dayNumber}:${stay.name}`, stay.day, stay.name, t('bkRoomsNights', { rooms, nights: stay.nights }), { toDayNumber: stay.last });
    stay = undefined;
  };
  sorted.slice(0, -1).forEach(day => {
    if (covered.has(day.dayNumber)) {
      closeStay();
      return;
    }
    const city = String(dayPlace(day) ?? '');
    const picked = useOwnHotels ? findRecord(snap, 'HOTEL', day.hotelResourceId)?.name || day.hotelName : findRecord(snap, 'HOTEL', inputs.levelHotels?.[acceptedLevel]?.[city])?.name;
    const name = picked || t('bkHotelToChoose', { level: t(`tmHotel${acceptedLevel}`), city: place(city) });
    if (stay && stay.name === name && stay.city === city && stay.last === day.dayNumber - 1) {
      stay.nights += 1;
      stay.last = day.dayNumber;
    } else {
      closeStay();
      stay = { day, last: day.dayNumber, name, city, nights: 1 };
    }
  });
  closeStay();

  sorted.forEach(day => {
    const din = dayIn(day);
    const card = cardOf(snap, dayPlace(day));
    const group = groupOf(card, dayPlace(day));
    /* Cruise / package */
    (day.activities || [])
      .filter(act => act.resourceType === 'PACKAGE')
      .forEach(act => {
        const pkg = findRecord(snap, 'PACKAGE', act.resourceId);
        const nights = Number(pkg?.nights) || 1;
        const cabin = snap.resources.find(r => r.type === 'PACKAGE' && String(r.record.id) === String(act.resourceId))?.costs.find(c => c.kind === 'CABIN' && c.level === acceptedLevel)?.label || pkg?.cabinText;
        push('PACKAGE', `${day.dayNumber}:${act.resourceId}`, day, pkg?.name || act.title || '-', t('bkPackage', { guests: travellers, nights, cabin: cabin || '-' }), { toDayNumber: day.dayNumber + nights - 1 });
      });
    /* Guide (and the guide of the city left behind, when staff confirmed both are paid) */
    if (inputs.withGuide) {
      const language = inputs.otherLanguageGuide ? t('bkOtherLanguage') : t('bkBaseLanguage');
      push('GUIDE', `${day.dayNumber}`, day, t('bkGuide'), language);
      if (changesCity(day) && din.bothCities) push('GUIDE', `${day.dayNumber}:from`, { ...day, toDestinationId: day.fromDestinationId }, t('bkGuide'), t('bkBothCities'));
    }
    /* Vehicle and transfers */
    if (inputs.withVehicle) {
      const plan = vehiclePlan(card, group, travellers, inputs.vehicleClass, inputs.vehicleCount);
      const text = plan.vehicles.map(v => `${v.count} × ${v.cls.label}`).join(' + ') || '-';
      const transfers = din.transferOnly ? Math.max(1, Number(din.transfers) || 1) : Number(din.transfers) || 0;
      if (!din.transferOnly) push('VEHICLE', `${day.dayNumber}`, day, t('bkVehicle'), text);
      if (transfers > 0) push('TRANSFER', `${day.dayNumber}`, day, t('bkTransfer', { n: transfers }), text);
    }
    /* Flights and trains: a day that moves city on a booked leg (road legs are driven by the vehicle) */
    if (changesCity(day)) {
      const legs = snap.resources.filter(r => r.type === 'TRANSPORT' && String(r.record.cityId) === String(day.fromDestinationId) && String(r.record.toCityId) === String(day.toDestinationId));
      const leg = (legs.find(r => r.record.mode === 'TRAIN') || legs[0])?.record;
      const road = leg && (leg.mode === 'CAR' || leg.mode === 'BUS') && inputs.withVehicle;
      if (!road) {
        const riders = travellers + (inputs.withGuide ? 1 : 0);
        const mode = leg?.mode ? t(`rlMode${leg.mode}`) : t('bkTransportToChoose');
        push('TRANSPORT', `${day.dayNumber}`, day, `${place(day.fromDestinationId)} → ${place(day.toDestinationId)} (${mode})`, t('bkRiders', { n: riders, cls: leg?.className || '', no: leg?.typicalNumber || '' }).trim());
      }
    }
    /* Tickets, experiences, restaurants */
    (day.activities || []).forEach(act => {
      if (act.resourceType === 'SIGHT') push('TICKET', `${day.dayNumber}:${act.resourceId}`, day, findRecord(snap, 'SIGHT', act.resourceId)?.name || act.title || '-', t('bkTickets', { n: travellers }));
      if (act.resourceType === 'EXPERIENCE') push('EXPERIENCE', `${day.dayNumber}:${act.resourceId}`, day, findRecord(snap, 'EXPERIENCE', act.resourceId)?.name || act.title || '-', t('bkGuests', { n: travellers }));
      if (act.resourceType === 'RESTAURANT') push('RESTAURANT', `${day.dayNumber}:${act.resourceId}`, day, findRecord(snap, 'RESTAURANT', act.resourceId)?.name || act.title || '-', t('bkGuests', { n: travellers }));
    });
  });

  /* Services added to the cost sheet by hand */
  sheet.lines
    .filter(line => line.category === 'SERVICE')
    .forEach((line, i) => items.push({ key: `SERVICE:${line.source?.id ?? i}`, type: 'SERVICE', dayNumber: 0, title: line.label, detail: line.basis, status: 'TO_BOOK' }));

  const order: BookingType[] = ['HOTEL', 'PACKAGE', 'TRANSFER', 'VEHICLE', 'GUIDE', 'TRANSPORT', 'TICKET', 'EXPERIENCE', 'RESTAURANT', 'SERVICE'];
  return items.toSorted((a, b) => a.dayNumber - b.dayNumber || order.indexOf(a.type) - order.indexOf(b.type));
};

/** Keeps what staff entered (status, supplier, reference, note) for items with the same key */
export const mergeBookingItems = (fresh: BookingItemVO[], saved: BookingItemVO[] = []): BookingItemVO[] => {
  const byKey = new Map(saved.map(item => [item.key, item]));
  return fresh.map(item => {
    const old = byKey.get(item.key);
    return old ? { ...item, id: old.id, status: old.status, supplier: old.supplier, reference: old.reference, note: old.note, updateTime: old.updateTime, updateByName: old.updateByName } : item;
  });
};

export const bookingProgress = (items: BookingItemVO[]) => ({
  total: items.length,
  toBook: items.filter(i => i.status === 'TO_BOOK').length,
  requested: items.filter(i => i.status === 'REQUESTED').length,
  confirmed: items.filter(i => i.status === 'CONFIRMED').length
});
