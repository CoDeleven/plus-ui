<template>
  <article class="pp">
    <!-- Hero -->
    <header class="pp-hero" :style="heroImage ? { backgroundImage: `linear-gradient(rgba(15,23,42,.35), rgba(15,23,42,.65)), url(${heroImage})` } : undefined">
      <p class="pp-eyebrow">{{ T.personalQuote }}{{ customerName ? ` ${T.forName} ${customerName}` : '' }}</p>
      <h1>{{ version.headline || title || T.untitled }}</h1>
      <p v-if="version.headline && title" class="pp-subtitle">{{ title }}</p>
      <p class="pp-facts">
        <span v-if="dateRange">{{ dateRange }}</span>
        <span v-if="version.nights !== undefined && version.nights !== null">{{ version.nights + 1 }} {{ T.days }} / {{ version.nights }} {{ T.nights }}</span>
        <span>{{ travellers }}</span>
        <span v-if="version.hotelLevel">{{ hotelLevelText(version.hotelLevel) }}</span>
      </p>
      <p class="pp-ref">
        {{ T.reference }} {{ proposalNo || '—' }} · {{ T.version }} {{ version.versionNo || 1 }}
        <template v-if="validUntilText"> · {{ T.validUntil }} {{ validUntilText }}</template>
      </p>
    </header>

    <div v-if="version.expired" class="pp-banner pp-banner--expired">{{ T.expired }}</div>

    <!-- Cover message and intro -->
    <section v-if="version.customerMessage || version.introText" class="pp-card">
      <p v-if="version.customerMessage" class="pp-message">{{ version.customerMessage }}</p>
      <p v-if="version.introText" class="pp-intro">{{ version.introText }}</p>
    </section>

    <!-- Letter from the advisor -->
    <section v-if="version.advisorLetter" class="pp-letter">
      <div v-if="version.advisor?.name" class="pp-advisor">
        <img v-if="version.advisor.photoUrl" :src="version.advisor.photoUrl" alt="" class="pp-advisor-photo" />
        <span v-else class="pp-advisor-photo pp-advisor-initials">{{ initials(version.advisor.name) }}</span>
        <div>
          <strong>{{ version.advisor.name }}</strong>
          <span class="pp-muted">{{ [version.advisor.role, version.advisor.yearsExperience ? `${version.advisor.yearsExperience} ${T.yearsExperience}` : ''].filter(Boolean).join(' · ') }}</span>
        </div>
      </div>
      <p v-for="(para, i) in paragraphs(version.advisorLetter)" :key="i" class="pp-letter-para">{{ para }}</p>
      <p class="pp-letter-para">{{ T.warmRegards }}<br />{{ version.advisor?.name ? version.advisor.name.split(' ')[0] : '' }}</p>
    </section>

    <!-- Unique experiences -->
    <section v-if="version.highlights?.length" class="pp-section">
      <h2>{{ T.highlights }}</h2>
      <div class="pp-highlights">
        <div v-for="(item, i) in version.highlights.slice(0, 7)" :key="i" class="pp-highlight">
          <img v-if="item.imageUrl" :src="item.imageUrl" alt="" />
          <div v-else class="pp-highlight-img"></div>
          <strong>{{ item.title }}</strong>
          <span v-if="item.summary" class="pp-muted">{{ item.summary }}</span>
          <span v-if="item.dayNumber" class="pp-small pp-muted">{{ T.day }} {{ item.dayNumber }}</span>
        </div>
      </div>
    </section>

    <!-- Summary -->
    <section class="pp-summary">
      <div>
        <span class="pp-label">{{ T.totalPrice }}</span>
        <strong>{{ money(version.totalPrice) }}</strong>
        <span v-if="pp" class="pp-sub">{{ money(pp) }} {{ T.perPerson }}</span>
      </div>
      <div>
        <span class="pp-label">{{ T.payNow }}</span>
        <strong>{{ money(deposit.dueNow) }}</strong>
        <span class="pp-sub">{{ deposit.depositAllowed ? T.depositExplained : T.fullPayment }}</span>
      </div>
      <div>
        <span class="pp-label">{{ T.accommodation }}</span>
        <strong>{{ version.hotelLevel ? hotelLevelText(version.hotelLevel) : '—' }}</strong>
        <span v-if="version.roomArrangement" class="pp-sub">{{ version.roomArrangement }}</span>
      </div>
    </section>

    <!-- Day by day -->
    <section class="pp-section">
      <h2>{{ T.itinerary }}</h2>
      <p v-if="!version.days?.length" class="pp-muted">{{ T.noDays }}</p>
      <ol class="pp-days">
        <li v-for="day in version.days" :key="day.dayNumber" class="pp-day">
          <div class="pp-day-marker">{{ T.day }} {{ day.dayNumber }}</div>
          <div class="pp-day-body">
            <p class="pp-day-date">
              <span v-if="day.dayDate">{{ longDate(day.dayDate) }}</span>
              <span v-if="route(day)"> · {{ route(day) }}</span>
            </p>
            <h3>{{ day.title }}</h3>
            <p v-for="(leg, i) in day.transport" :key="`t${i}`" class="pp-leg">
              <strong>{{ MODE_TEXT[leg.mode] || leg.mode }}<template v-if="leg.number"> {{ leg.number }}</template></strong>
              {{ leg.from }} → {{ leg.to }}<template v-if="leg.departTime || leg.arriveTime"> · {{ leg.departTime || '' }}–{{ leg.arriveTime || '' }}</template>
              <template v-if="leg.className"> · {{ leg.className }}</template>
              <template v-if="leg.note"> · {{ leg.note }}</template>
            </p>
            <img v-if="imageOf(day.imageUrl)" class="pp-day-img" :src="imageOf(day.imageUrl)" alt="" />
            <p v-if="day.description" class="pp-day-desc">{{ day.description }}</p>
            <ul v-if="day.activities?.length" class="pp-acts">
              <li v-for="(act, i) in day.activities" :key="i">
                <strong>{{ act.title }}</strong>
                <span v-if="act.subtitle" class="pp-muted"> — {{ act.subtitle }}</span>
                <p v-if="act.description">{{ act.description }}</p>
                <p v-if="act.tip" class="pp-tip"><strong>{{ T.goodToKnow }}</strong> {{ act.tip }}</p>
              </li>
            </ul>
            <p class="pp-day-foot">
              <span v-if="mealText(day.meals)">{{ T.meals }}: {{ mealText(day.meals) }}</span>
              <span v-if="day.hotelName">{{ T.overnight }}: {{ day.hotelName }}<template v-if="day.hotelLevel"> ({{ hotelLevelText(day.hotelLevel) }})</template></span>
            </p>
          </div>
        </li>
      </ol>
    </section>

    <!-- Hotels -->
    <section v-if="hotels.length || version.hotelNotes" class="pp-section">
      <h2>{{ T.hotels }}</h2>
      <p v-if="version.hotelNotes" class="pp-muted">{{ version.hotelNotes }}</p>
      <table v-if="hotels.length" class="pp-table">
        <thead>
          <tr><th>{{ T.nightsCol }}</th><th>{{ T.hotel }}</th><th>{{ T.standard }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="hotel in hotels" :key="hotel.key">
            <td>{{ hotel.nights }}</td>
            <td>{{ hotel.name }}</td>
            <td>{{ hotelLevelText(hotel.level || version.hotelLevel) }}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <!-- Price -->
    <section class="pp-section">
      <h2>{{ T.price }}</h2>
      <table class="pp-table pp-price">
        <tbody>
          <tr><td>{{ T.tripPrice }} ({{ travellers }})</td><td>{{ money(version.totalPrice) }}</td></tr>
          <tr v-if="pp"><td>{{ T.perPersonLong }}</td><td>{{ money(pp) }}</td></tr>
          <tr class="pp-total"><td>{{ T.total }}</td><td>{{ money(version.totalPrice) }}</td></tr>
          <tr>
            <td>{{ deposit.depositAllowed ? T.depositNow : T.payInFull }}</td>
            <td>{{ money(deposit.dueNow) }}</td>
          </tr>
          <tr v-if="deposit.depositAllowed">
            <td>{{ T.balanceDue }} {{ longDate(deposit.balanceDueDate) }}</td>
            <td>{{ money(deposit.balance) }}</td>
          </tr>
        </tbody>
      </table>
      <p class="pp-muted pp-small">{{ T.priceNote }}</p>
    </section>

    <!-- Included / not included -->
    <section class="pp-section pp-two">
      <div>
        <h2>{{ T.included }}</h2>
        <ul class="pp-list pp-list--yes">
          <li v-for="(item, i) in filled(version.inclusions)" :key="i">{{ item }}</li>
        </ul>
        <p v-if="!filled(version.inclusions).length" class="pp-muted">—</p>
      </div>
      <div>
        <h2>{{ T.notIncluded }}</h2>
        <ul class="pp-list pp-list--no">
          <li v-for="(item, i) in filled(version.exclusions)" :key="i">{{ item }}</li>
        </ul>
        <p v-if="!filled(version.exclusions).length" class="pp-muted">—</p>
      </div>
    </section>

    <!-- Optional extras: never in the total or the deposit -->
    <section v-if="version.addOns?.length" class="pp-section">
      <h2>{{ T.addOns }}</h2>
      <p class="pp-muted">{{ T.addOnsIntro }}</p>
      <div v-for="(item, i) in version.addOns" :key="i" class="pp-addon">
        <div>
          <strong>{{ item.title }}</strong>
          <p v-if="item.description" class="pp-muted">{{ item.description }}</p>
          <span class="pp-small pp-muted">{{ [item.dayNumber ? `${T.day} ${item.dayNumber}` : '', item.durationText].filter(Boolean).join(' · ') }}</span>
        </div>
        <span class="pp-addon-price">{{ money(item.pricePerPerson) }} {{ T.perPerson }}</span>
      </div>
    </section>

    <!-- Terms -->
    <section class="pp-section">
      <h2>{{ T.cancellation }}</h2>
      <p class="pp-muted">{{ T.cancellationIntro }}</p>
      <table class="pp-table">
        <tbody>
          <tr v-for="band in CANCELLATION_BANDS" :key="band[0]"><td>{{ band[0] }}</td><td>{{ band[1] }}</td></tr>
        </tbody>
      </table>
      <p class="pp-muted pp-small">{{ T.policyRef }} {{ version.cancellationPolicyCode || DEFAULT_POLICY_CODE }}.</p>
    </section>

    <footer class="pp-actions">
      <p v-if="validUntilText">{{ T.validUntilLong }} {{ validUntilText }}.</p>
      <div>
        <button type="button" class="pp-btn pp-btn--primary" disabled>{{ T.accept }}</button>
        <button type="button" class="pp-btn" disabled>{{ T.requestChanges }}</button>
      </div>
      <p class="pp-muted pp-small">{{ T.previewOnly }}</p>
    </footer>
  </article>
</template>

<script setup lang="ts">
/**
 * The proposal as the customer sees it on the website (#142 2.4 customer VO): the same sections as
 * a personal quote page (day by day, hotels, price, included / not included, valid until,
 * cancellation terms). The website is in English, so this preview is too, whatever the admin
 * language. The internal note is never shown here.
 */
import { listByIds } from '@/api/system/oss';
import { getDestination } from '@/api/boxhilltravel_manager/destination';
import type { TmVersionDetailVO } from '@/api/boxhilltravel_manager/tm_proposal/types';
import { useDict } from '@/utils/dict';
import { parseMealValues } from '../../tour_editor/editorUtils';
import { DEFAULT_POLICY_CODE, depositPreview, formatMoney, perPerson } from '../tailorMade';

const props = defineProps<{
  version: Partial<TmVersionDetailVO>;
  title?: string;
  proposalNo?: string;
  customerName?: string;
}>();

const T = {
  personalQuote: 'Your personal trip proposal',
  forName: 'for',
  untitled: 'Tailor-made trip',
  days: 'days',
  nights: 'nights',
  reference: 'Ref.',
  version: 'version',
  validUntil: 'valid until',
  validUntilLong: 'This proposal is valid until',
  expired: 'This proposal has expired. Please contact us and we will send you an updated one.',
  totalPrice: 'Total price',
  perPerson: 'per person',
  perPersonLong: 'Price per person',
  payNow: 'To confirm',
  depositExplained: 'deposit, balance later',
  fullPayment: 'full payment',
  accommodation: 'Accommodation',
  itinerary: 'Day by day',
  noDays: 'The day-by-day plan will appear here.',
  day: 'Day',
  meals: 'Meals',
  overnight: 'Overnight',
  hotels: 'Your hotels',
  nightsCol: 'Nights',
  hotel: 'Hotel',
  standard: 'Standard',
  price: 'Price',
  tripPrice: 'Trip price',
  total: 'Total',
  depositNow: 'Deposit to confirm (USD 500 per person)',
  payInFull: 'Payment to confirm (full amount)',
  balanceDue: 'Balance due by',
  priceNote: 'The amount due is worked out again when you accept, with the same rules.',
  included: 'Included',
  notIncluded: 'Not included',
  cancellation: 'Cancellation terms',
  cancellationIntro: 'If you cancel, these charges apply to the trip price (days before departure, US Eastern Time):',
  policyRef: 'Policy',
  accept: 'Accept this proposal',
  requestChanges: 'Request changes',
  previewOnly: 'Preview only: the buttons work on the website.',
  yearsExperience: 'years of experience',
  warmRegards: 'Warm regards,',
  highlights: 'Unique experiences',
  goodToKnow: 'Good to know:',
  addOns: 'Optional extras',
  addOnsIntro: 'Not included in your price. Ask us to add any of them.'
};

/** Standard cancellation table (owner decision 2026-12-10, policy STD-2026-12-10) */
const CANCELLATION_BANDS: Array<[string, string]> = [
  ['90 days or more', '5%'],
  ['60–89 days', '10%'],
  ['30–59 days', '20%'],
  ['15–29 days', '50%'],
  ['0–14 days or no-show', '100%']
];

const MODE_TEXT: Record<string, string> = { TRAIN: 'Train', FLIGHT: 'Flight', CAR: 'Car', BOAT: 'Boat' };
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('');
/** Blank line = new paragraph */
const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean);

const HOTEL_TEXT: Record<string, string> = {
  STANDARD_3: '3-star / Standard',
  SUPERIOR_4: '4-star / Superior',
  DELUXE_5: '5-star / Deluxe',
  MIXED: 'Mixed standards'
};
const hotelLevelText = (code?: string) => (code ? HOTEL_TEXT[code] || code : '—');

/** English meal names (the website is in English); dict values 1/2/3 = breakfast/lunch/dinner */
const { dining } = toRefs<any>(useDict('dining'));
const MEAL_TEXT: Record<string, string> = { '1': 'Breakfast', '2': 'Lunch', '3': 'Dinner' };
const mealText = (meals?: string) =>
  parseMealValues(meals)
    .map(value => MEAL_TEXT[value] || (dining.value || []).find((d: DictDataOption) => String(d.value) === value)?.label || value)
    .join(', ');

const currency = computed(() => props.version.currency || 'USD');
const money = (value?: number | null) => formatMoney(value, currency.value);
const pp = computed(() => props.version.pricePerPerson ?? perPerson(props.version.totalPrice, props.version.adults, props.version.children));
const travellers = computed(() => {
  const adults = Number(props.version.adults) || 0;
  const children = Number(props.version.children) || 0;
  const parts = [`${adults} adult${adults === 1 ? '' : 's'}`];
  if (children) parts.push(`${children} child${children === 1 ? '' : 'ren'}`);
  return parts.join(', ');
});
const deposit = computed(() =>
  depositPreview({
    travellers: (Number(props.version.adults) || 0) + (Number(props.version.children) || 0),
    total: Number(props.version.totalPrice) || 0,
    startDate: props.version.startDate
  })
);

const longDate = (date?: string) => {
  if (!date) return '';
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};
const dateRange = computed(() => {
  const { startDate, endDate } = props.version;
  if (!startDate) return '';
  return endDate ? `${longDate(startDate)} – ${longDate(endDate)}` : longDate(startDate);
});
const validUntilText = computed(() => {
  if (props.version.validUntil) return longDate(props.version.validUntil);
  return '';
});

const filled = (list?: string[]) => (list || []).map(item => item?.trim()).filter(Boolean) as string[];

/* ---------- hotels: consecutive nights at the same hotel ---------- */
const hotels = computed(() => {
  const rows: Array<{ key: string; name: string; level?: string; nights: string }> = [];
  (props.version.days || []).forEach(day => {
    if (!day.hotelName) return;
    const last = rows[rows.length - 1];
    if (last && last.name === day.hotelName && last.level === day.hotelLevel) {
      last.nights = `${last.nights.split('–')[0]}–${day.dayNumber}`;
    } else {
      rows.push({ key: `${day.dayNumber}`, name: day.hotelName, level: day.hotelLevel, nights: `${day.dayNumber}` });
    }
  });
  return rows.map(row => ({ ...row, nights: `${T.day} ${row.nights}` }));
});

/* ---------- destination names and images (the version only has ids) ---------- */
const destinationNames = ref<Record<string, string>>({});
const imageUrls = ref<Record<string, string>>({});

const route = (day: { fromDestinationId?: string | number; toDestinationId?: string | number }) => {
  const from = day.fromDestinationId ? destinationNames.value[String(day.fromDestinationId)] : '';
  const to = day.toDestinationId ? destinationNames.value[String(day.toDestinationId)] : '';
  if (from && to && from !== to) return `${from} → ${to}`;
  return to || from || '';
};
const imageOf = (value?: string) => {
  if (!value) return '';
  if (/^https?:|^\//.test(value)) return value;
  return imageUrls.value[value.split(',')[0]] || '';
};
const heroImage = computed(() => (props.version.days || []).map(day => imageOf(day.imageUrl)).find(Boolean));

watch(
  () => props.version.days,
  async days => {
    const ids = new Set<string>();
    const ossIds = new Set<string>();
    (days || []).forEach(day => {
      [day.fromDestinationId, day.toDestinationId].forEach(id => id && !destinationNames.value[String(id)] && ids.add(String(id)));
      const first = day.imageUrl?.split(',')[0];
      if (first && !/^https?:|^\//.test(first) && !imageUrls.value[first]) ossIds.add(first);
    });
    await Promise.all(
      [...ids].map(async id => {
        try {
          const res = await getDestination(id);
          destinationNames.value = { ...destinationNames.value, [id]: res.data?.nameEn || res.data?.name || '' };
        } catch {
          /* name stays empty */
        }
      })
    );
    if (ossIds.size) {
      try {
        const res = await listByIds([...ossIds].join(','));
        const next = { ...imageUrls.value };
        (res.data || []).forEach(item => (next[String(item.ossId)] = item.url));
        imageUrls.value = next;
      } catch {
        /* no image */
      }
    }
  },
  { immediate: true, deep: true }
);
</script>

<style scoped>
.pp {
  max-width: 860px;
  margin: 0 auto;
  font-family: Georgia, 'Times New Roman', serif;
  color: #1f2937;
  line-height: 1.55;
}

.pp h1,
.pp h2,
.pp h3 {
  font-family: inherit;
  color: #0f172a;
}

.pp-hero {
  padding: 40px 32px;
  border-radius: 10px;
  color: #fff;
  background: linear-gradient(135deg, #0f3d3e, #1e5f74);
  background-size: cover;
  background-position: center;
}

.pp-hero h1 {
  margin: 6px 0 10px;
  font-size: 30px;
  color: #fff;
}

.pp-eyebrow {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.85;
}

.pp-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin: 0;
  font-size: 15px;
}

.pp-ref {
  margin: 12px 0 0;
  font-size: 12px;
  opacity: 0.8;
}

.pp-banner {
  margin-top: 12px;
  padding: 10px 14px;
  border-radius: 6px;
}

.pp-banner--expired {
  color: #991b1b;
  background: #fee2e2;
}

.pp-card {
  margin-top: 18px;
  padding: 18px 20px;
  border-left: 3px solid #1e5f74;
  background: #f8fafc;
}

.pp-message {
  margin: 0 0 8px;
  font-style: italic;
  white-space: pre-wrap;
}

.pp-intro {
  margin: 0;
  white-space: pre-wrap;
}

.pp-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 18px;
}

.pp-summary > div {
  display: flex;
  flex-direction: column;
  padding: 14px 16px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}

.pp-summary strong {
  font-size: 19px;
}

.pp-label {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #64748b;
}

.pp-sub {
  font-size: 13px;
  color: #64748b;
}

.pp-section {
  margin-top: 28px;
}

.pp-section h2 {
  margin: 0 0 12px;
  padding-bottom: 6px;
  font-size: 21px;
  border-bottom: 1px solid #e5e7eb;
}

.pp-days {
  margin: 0;
  padding: 0;
  list-style: none;
}

.pp-day {
  display: grid;
  grid-template-columns: 70px 1fr;
  gap: 14px;
  padding: 14px 0;
  border-bottom: 1px dashed #e5e7eb;
}

.pp-day-marker {
  font-size: 13px;
  font-weight: 700;
  color: #1e5f74;
  text-transform: uppercase;
}

.pp-day-date {
  margin: 0;
  font-size: 13px;
  color: #64748b;
}

.pp-day h3 {
  margin: 2px 0 6px;
  font-size: 18px;
}

.pp-day-img {
  display: block;
  width: 100%;
  max-height: 260px;
  margin: 6px 0 10px;
  border-radius: 6px;
  object-fit: cover;
}

.pp-day-desc {
  margin: 0 0 8px;
  white-space: pre-wrap;
}

.pp-subtitle {
  margin: -4px 0 10px;
  font-size: 16px;
  opacity: 0.9;
}

.pp-letter {
  margin-top: 18px;
  padding: 20px 22px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}

.pp-letter-para {
  margin: 0 0 10px;
  white-space: pre-wrap;
}

.pp-advisor {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.pp-advisor div {
  display: flex;
  flex-direction: column;
}

.pp-advisor-photo {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  object-fit: cover;
}

.pp-advisor-initials {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-weight: 700;
  background: #1e5f74;
}

.pp-highlights {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 12px;
}

.pp-highlight {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 14px;
}

.pp-highlight img,
.pp-highlight-img {
  width: 100%;
  height: 110px;
  margin-bottom: 6px;
  border-radius: 6px;
  object-fit: cover;
  background: linear-gradient(135deg, #cbd5e1, #e2e8f0);
}

.pp-leg {
  margin: 0 0 6px;
  padding: 6px 10px;
  font-size: 13px;
  border-radius: 6px;
  background: #f1f5f9;
}

.pp-tip {
  margin: 4px 0 0;
  padding: 4px 8px;
  font-size: 13px;
  border-left: 3px solid #d97706;
  background: #fffbeb;
}

.pp-addon {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-bottom: 1px solid #e5e7eb;
}

.pp-addon p {
  margin: 2px 0;
}

.pp-addon-price {
  white-space: nowrap;
  font-weight: 600;
}

.pp-acts {
  margin: 0 0 8px;
  padding-left: 18px;
}

.pp-acts p {
  margin: 2px 0 0;
  font-size: 14px;
}

.pp-day-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  margin: 0;
  font-size: 13px;
  color: #475569;
}

.pp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.pp-table th,
.pp-table td {
  padding: 8px 10px;
  text-align: left;
  border-bottom: 1px solid #e5e7eb;
}

.pp-price td:last-child {
  text-align: right;
  white-space: nowrap;
}


.pp-total td {
  font-weight: 700;
}

.pp-two {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
}

.pp-list {
  margin: 0;
  padding-left: 18px;
}

.pp-list--yes li::marker {
  content: '✓  ';
  color: #15803d;
}

.pp-list--no li::marker {
  content: '✕  ';
  color: #b91c1c;
}

.pp-muted {
  color: #64748b;
}

.pp-small {
  font-size: 12px;
}

.pp-actions {
  margin-top: 28px;
  padding: 18px 20px;
  border-radius: 8px;
  text-align: center;
  background: #f1f5f9;
}

.pp-actions div {
  display: flex;
  justify-content: center;
  gap: 10px;
  margin: 8px 0;
}

.pp-btn {
  padding: 10px 18px;
  border: 1px solid #1e5f74;
  border-radius: 6px;
  font: inherit;
  color: #1e5f74;
  background: #fff;
  cursor: not-allowed;
}

.pp-btn--primary {
  color: #fff;
  background: #1e5f74;
}

@media (max-width: 720px) {
  .pp-summary,
  .pp-two {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
