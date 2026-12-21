/**
 * Ready-to-copy WhatsApp messages, written from the order (no WhatsApp API: staff press copy and
 * paste into the chat). Customers get them in English. Each message says when to send it.
 */
import { EMERGENCY_NUMBER } from './confirmation';
import { addDays, missingDetails, travellerNames, tripDeadlines } from './tripProgress';
import type { ProgressOrder } from './tripProgress';
import type { FinalConfirmationVO, OrderTripDetailsVO } from './types';

export type MessageKey = 'WELCOME' | 'NUDGE' | 'ARRIVAL' | 'THANKS';

export interface WhatsAppMessage {
  key: MessageKey;
  /** Suggested day to send (YYYY-MM-DD) */
  sendOn?: string;
  /** Not ready yet: what is missing (translation key) */
  blockedBy?: string;
  text: string;
}

export interface MessageOrder extends ProgressOrder {
  orderNo?: string;
  tourName?: string;
  returnDate?: string;
  contactName?: string;
  /** Booked on (the welcome message is sent then) */
  createTime?: string;
}

const longDate = (date?: string) =>
  date ? new Date(`${String(date).slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) : '';

const firstName = (order: MessageOrder) => {
  const lead = (order.travelers || []).toSorted((a, b) => a.travelerNo - b.travelerNo)[0];
  return (order.contactName || '').trim().split(/\s+/)[0] || lead?.firstName || 'there';
};

const CUSTOMER_WORDS: Record<string, string> = {
  PASSPORT: 'passport details',
  ARRIVAL: 'arrival flight or train',
  DEPARTURE: 'departure flight or train',
  FOOD: 'food preferences and allergies',
  HEALTH: 'health or mobility notes (or "nothing to tell")',
  ROOM: 'room type',
  CONTACT: 'phone number while travelling',
  EMERGENCY: 'emergency contact'
};

export const buildMessages = (order: MessageOrder, details: OrderTripDetailsVO | null | undefined, confirmation: FinalConfirmationVO | null | undefined, today: string): WhatsAppMessage[] => {
  const name = firstName(order);
  const tour = order.tourName || 'your trip';
  const dep = String(order.departureDate || '').slice(0, 10);
  const deadlines = tripDeadlines(dep);
  const missing = missingDetails(travellerNames(order), details, dep, today);
  const messages: WhatsAppMessage[] = [];
  const by = (date?: string) => (date && date >= today ? `by ${longDate(date)}` : 'as soon as possible');

  messages.push({
    key: 'WELCOME',
    sendOn: String(order.createTime || today).slice(0, 10),
    text: [
      `Hi ${name}, thank you for booking ${tour} with BoxHillTravel! Your booking number is ${order.orderNo || '-'}, starting ${longDate(dep)}.`,
      '',
      'Next steps:',
      `1. Please add your trip details in My account > My trips: passport details ${by(deadlines.passport)}; your arrival and departure flights, food preferences, health notes, room type, a phone number while travelling and an emergency contact ${by(deadlines.details)}.`,
      '2. We book your hotels, guide and transport and send you the final trip confirmation about 7 days before you travel.',
      '',
      `Reply here any time with questions. Our 24-hour emergency number during the trip is ${EMERGENCY_NUMBER}.`
    ].join('\n')
  });

  const lines = missing.map(m => {
    const who = m.names.length ? ` for ${m.names.join(', ')}` : '';
    const due = m.due ? (m.late ? ` (this was due ${longDate(m.due)}, please send it as soon as you can)` : ` (by ${longDate(m.due)})`) : '';
    return `- ${CUSTOMER_WORDS[m.kind]}${who}${due}`;
  });
  messages.push({
    key: 'NUDGE',
    sendOn: today,
    blockedBy: missing.length ? undefined : 'waNothingMissing',
    text: [
      `Hi ${name}, a quick reminder for ${tour} (${order.orderNo || '-'}). We still need:`,
      ...lines,
      '',
      'You can add them in My account > My trips, or simply reply here and we will enter them for you.'
    ].join('\n')
  });

  const guide = confirmation?.guides.find(g => g.name);
  const driver = confirmation?.drivers.find(d => d.name);
  const firstHotel = confirmation?.hotels[0];
  const day1 = confirmation?.meetings.find(m => m.dayNumber === 1);
  const arrivals = (details?.travellers || []).filter(t => t.arrival?.number && !t.ownArrival);
  const flight = arrivals[0]?.arrival;
  messages.push({
    key: 'ARRIVAL',
    sendOn: dep ? addDays(dep, -2) : undefined,
    blockedBy: confirmation?.releasedAt ? undefined : 'waNeedsRelease',
    text: [
      `Hi ${name}, ${tour} starts in two days! Here is how your arrival works:`,
      flight ? `- Your flight ${flight.number} lands at ${flight.place || 'the airport'} on ${longDate(flight.date)}${flight.time ? ` at ${flight.time}` : ''}.` : '- Please send us your arrival flight so we can meet you.',
      guide ? `- Your guide ${guide.name} (${guide.phone || 'phone in your trip confirmation'}) will wait after customs holding a sign with your name.` : '- Your guide will wait after customs holding a sign with your name.',
      driver ? `- Driver: ${driver.name}${driver.phone ? `, ${driver.phone}` : ''}.` : null,
      firstHotel ? `- First hotel: ${firstHotel.name}${firstHotel.address ? `, ${firstHotel.address}` : ''}.` : null,
      day1?.time ? `- Day 1 meeting: ${day1.time}${day1.place ? ` at ${day1.place}` : ''}.` : null,
      `- 24-hour emergency number: ${confirmation?.emergencyNumber || EMERGENCY_NUMBER}.`,
      '',
      'Your full trip confirmation is in My account > My trips. Have a safe flight!'
    ]
      .filter(line => line !== null)
      .join('\n')
  });

  messages.push({
    key: 'THANKS',
    sendOn: order.returnDate ? addDays(String(order.returnDate).slice(0, 10), 1) : undefined,
    text: [
      `Hi ${name}, welcome home! Thank you for travelling with BoxHillTravel on ${tour}.`,
      'We hope you enjoyed it. If you have a minute, please tell us how it went, what you liked and what we can do better. Your words help other travellers and our team.',
      '',
      'We would love to plan your next trip too.'
    ].join('\n')
  });
  return messages;
};
