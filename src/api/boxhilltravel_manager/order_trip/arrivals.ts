/**
 * Arrivals and departures list: who arrives or leaves when, on which flight / train, how many
 * guests, which hotel and guide. Travellers of one order on the same flight are one line. The
 * text copy is what staff paste to the local operator and guide.
 */
import type { Translate } from '../resource/costing';
import { plainT } from '../resource/costing';
import { addDays, daysFrom, isTransferChange, openChanges } from './tripProgress';
import type { ArrivalRowVO, FinalConfirmationVO, OrderTripDetailsVO, TravelLegVO } from './types';

export interface ArrivalOrder {
  orderId: string | number;
  orderNo: string;
  leadName: string;
  departureDate?: string;
  returnDate?: string;
  /** First and last city of the trip (when no hotel is known yet) */
  firstCity?: string;
  lastCity?: string;
  details: OrderTripDetailsVO | null;
  confirmation: FinalConfirmationVO | null;
}

const hotelOn = (conf: FinalConfirmationVO | null, order: ArrivalOrder, date: string, type: ArrivalRowVO['type']) => {
  const hotels = conf?.hotels || [];
  if (!hotels.length) return undefined;
  const dep = String(order.departureDate || '').slice(0, 10);
  const day = dep ? daysFrom(dep, date) + 1 : 1;
  // Arrival: the hotel of that night; departure: the hotel of the night before
  const night = type === 'ARRIVAL' ? day : day - 1;
  return (hotels.find(h => night >= h.fromDay && night <= h.toDay) || (type === 'ARRIVAL' ? hotels[0] : hotels[hotels.length - 1]))?.name;
};

export const buildArrivalRows = (orders: ArrivalOrder[], from: string, to: string): ArrivalRowVO[] => {
  const rows = new Map<string, ArrivalRowVO>();
  orders.forEach(order => {
    const changed = openChanges(order.details).some(isTransferChange);
    const guide = order.confirmation?.guides.find(g => g.name);
    const driver = order.confirmation?.drivers.find(d => d.name);
    (order.details?.travellers || []).forEach(tr => {
      (['ARRIVAL', 'DEPARTURE'] as const).forEach(type => {
        const leg: TravelLegVO | undefined = type === 'ARRIVAL' ? tr.arrival : tr.departure;
        const own = type === 'ARRIVAL' ? tr.ownArrival : tr.ownDeparture;
        // Own arrangements without a date: on the first / last day of the trip
        const date = leg?.date || (own ? String((type === 'ARRIVAL' ? order.departureDate : order.returnDate) || '').slice(0, 10) : '');
        if (!date || date < from || date > to) return;
        const key = `${order.orderId}|${type}|${date}|${own ? 'own' : `${leg?.number || ''}|${leg?.time || ''}`}`;
        const row = rows.get(key);
        const name = tr.name || `#${tr.travelerNo}`;
        if (row) {
          row.guests += 1;
          row.names.push(name);
          return;
        }
        rows.set(key, {
          type,
          date,
          time: own ? undefined : leg?.time,
          orderId: order.orderId,
          orderNo: order.orderNo,
          leadName: order.leadName,
          guests: 1,
          names: [name],
          mode: leg?.mode || 'FLIGHT',
          number: own ? undefined : leg?.number,
          place: own ? undefined : leg?.place,
          terminal: own ? undefined : leg?.terminal,
          otherEnd: own ? undefined : leg?.otherEnd,
          city: type === 'ARRIVAL' ? order.firstCity : order.lastCity,
          hotel: hotelOn(order.confirmation, order, date, type),
          guide: guide?.name,
          guidePhone: guide?.phone,
          driver: driver?.name,
          driverPhone: driver?.phone,
          own: !!own,
          changed
        });
      });
    });
  });
  return [...rows.values()].toSorted((a, b) => `${a.date} ${a.time || '99'} ${a.type}`.localeCompare(`${b.date} ${b.time || '99'} ${b.type}`));
};

/** Every date from `from` to `to` (inclusive), for headings of empty days */
export const datesBetween = (from: string, to: string): string[] => {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d);
  return out;
};

const weekday = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });

/** One line per arrival / departure, grouped by day: the text for the local operator and guide */
export const arrivalsText = (rows: ArrivalRowVO[], from: string, to: string, t: Translate = plainT): string => {
  const lines: string[] = [t('arTextTitle', { from, to })];
  const byDate = new Map<string, ArrivalRowVO[]>();
  rows.forEach(r => byDate.set(r.date, [...(byDate.get(r.date) || []), r]));
  [...byDate.keys()].toSorted().forEach(date => {
    lines.push('', `${date} (${weekday(date)})`);
    (byDate.get(date) || []).forEach(r => {
      const what = r.own ? t('arOwn') : [r.number, r.time, [r.place, r.terminal].filter(Boolean).join(' ')].filter(Boolean).join(' ');
      const people = t('arGuests', { n: r.guests });
      const extra = [r.hotel && `${t('arHotel')}: ${r.hotel}`, r.guide && `${t('arGuide')}: ${r.guide}${r.guidePhone ? ` ${r.guidePhone}` : ''}`, r.driver && `${t('arDriver')}: ${r.driver}${r.driverPhone ? ` ${r.driverPhone}` : ''}`]
        .filter(Boolean)
        .join('; ');
      lines.push(`- ${t(r.type === 'ARRIVAL' ? 'arArrive' : 'arLeave')} ${what} | ${r.leadName} (${people}: ${r.names.join(', ')}) | ${r.orderNo}${extra ? ` | ${extra}` : ''}${r.changed ? ` | ${t('arChangedText')}` : ''}`);
    });
  });
  if (!rows.length) lines.push('', t('arNone'));
  return lines.join('\n');
};
