/**
 * Final trip confirmation: pre-filled from the to-book list and the trip details, checked by staff
 * section by section, then released to the customer's My trips page. Release needs every section
 * complete and ticked as checked.
 */
import type { BookingItemVO } from '../order_ops/types';
import { addDays, daysFrom, legText } from './tripProgress';
import type { ConfirmationLegVO, ConfirmationSection, FinalConfirmationVO, OrderTripDetailsVO } from './types';

export const SECTIONS: ConfirmationSection[] = ['HOTELS', 'PEOPLE', 'EMERGENCY', 'LEGS', 'MEETINGS'];

/** BoxHillTravel 24-hour emergency number (owner, 2026-12-21): default on the final confirmation and in WhatsApp texts */
export const EMERGENCY_NUMBER = '+1 (617) 942-0066';

/** Arrival and departure legs of the travellers, one per flight / train */
export const legsFromDetails = (details?: OrderTripDetailsVO | null): ConfirmationLegVO[] => {
  const legs = new Map<string, ConfirmationLegVO>();
  (details?.travellers || []).forEach(tr => {
    if (!tr.ownArrival && tr.arrival?.date) {
      const a = tr.arrival;
      legs.set(`A:${legText(a)}`, { date: a.date, mode: a.mode, number: a.number, from: a.otherEnd, to: [a.place, a.terminal].filter(Boolean).join(' '), arrive: a.time });
    }
    if (!tr.ownDeparture && tr.departure?.date) {
      const d = tr.departure;
      legs.set(`D:${legText(d)}`, { date: d.date, mode: d.mode, number: d.number, from: [d.place, d.terminal].filter(Boolean).join(' '), to: d.otherEnd, depart: d.time });
    }
  });
  return [...legs.values()].toSorted((a, b) => `${a.date} ${a.depart || a.arrive}`.localeCompare(`${b.date} ${b.depart || b.arrive}`));
};

export const prefillConfirmation = (
  orderId: string | number,
  departureDate: string | undefined,
  returnDate: string | undefined,
  details?: OrderTripDetailsVO | null,
  bookingItems: BookingItemVO[] = []
): FinalConfirmationVO => {
  const dep = String(departureDate || '').slice(0, 10);
  const days = dep && returnDate ? Math.max(1, daysFrom(dep, String(returnDate).slice(0, 10)) + 1) : 1;
  const dateOf = (day: number) => (dep ? addDays(dep, day - 1) : undefined);
  const hotels = bookingItems
    .filter(i => i.type === 'HOTEL')
    .map(i => ({
      fromDay: i.dayNumber,
      toDay: i.toDayNumber ?? i.dayNumber,
      checkIn: i.dayDate || dateOf(i.dayNumber),
      nights: (i.toDayNumber ?? i.dayNumber) - i.dayNumber + 1,
      city: i.cityName,
      name: i.supplier || i.title
    }));
  return {
    orderId,
    hotels,
    guides: [{}],
    drivers: [{}],
    emergencyNumber: EMERGENCY_NUMBER,
    legs: legsFromDetails(details),
    meetings: Array.from({ length: days }, (_v, i) => ({ dayNumber: i + 1, date: dateOf(i + 1) })),
    checked: []
  };
};

/** Problem keys per section (translated in the panel); empty = complete */
export const confirmationProblems = (c: FinalConfirmationVO): Record<ConfirmationSection, string[]> => {
  const hotels: string[] = [];
  if (!c.hotels.length) hotels.push('cfNoHotel');
  c.hotels.forEach((h, i) => {
    if (!h.name) hotels.push(`cfHotelName:${i + 1}`);
    if (!h.nameLocal) hotels.push(`cfHotelNameLocal:${h.name || i + 1}`);
    if (!h.address) hotels.push(`cfHotelAddress:${h.name || i + 1}`);
    if (!h.addressLocal) hotels.push(`cfHotelAddressLocal:${h.name || i + 1}`);
  });
  const people: string[] = [];
  if (!c.guides.some(g => g.name && g.phone)) people.push('cfNoGuide');
  if (!c.noDriver && !c.drivers.some(d => d.name && d.phone)) people.push('cfNoDriver');
  const legs: string[] = [];
  if (!c.legs.length) legs.push('cfNoLegs');
  c.legs.forEach((l, i) => {
    if (!l.date || !(l.depart || l.arrive)) legs.push(`cfLegTime:${l.number || i + 1}`);
  });
  const meetings = c.meetings.filter(m => !m.time || !m.place).map(m => `cfMeeting:${m.dayNumber}`);
  return { HOTELS: hotels, PEOPLE: people, EMERGENCY: c.emergencyNumber ? [] : ['cfNoEmergency'], LEGS: legs, MEETINGS: meetings };
};

export const canRelease = (c: FinalConfirmationVO): boolean => {
  const problems = confirmationProblems(c);
  return SECTIONS.every(s => !problems[s].length && c.checked.includes(s));
};
