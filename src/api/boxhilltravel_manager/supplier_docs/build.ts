/**
 * Which supplier documents an order needs, and their content in the supplier's language. All from
 * the order: the accepted cost sheet (days, library records, rates), the to-book list, the trip
 * details and the final confirmation. Selling prices are never used; a supplier's own agreed price
 * (cost) is shown only when staff switch it on and may see costs.
 */
import type { OrderCostSnapshotVO, BookingItemVO } from '../order_ops/types';
import { type CostingDay, dayPlace, lineTotal } from '../resource/costing';
import type { AnyResource, ResourceType } from '../resource/types';
import { buildArrivalRows } from '../order_trip/arrivals';
import { addDays, travellersWithDetails } from '../order_trip/tripProgress';
import type { FinalConfirmationVO, OrderTripDetailsVO, TravellerTripVO } from '../order_trip/types';
import { docT } from './docText';
import type { DocBlock, DocLanguage, DocType, RenderedDoc, SupplierContactVO, SupplierDoc } from './types';

export interface DocOrder {
  id: string | number;
  orderNo: string;
  leadName: string;
  departureDate?: string;
  returnDate?: string;
  travellers: Array<{ travelerNo: number; name: string; passportNumber?: string; nationality?: string }>;
}

export interface DocContext {
  order: DocOrder;
  snapshot: OrderCostSnapshotVO | null;
  bookingItems: BookingItemVO[];
  details: OrderTripDetailsVO | null;
  confirmation: FinalConfirmationVO | null;
  /** May see supplier prices (cost permission) */
  canSeeCost: boolean;
}

type Rec = AnyResource & { id: string | number };

/** Short stable hash of the data a document depends on */
export const fingerprintOf = (value: unknown): string => {
  const text = JSON.stringify(value);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

const helpers = (ctx: DocContext) => {
  const snap = ctx.snapshot?.sheet.snapshot;
  const inputs = ctx.snapshot?.sheet.inputs;
  const days: CostingDay[] = (ctx.snapshot?.days || []).toSorted((a, b) => a.dayNumber - b.dayNumber);
  const dep = String(ctx.order.departureDate || days[0]?.dayDate || '').slice(0, 10);
  const dateOf = (dayNumber: number) => days.find(d => d.dayNumber === dayNumber)?.dayDate || (dep ? addDays(dep, dayNumber - 1) : '');
  const dayOf = (dayNumber: number) => days.find(d => d.dayNumber === dayNumber);
  const countryOf = (place?: string | number) => (place === undefined || place === null ? '' : String(snap?.cityCountry[String(place)] ?? place));
  const placeName = (place?: string | number) => (place === undefined || place === null ? '' : snap?.placeNames[String(place)] || String(place));
  const isChina = (country: string) => snap?.rateCards[country]?.currency === 'CNY' || /china|中国/i.test(placeName(country));
  const records = (type: ResourceType) => (snap?.resources || []).filter(r => r.type === type);
  const record = (type: ResourceType, pred: (r: Rec) => boolean) => records(type).find(r => pred(r.record as Rec))?.record as Rec | undefined;
  const travellers: TravellerTripVO[] = travellersWithDetails(
    ctx.order.travellers.map(t => ({ travelerNo: t.travelerNo, name: t.name })),
    ctx.details
  );
  const level = ctx.snapshot?.acceptedLevel;
  const lines = (ctx.snapshot?.sheet.lines || []).filter(l => !l.level || l.level === level);
  /** Supplier cost of the record's lines, in the country's supplier currency */
  const priceOf = (pred: (line: (typeof lines)[number]) => boolean, country: string) => {
    const usd = lines.filter(pred).reduce((sum, l) => sum + lineTotal(l), 0);
    const card = snap?.rateCards[country];
    const currency = card?.currency || 'USD';
    const rate = currency === 'USD' ? 1 : Number(card?.exchangeRates?.[currency]) || 0;
    return usd > 0 && rate > 0 ? `${currency} ${Math.round(usd * rate).toLocaleString('en-US')}` : '';
  };
  const langOf = (rec: Rec | undefined, country: string): DocLanguage => {
    const own = rec?.docLanguage as DocLanguage | undefined;
    if (own && ['zh', 'en', 'vi'].includes(own)) return own;
    return isChina(country) ? 'zh' : 'en';
  };
  const contactOf = (rec?: Rec): SupplierContactVO => ({
    supplierName: rec?.supplierName || rec?.nameLocal || rec?.name,
    name: rec?.contactName,
    phone: rec?.contactPhone,
    wechat: rec?.contactWechat,
    whatsapp: rec?.contactWhatsapp,
    email: rec?.contactEmail
  });
  const itemCountry = (item: BookingItemVO) => {
    const day = dayOf(item.dayNumber);
    return countryOf(day ? dayPlace(day) : undefined);
  };
  /** Hotel of the night of `night` (confirmation first, then the to-book list) */
  const hotelOnNight = (night: number) =>
    ctx.confirmation?.hotels.find(h => night >= h.fromDay && night <= h.toDay)?.name ||
    ctx.bookingItems.find(i => i.type === 'HOTEL' && night >= i.dayNumber && night <= (i.toDayNumber ?? i.dayNumber))?.title ||
    '';
  const meetingTime = (dayNumber: number) => ctx.confirmation?.meetings.find(m => m.dayNumber === dayNumber)?.time;
  const guideCount = inputs?.withGuide ? 1 : 0;
  return { snap, inputs, days, dateOf, dayOf, countryOf, placeName, record, travellers, priceOf, langOf, contactOf, itemCountry, hotelOnNight, meetingTime, guideCount, lines };
};

const flightsKey = (travellers: TravellerTripVO[]) => travellers.map(t => [t.ownArrival, t.arrival, t.ownDeparture, t.departure]);

/** The documents this order needs (one per hotel stay / restaurant, one vehicle order and guide sheet per country) */
export const planDocs = (ctx: DocContext): SupplierDoc[] => {
  if (!ctx.snapshot) return [];
  const h = helpers(ctx);
  const names = h.travellers.map(t => t.name);
  const docs: SupplierDoc[] = [];
  const room = [ctx.details?.roomType, ctx.details?.roomNote, h.inputs?.rooms];

  ctx.bookingItems
    .filter(i => i.type === 'HOTEL')
    .forEach(item => {
      const rec = h.record('HOTEL', r => r.name === item.title || r.name === item.supplier);
      const country = h.itemCountry(item);
      docs.push({
        key: `HOTEL:${item.key}`,
        type: 'HOTEL',
        supplierLabel: rec?.name || item.title,
        contact: h.contactOf(rec),
        defaultLanguage: h.langOf(rec, country),
        bookingKeys: [item.key],
        dayNumber: item.dayNumber,
        fingerprint: fingerprintOf([names, room, item.dayNumber, item.toDayNumber, h.dateOf(item.dayNumber), item.dayNumber === 1 ? flightsKey(h.travellers).map(f => f.slice(0, 2)) : 0]),
        hasPrice: ctx.canSeeCost && !!rec && !!h.priceOf(l => l.category === 'HOTEL' && String(l.source?.id) === String(rec.id), country)
      });
    });

  const byCountry = (types: string[]) => {
    const map = new Map<string, BookingItemVO[]>();
    ctx.bookingItems.filter(i => types.includes(i.type)).forEach(i => map.set(h.itemCountry(i), [...(map.get(h.itemCountry(i)) || []), i]));
    return map;
  };
  byCountry(['VEHICLE', 'TRANSFER']).forEach((items, country) => {
    const rec = h.record('VEHICLE', r => String(r.countryId) === country);
    docs.push({
      key: `VEHICLE:${country}`,
      type: 'VEHICLE',
      supplierLabel: rec?.supplierName || rec?.name || h.placeName(country),
      contact: h.contactOf(rec),
      defaultLanguage: h.langOf(rec, country),
      bookingKeys: items.map(i => i.key),
      dayNumber: items[0].dayNumber,
      fingerprint: fingerprintOf([names.length, flightsKey(h.travellers), items.map(i => [i.key, i.detail]), h.dateOf(1)]),
      hasPrice: ctx.canSeeCost && !!h.priceOf(l => ['VEHICLE', 'TRANSFER'].includes(l.category), country)
    });
  });
  byCountry(['GUIDE']).forEach((items, country) => {
    const rec = h.record('GUIDE', r => String(r.countryId) === country);
    docs.push({
      key: `GUIDE:${country}`,
      type: 'GUIDE',
      supplierLabel: rec?.supplierName || rec?.name || h.placeName(country),
      contact: h.contactOf(rec),
      defaultLanguage: h.langOf(rec, country),
      bookingKeys: items.map(i => i.key),
      dayNumber: items[0].dayNumber,
      fingerprint: fingerprintOf([names, flightsKey(h.travellers), h.travellers.map(t => [t.diet, t.allergies, t.health, t.mobility]), room, h.dateOf(1)]),
      hasPrice: ctx.canSeeCost && !!h.priceOf(l => l.category === 'GUIDE', country)
    });
  });
  ctx.bookingItems
    .filter(i => i.type === 'RESTAURANT')
    .forEach(item => {
      const id = item.key.split(':').pop();
      const rec = h.record('RESTAURANT', r => String(r.id) === id);
      const country = h.itemCountry(item);
      docs.push({
        key: `RESTAURANT:${item.key}`,
        type: 'RESTAURANT',
        supplierLabel: rec?.name || item.title,
        contact: h.contactOf(rec),
        defaultLanguage: h.langOf(rec, country),
        bookingKeys: [item.key],
        dayNumber: item.dayNumber,
        fingerprint: fingerprintOf([names.length, h.travellers.map(t => [t.diet, t.allergies]), h.dateOf(item.dayNumber)]),
        hasPrice: ctx.canSeeCost && !!rec && !!h.priceOf(l => String(l.source?.id) === String(rec.id) && l.source?.type === 'RESTAURANT', country)
      });
    });
  const tickets = ctx.bookingItems.filter(i => i.type === 'TICKET' || i.type === 'TRANSPORT');
  if (tickets.length) {
    const country = h.itemCountry(tickets[0]);
    docs.push({
      key: 'TICKETS',
      type: 'TICKETS',
      supplierLabel: '',
      contact: {},
      defaultLanguage: h.langOf(undefined, country),
      bookingKeys: tickets.map(i => i.key),
      dayNumber: tickets[0].dayNumber,
      fingerprint: fingerprintOf([ctx.order.travellers.map(t => [t.name, t.passportNumber, t.nationality]), tickets.map(i => i.key), h.dateOf(1)]),
      hasPrice: false
    });
  }
  const firstCountry = h.countryOf(h.days[0] ? dayPlace(h.days[0]) : undefined);
  docs.push({
    key: 'ARRIVALS',
    type: 'ARRIVALS',
    supplierLabel: '',
    contact: {},
    defaultLanguage: h.langOf(undefined, firstCountry),
    bookingKeys: [],
    dayNumber: 0,
    fingerprint: fingerprintOf([names, flightsKey(h.travellers)]),
    hasPrice: false
  });
  docs.push({ key: 'WELCOME_SIGN', type: 'WELCOME_SIGN', supplierLabel: '', contact: {}, defaultLanguage: 'en', bookingKeys: [], dayNumber: 0, fingerprint: fingerprintOf([ctx.order.leadName, names.length]), hasPrice: false });
  const order: DocType[] = ['HOTEL', 'VEHICLE', 'GUIDE', 'RESTAURANT', 'TICKETS', 'ARRIVALS', 'WELCOME_SIGN'];
  return docs.toSorted((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || a.dayNumber - b.dayNumber);
};

/** Documents that track a status with the supplier (the welcome sign is print only) */
export const hasStatus = (doc: SupplierDoc) => doc.type !== 'WELCOME_SIGN';

const minus = (time: string | undefined, hours: number) => {
  if (!time || !/^\d{1,2}:\d{2}$/.test(time)) return '';
  const [hh, mm] = time.split(':').map(Number);
  const total = (hh * 60 + mm - hours * 60 + 24 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

export const renderDoc = (doc: SupplierDoc, ctx: DocContext, lang: DocLanguage, showPrice = false): RenderedDoc => {
  const t = docT(lang);
  const h = helpers(ctx);
  const n = h.travellers.length;
  const names = h.travellers.map(tr => tr.name).join(', ');
  const blocks: DocBlock[] = [];
  const head: Array<[string, string]> = [];
  const contact = [doc.contact.name, doc.contact.phone, doc.contact.wechat && `WeChat ${doc.contact.wechat}`, doc.contact.whatsapp && `WhatsApp ${doc.contact.whatsapp}`, doc.contact.email].filter(Boolean).join(' · ');
  if (doc.contact.supplierName || doc.supplierLabel) head.push([t('to'), doc.contact.supplierName || doc.supplierLabel]);
  if (contact) head.push([t('contact'), contact]);
  head.push([t('ourRef'), ctx.order.orderNo], [t('leadGuest'), ctx.order.leadName]);
  const leg = (tr: TravellerTripVO, dir: 'arrival' | 'departure') => {
    if (dir === 'arrival' ? tr.ownArrival : tr.ownDeparture) return t('own');
    const l = tr[dir];
    return l?.date ? [l.number, l.date, l.time, l.place].filter(Boolean).join(' ') : t('noneYet');
  };
  const dietOf = (tr: TravellerTripVO) => [tr.diet && tr.diet !== 'NONE' ? t(tr.diet) : '', tr.allergies].filter(Boolean).join(', ');
  const item = ctx.bookingItems.find(i => doc.bookingKeys[0] === i.key);
  const country = item ? h.itemCountry(item) : '';

  switch (doc.type) {
    case 'HOTEL': {
      const from = item?.dayNumber ?? 1;
      const to = item?.toDayNumber ?? from;
      const rec = h.record('HOTEL', r => r.name === doc.supplierLabel);
      const rooms = Number(h.inputs?.rooms) || Math.ceil(n / 2);
      const first = h.travellers.find(tr => tr.arrival?.time && !tr.ownArrival)?.arrival;
      const requests = [
        ctx.details?.roomNote,
        ...h.travellers.filter(tr => tr.allergies).map(tr => `${tr.name}: ${tr.allergies}`),
        ...h.travellers.filter(tr => tr.mobility).map(tr => `${tr.name}: ${tr.mobility}`)
      ].filter(Boolean) as string[];
      const rows: Array<[string, string]> = [
        ...head,
        [t('checkIn'), h.dateOf(from)],
        [t('checkOut'), h.dateOf(to + 1)],
        [t('nights'), String(to - from + 1)],
        [t('rooms'), t('roomsValue', { n: rooms, type: ctx.details?.roomType ? t(ctx.details.roomType) : t('noneYet') })],
        [t('guests'), t('guestsValue', { n, names })],
        [t('breakfast'), rec?.breakfastIncluded === false ? t('notIncluded') : t('included')]
      ];
      if (from === 1 && first) rows.push([t('arrival'), t('arrivalValue', { time: first.time || '', flight: first.number || '', airport: first.place || '' })]);
      if (requests.length) rows.push([t('requests'), requests.join('; ')]);
      if (showPrice && rec) rows.push([t('agreedPrice'), h.priceOf(l => l.category === 'HOTEL' && String(l.source?.id) === String(rec.id), country)]);
      blocks.push({ kind: 'fields', rows }, { kind: 'list', items: [t('pleaseConfirm')] });
      break;
    }
    case 'VEHICLE': {
      const keys = new Set(doc.bookingKeys);
      const items = ctx.bookingItems.filter(i => keys.has(i.key));
      const lastDay = h.days.at(-1)?.dayNumber ?? 0;
      const arrival = h.travellers.find(tr => tr.arrival?.date && !tr.ownArrival)?.arrival;
      const departure = h.travellers.find(tr => tr.departure?.date && !tr.ownDeparture)?.departure;
      const body = [...new Set(items.map(i => i.dayNumber))]
        .toSorted((a, b) => a - b)
        .map(day => {
          const dayItems = items.filter(i => i.dayNumber === day);
          const vehicle = dayItems.map(i => i.detail).filter(Boolean)[0] || '';
          const city = dayItems[0]?.cityName || '';
          let time = h.meetingTime(day) || '09:00';
          let place = t('hotelOf', { name: h.hotelOnNight(day - 1) || h.hotelOnNight(day) });
          let flight = '';
          if (day === 1 && arrival) {
            time = t('afterLanding', { time: arrival.time || '', time0: arrival.time || '' });
            place = t('airport', { airport: [arrival.place, arrival.terminal].filter(Boolean).join(' ') });
            flight = arrival.number || '';
          } else if (day === lastDay && departure) {
            time = t('beforeFlight', { time: minus(departure.time, 3), flight: departure.number || '', time0: departure.time || '' });
            flight = departure.number || '';
          }
          return [`${t('day')} ${day} · ${h.dateOf(day)}`, city, time, place, vehicle, flight, String(n + h.guideCount)];
        });
      blocks.push({ kind: 'fields', rows: head });
      blocks.push({ kind: 'table', head: [t('date'), t('city'), t('pickup'), t('pickupPlace'), t('vehicle'), t('flight'), t('guestCount')], body });
      if (showPrice) blocks.push({ kind: 'fields', rows: [[t('agreedPrice'), h.priceOf(l => ['VEHICLE', 'TRANSFER'].includes(l.category), country)]] });
      blocks.push({ kind: 'list', items: [t('pleaseConfirm')] });
      break;
    }
    case 'GUIDE': {
      const tickets = ctx.bookingItems.filter(i => i.type === 'TICKET');
      const vehicle = h.record('VEHICLE', () => true);
      const driver = ctx.confirmation?.drivers.find(d => d.name);
      const mealsOf = (day: CostingDay) => {
        const codes: string[] = JSON.parse(day.meals || '[]');
        const restaurants = (day.activities || []).filter(a => a.resourceType === 'RESTAURANT').map(a => h.record('RESTAURANT', r => String(r.id) === String(a.resourceId))?.name || a.title);
        return [...codes.filter(c => c === '2' || c === '3').map(c => t(c === '2' ? 'lunch' : 'dinner')), ...restaurants].join(', ');
      };
      blocks.push({ kind: 'fields', rows: [...head, [t('guests'), t('guestsValue', { n, names })], [t('emergency'), ctx.confirmation?.emergencyNumber || t('noneYet')]] });
      blocks.push({ kind: 'table', title: t('guestList'), head: [t('name'), t('arrives'), t('departs')], body: h.travellers.map(tr => [tr.name || '', leg(tr, 'arrival'), leg(tr, 'departure')]) });
      blocks.push({
        kind: 'table',
        title: t('plan'),
        head: [t('day'), t('city'), t('plan'), t('hotel'), t('meals'), t('meeting')],
        body: h.days.map(day => [
          `${day.dayNumber} · ${h.dateOf(day.dayNumber)}`,
          h.placeName(dayPlace(day)),
          (day.activities || []).filter(a => a.resourceType !== 'RESTAURANT').map(a => a.title).join(', ') || t('freeTime'),
          h.hotelOnNight(day.dayNumber),
          mealsOf(day),
          h.meetingTime(day.dayNumber) || ''
        ])
      });
      if (tickets.length) blocks.push({ kind: 'list', title: t('ticketsToBuy'), items: tickets.map(i => `${h.dateOf(i.dayNumber)} ${t('ticketsValue', { title: i.title, n })}`) });
      const notes = h.travellers.map(tr => [tr.name, [dietOf(tr), tr.health, tr.mobility].filter(Boolean).join('; ')]).filter(([, v]) => v);
      blocks.push({ kind: 'list', title: t('foodHealth'), items: notes.length ? notes.map(([a, b]) => `${a}: ${b}`) : [t('noDiet')] });
      const d = driver?.name ? `${driver.name} ${driver.phone || ''}` : [vehicle?.supplierName, vehicle?.contactPhone].filter(Boolean).join(' ');
      if (d) blocks.push({ kind: 'fields', rows: [[t('driver'), d]] });
      if (showPrice) blocks.push({ kind: 'fields', rows: [[t('agreedPrice'), h.priceOf(l => l.category === 'GUIDE', country)]] });
      break;
    }
    case 'RESTAURANT': {
      const day = item ? h.dayOf(item.dayNumber) : undefined;
      const rec = h.record('RESTAURANT', r => String(r.id) === item?.key.split(':').pop());
      const codes: string[] = JSON.parse(day?.meals || '[]');
      const meal = String(rec?.mealTypes || '').split(',')[0] === 'LUNCH' || (codes.includes('2') && !codes.includes('3')) ? t('lunch') : t('dinner');
      const diets = h.travellers.map(tr => [tr.name, dietOf(tr)]).filter(([, v]) => v);
      const rows: Array<[string, string]> = [
        ...head,
        [t('date'), `${item ? h.dateOf(item.dayNumber) : ''} · ${meal}`],
        [t('guestCount'), String(n + h.guideCount)],
        [t('mealStandard'), t('setMenu', { cuisine: rec?.cuisine || '' })],
        [t('diet'), diets.length ? diets.map(([a, b]) => `${a}: ${b}`).join('; ') : t('noDiet')]
      ];
      if (showPrice && rec) rows.push([t('agreedPrice'), h.priceOf(l => String(l.source?.id) === String(rec.id) && l.source?.type === 'RESTAURANT', country)]);
      blocks.push({ kind: 'fields', rows }, { kind: 'list', items: [t('pleaseConfirm')] });
      break;
    }
    case 'TICKETS': {
      const keys = new Set(doc.bookingKeys);
      const items = ctx.bookingItems.filter(i => keys.has(i.key));
      blocks.push({ kind: 'fields', rows: [[t('ourRef'), ctx.order.orderNo], [t('leadGuest'), ctx.order.leadName]] });
      const entrance = items.filter(i => i.type === 'TICKET');
      const transport = items.filter(i => i.type === 'TRANSPORT');
      if (entrance.length) blocks.push({ kind: 'table', title: t('entrance'), head: [t('date'), t('item'), t('quantity')], body: entrance.map(i => [h.dateOf(i.dayNumber), i.title, String(n + h.guideCount)]) });
      if (transport.length) blocks.push({ kind: 'table', title: t('transport'), head: [t('date'), t('item'), t('quantity')], body: transport.map(i => [h.dateOf(i.dayNumber), `${i.title} ${i.detail}`.trim(), String(n + h.guideCount)]) });
      blocks.push({ kind: 'table', title: t('passengers'), head: [t('name'), t('passport'), t('nationality')], body: ctx.order.travellers.map(tr => [tr.name, tr.passportNumber || t('noneYet'), tr.nationality || '']) });
      break;
    }
    case 'ARRIVALS': {
      const rows = buildArrivalRows(
        [{ orderId: ctx.order.id, orderNo: ctx.order.orderNo, leadName: ctx.order.leadName, departureDate: ctx.order.departureDate, returnDate: ctx.order.returnDate, details: ctx.details && { ...ctx.details, travellers: h.travellers }, confirmation: ctx.confirmation }],
        '0000-01-01',
        '9999-12-31'
      );
      blocks.push({ kind: 'fields', rows: [[t('ourRef'), ctx.order.orderNo], [t('leadGuest'), ctx.order.leadName]] });
      blocks.push({
        kind: 'table',
        head: [t('date'), t('time'), '', t('flight'), t('pickupPlace'), t('guestCount'), t('name'), t('hotel')],
        body: rows.map(r => [r.date, r.time || '', t(r.type === 'ARRIVAL' ? 'arrives' : 'departs'), r.own ? t('own') : r.number || '', [r.place, r.terminal].filter(Boolean).join(' '), String(r.guests), r.names.join(', '), r.hotel || ''])
      });
      break;
    }
    case 'WELCOME_SIGN':
      blocks.push({ kind: 'sign', lines: [t('company'), t('welcome'), ctx.order.leadName.toUpperCase(), t('partyOf', { n })] });
      break;
  }
  return { title: `${t(`title${doc.type}`)} · ${ctx.order.orderNo}`, blocks };
};

/** "Copy as text" for WeChat / WhatsApp */
export const docToText = (doc: RenderedDoc): string => {
  const out: string[] = [doc.title];
  doc.blocks.forEach(b => {
    out.push('');
    if (b.kind === 'fields') b.rows.forEach(([k, v]) => out.push(`${k}: ${v}`));
    if (b.kind === 'list') {
      if (b.title) out.push(`${b.title}:`);
      b.items.forEach(i => out.push(b.title ? `- ${i}` : i));
    }
    if (b.kind === 'table') {
      if (b.title) out.push(`${b.title}:`);
      b.body.forEach(row => out.push(`- ${row.filter(Boolean).join(' | ')}`));
    }
    if (b.kind === 'sign') out.push(...b.lines);
  });
  return out.join('\n');
};

const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The document as HTML (escaped), without the page around it: the preview shows it inline */
export const docBodyHtml = (doc: RenderedDoc): string => {
  const sign = doc.blocks.some(b => b.kind === 'sign');
  return `${sign ? '' : `<h3>${esc(doc.title)}</h3>`}${doc.blocks
    .map(b => {
      if (b.kind === 'sign') return `<div class="sign">${b.lines.map((l, i) => `<div class="s${i}">${esc(l)}</div>`).join('')}</div>`;
      const title = 'title' in b && b.title ? `<h4>${esc(b.title)}</h4>` : '';
      if (b.kind === 'fields') return `${title}<table class="fields">${b.rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>`;
      if (b.kind === 'list') return `${title}<ul>${b.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
      return `${title}<table><thead><tr>${b.head.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${b.body.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    })
    .join('')}`;
};

/** Printable page (print / save as PDF) */
export const docToHtml = (doc: RenderedDoc, lang: DocLanguage): string => {
  const sign = doc.blocks.some(b => b.kind === 'sign');
  const css = `body{font-family:-apple-system,'PingFang SC','Microsoft YaHei',Arial,sans-serif;font-size:12px;margin:18px;color:#222}h3{margin:0 0 10px}h4{margin:14px 0 6px}table{width:100%;border-collapse:collapse;margin-bottom:6px}th,td{border:1px solid #ccc;padding:5px 6px;text-align:left;vertical-align:top}thead th{background:#eef4fb}.fields th{width:160px;background:#f6f8fa;font-weight:600}ul{padding-left:18px}.sign{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:80vh;text-align:center}.sign .s0{font-size:28px;color:#2f6f73;font-weight:700}.sign .s1{font-size:36px;margin:12px 0}.sign .s2{font-size:72px;font-weight:800;letter-spacing:2px}.sign .s3{font-size:28px;margin-top:12px;color:#555}@page{size:${sign ? 'A4 landscape' : 'A4'};margin:12mm}`;
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"/><title>${esc(doc.title)}</title><style>${css}</style></head><body>${docBodyHtml(doc)}</body></html>`;
};

/** The document was sent and the data it used has changed since */
export const needsResend = (doc: SupplierDoc, state?: { status: string; sentFingerprint?: string }) =>
  !!state && state.status !== 'NOT_SENT' && !!state.sentFingerprint && state.sentFingerprint !== doc.fingerprint;
