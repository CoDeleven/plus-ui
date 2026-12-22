/**
 * Demo data for the tailor-made mock (dev server only, see tmRequest.ts). Every name, email and
 * phone number here is made up.
 */
import type { EnquiryDetailVO, EnquiryNoteVO } from '@/api/boxhilltravel_manager/enquiry/types';
import type { TmDay, TmVersionDetailVO } from '@/api/boxhilltravel_manager/tm_proposal/types';

export interface MockProposal {
  id: number;
  proposalNo: string;
  enquiryId: number;
  customerUserId?: number;
  title: string;
  status: string;
  currentVersionId?: number;
  acceptedVersionId?: number;
  orderId?: number;
  orderNo?: string;
  createTime: string;
  accessToken: string;
}

export type MockEnquiry = Omit<EnquiryDetailVO, 'notes' | 'proposals'> & { id: number; readStatus?: number };
export type MockVersion = TmVersionDetailVO & { id: number; proposalId: number };

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const isoDateTime = (date: Date) => `${isoDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
const daysFromNow = (days: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 12, 0, 0);
  return date;
};

export const STAFF = [
  { userId: 1, nickName: 'Admin' },
  { userId: 3, nickName: 'Emma (Sales)' },
  { userId: 4, nickName: 'Leo (Sales)' }
];

/**
 * Destination ids used by the sample days. They only resolve to names if the destination table has
 * them (the screenshot script stubs them); otherwise the pickers just show the id.
 */
const DEST = { tokyo: 2001, kyoto: 2002, osaka: 2003 };

/** Japan sample itinerary used by "Copy days from tour" in the mock */
export const SAMPLE_TOUR_DAYS: Array<Omit<TmDay, 'dayNumber'>> = [
  {
    title: 'Arrive in Tokyo',
    description: 'Meet your driver at the airport and transfer to your hotel in Shinjuku. Free evening to explore.',
    toDestinationId: DEST.tokyo,
    meals: '[]',
    activities: [{ title: 'Private airport transfer', subtitle: 'About 60 minutes', tip: 'Your driver waits in the arrivals hall with a name sign.' }],
    transport: [{ mode: 'FLIGHT', number: 'NH 212', className: 'Economy', from: 'London Heathrow', to: 'Tokyo Haneda', departTime: '19:05', arriveTime: '15:20', note: 'Flight booked by you' }]
  },
  {
    title: 'Tokyo old and new',
    description: 'A full day with a local guide: Asakusa and Senso-ji in the morning, Meiji Shrine and Shibuya in the afternoon.',
    fromDestinationId: DEST.tokyo,
    toDestinationId: DEST.tokyo,
    meals: '["1"]',
    activities: [
      { title: 'Senso-ji Temple', subtitle: 'Guided visit', description: 'The oldest temple in Tokyo.', tip: 'Come before 9:00 to see it quiet; the shops open at 10:00.' },
      { title: 'Shibuya Crossing', subtitle: 'Free time' }
    ]
  },
  {
    title: 'Bullet train to Kyoto',
    description: 'Take the Shinkansen to Kyoto. Afternoon walk through the Gion district.',
    fromDestinationId: DEST.tokyo,
    toDestinationId: DEST.kyoto,
    meals: '["1"]',
    activities: [{ title: 'Shinkansen, reserved seats', subtitle: 'About 2 hours 15 minutes' }],
    transport: [{ mode: 'TRAIN', number: 'Nozomi 21', className: 'Ordinary car, reserved seats', from: 'Tokyo', to: 'Kyoto', departTime: '09:30', arriveTime: '11:45', note: 'Large bags go ahead by courier' }]
  },
  {
    title: 'Kyoto temples',
    description: 'Fushimi Inari in the early morning, then Kinkaku-ji and the Arashiyama bamboo grove.',
    fromDestinationId: DEST.kyoto,
    toDestinationId: DEST.kyoto,
    meals: '["1","2"]',
    activities: [{ title: 'Fushimi Inari Shrine', subtitle: 'Early start to avoid crowds' }]
  },
  {
    title: 'Depart from Osaka',
    description: 'Private transfer to Kansai airport for your flight home.',
    fromDestinationId: DEST.kyoto,
    toDestinationId: DEST.osaka,
    meals: '["1"]',
    activities: []
  }
];

export const SAMPLE_TOUR_INCLUSIONS = ['Hotels with daily breakfast', 'Private airport transfers', 'Shinkansen tickets (reserved seats)', 'English-speaking guide on touring days'];
export const SAMPLE_TOUR_EXCLUSIONS = ['International flights', 'Travel insurance', 'Lunches and dinners unless listed', 'Personal expenses'];

export const seedEnquiries = (): MockEnquiry[] => [
  {
    id: 101,
    createTime: isoDateTime(daysFromNow(-1, 9)),
    enquiryCategory: 'TAILOR_MADE',
    pipelineStatus: 'NEW',
    fullName: 'Olivia Carter',
    emailAddress: 'olivia.carter@example.com',
    phoneNumber: '+44 7700 900123',
    replyChannel: 'EMAIL',
    enquiryType: 'Tailor-made quote',
    message: 'We would like 12 days in Japan in October 2027, two adults, mid-range hotels. Interested in Kyoto and the Alps.',
    destination: 'Japan',
    tourId: 12,
    tourName: 'Classic Japan: Tokyo, Kyoto and Osaka',
    travelWhen: 'Oct 2027',
    startDate: isoDate(daysFromNow(290)),
    adults: 2,
    children: 0,
    budgetPerPerson: 'USD 5,000',
    sourcePage: 'tailor-made',
    readStatus: 0
  },
  {
    id: 102,
    createTime: isoDateTime(daysFromNow(-3, 14)),
    enquiryCategory: 'TAILOR_MADE',
    pipelineStatus: 'CONTACTED',
    fullName: 'Daniel Moreau',
    emailAddress: 'daniel.moreau@example.com',
    phoneNumber: '+33 6 12 34 56 78',
    replyChannel: 'WHATSAPP',
    enquiryType: 'Package Customisation',
    message: 'Family of four (two children aged 8 and 11). Vietnam and Cambodia over Easter.',
    destination: 'Vietnam, Cambodia',
    travelWhen: 'Apr 2027',
    adults: 2,
    children: 2,
    budgetPerPerson: 'USD 3,500',
    sourcePage: 'home',
    assigneeId: 3,
    assigneeName: 'Emma (Sales)',
    lastContactTime: isoDateTime(daysFromNow(-2, 11)),
    nextFollowUp: isoDate(daysFromNow(-1)),
    readStatus: 1
  },
  {
    id: 103,
    createTime: isoDateTime(daysFromNow(-9, 16)),
    enquiryCategory: 'TAILOR_MADE',
    pipelineStatus: 'PROPOSAL_SENT',
    fullName: 'Hannah Schmidt',
    emailAddress: 'hannah.schmidt@example.com',
    phoneNumber: '+49 151 2345678',
    replyChannel: 'EMAIL',
    enquiryType: 'Tailor-made quote',
    message: 'Honeymoon in Japan, 12 days, starting early October. 4-star hotels, one ryokan night please.',
    destination: 'Japan',
    tourId: 12,
    tourName: 'Classic Japan: Tokyo, Kyoto and Osaka',
    travelWhen: 'Oct 2027',
    startDate: isoDate(daysFromNow(280)),
    adults: 2,
    children: 0,
    budgetPerPerson: 'USD 5,500',
    sourcePage: 'tour page',
    assigneeId: 1,
    assigneeName: 'Admin',
    customerUserId: 55,
    customerName: 'Hannah Schmidt',
    customerEmail: 'hannah.schmidt@example.com',
    lastContactTime: isoDateTime(daysFromNow(-1, 15)),
    nextFollowUp: isoDate(daysFromNow(2)),
    readStatus: 1
  },
  {
    id: 104,
    createTime: isoDateTime(daysFromNow(-20, 10)),
    enquiryCategory: 'TAILOR_MADE',
    pipelineStatus: 'ACCEPTED',
    fullName: 'Liam O’Brien',
    emailAddress: 'liam.obrien@example.com',
    phoneNumber: '+353 85 123 4567',
    replyChannel: 'EMAIL',
    enquiryType: 'Tailor-made quote',
    message: 'China highlights for two, 10 days in May.',
    destination: 'China',
    travelWhen: 'May 2027',
    adults: 2,
    children: 0,
    assigneeId: 4,
    assigneeName: 'Leo (Sales)',
    customerUserId: 61,
    customerName: 'Liam O’Brien',
    customerEmail: 'liam.obrien@example.com',
    lastContactTime: isoDateTime(daysFromNow(-4, 10)),
    orderId: 9001,
    orderNo: 'BH2612050001',
    orderStatus: 0,
    readStatus: 1
  },
  {
    id: 105,
    createTime: isoDateTime(daysFromNow(-35, 12)),
    enquiryCategory: 'TAILOR_MADE',
    pipelineStatus: 'WON',
    fullName: 'Sophie Laurent',
    emailAddress: 'sophie.laurent@example.com',
    phoneNumber: '+33 7 98 76 54 32',
    replyChannel: 'WHATSAPP',
    enquiryType: 'Group Travel',
    message: 'Group of 6 friends, Silk Road, September.',
    destination: 'China (Silk Road)',
    travelWhen: 'Sep 2027',
    adults: 6,
    children: 0,
    assigneeId: 3,
    assigneeName: 'Emma (Sales)',
    orderId: 9002,
    orderNo: 'BH2611200007',
    orderStatus: 1,
    readStatus: 1
  },
  {
    id: 106,
    createTime: isoDateTime(daysFromNow(-28, 8)),
    enquiryCategory: 'TAILOR_MADE',
    pipelineStatus: 'LOST',
    fullName: 'Marco Rossi',
    emailAddress: 'marco.rossi@example.com',
    phoneNumber: '+39 333 123 4567',
    replyChannel: 'EMAIL',
    enquiryType: 'Tailor-made quote',
    message: 'Looking for a short trip to Thailand.',
    destination: 'Thailand',
    travelWhen: 'Jan 2027',
    adults: 2,
    children: 0,
    assigneeId: 4,
    assigneeName: 'Leo (Sales)',
    lostReason: 'PRICE',
    lostNote: 'Budget was lower than our 4-star options.',
    readStatus: 1
  },
  {
    id: 107,
    createTime: isoDateTime(daysFromNow(0, 8)),
    enquiryCategory: 'GENERAL',
    pipelineStatus: 'NEW',
    fullName: 'Aisha Khan',
    emailAddress: 'aisha.khan@example.com',
    phoneNumber: '+971 50 123 4567',
    replyChannel: 'EMAIL',
    enquiryType: 'Booking question',
    message: 'Can I change the name of a traveller on my booking?',
    adults: 1,
    children: 0,
    readStatus: 0
  }
];

export const seedNotes = (): Array<EnquiryNoteVO & { id: number; enquiryId: number }> => [
  { id: 1, enquiryId: 102, noteType: 'CALL', content: 'Called on WhatsApp. They prefer a slower pace with the kids, beaches at the end.', createByName: 'Emma (Sales)', createTime: isoDateTime(daysFromNow(-2, 11)) },
  { id: 2, enquiryId: 102, noteType: 'STATUS', content: 'Status changed', statusFrom: 'NEW', statusTo: 'CONTACTED', createByName: 'Emma (Sales)', createTime: isoDateTime(daysFromNow(-2, 11)) },
  { id: 3, enquiryId: 103, noteType: 'SYSTEM', content: 'Assigned to Admin', createByName: 'Admin', createTime: isoDateTime(daysFromNow(-9, 17)) },
  { id: 4, enquiryId: 103, noteType: 'EMAIL', content: 'Sent first ideas by email, asked about ryokan preference.', createByName: 'Admin', createTime: isoDateTime(daysFromNow(-8, 10)) },
  { id: 5, enquiryId: 103, noteType: 'SYSTEM', content: 'Proposal TM2612090001 version 1 sent', statusFrom: 'CONTACTED', statusTo: 'PROPOSAL_SENT', createByName: 'Admin', createTime: isoDateTime(daysFromNow(-6, 10)) },
  { id: 6, enquiryId: 103, noteType: 'SYSTEM', content: 'Proposal TM2612090001 version 2 sent', createByName: 'Admin', createTime: isoDateTime(daysFromNow(-1, 15)) },
  { id: 7, enquiryId: 106, noteType: 'STATUS', content: 'Lost: Price. Budget was lower than our 4-star options.', statusFrom: 'CONTACTED', statusTo: 'LOST', createByName: 'Leo (Sales)', createTime: isoDateTime(daysFromNow(-20, 9)) }
];

const japanDays = (start: string | undefined, withRyokan: boolean): TmDay[] =>
  SAMPLE_TOUR_DAYS.map((day, index) => ({
    ...day,
    dayNumber: index + 1,
    dayDate: start ? isoDate(new Date(new Date(`${start}T00:00:00`).getTime() + index * 86400000)) : undefined,
    hotelName: index === 4 ? undefined : index < 2 ? 'Hotel Gracery Shinjuku' : withRyokan && index === 3 ? 'Ryokan Yachiyo' : 'Hotel Granvia Kyoto',
    hotelLevel: withRyokan && index === 3 ? 'DELUXE_5' : undefined,
    activities: day.activities ? day.activities.map(act => ({ ...act })) : []
  }));

export const seedProposals = (): { proposals: MockProposal[]; versions: MockVersion[] } => {
  const start103 = isoDate(daysFromNow(280));
  const proposals: MockProposal[] = [
    {
      id: 501,
      proposalNo: 'TM2612090001',
      enquiryId: 103,
      customerUserId: 55,
      title: 'Japan honeymoon, 12 days',
      status: 'SENT',
      currentVersionId: 5012,
      createTime: isoDateTime(daysFromNow(-7, 9)),
      accessToken: 'demo-token-501'
    },
    {
      id: 502,
      proposalNo: 'TM2611280003',
      enquiryId: 104,
      customerUserId: 61,
      title: 'China highlights, 10 days',
      status: 'ACCEPTED',
      currentVersionId: 5021,
      acceptedVersionId: 5021,
      orderId: 9001,
      orderNo: 'BH2612050001',
      createTime: isoDateTime(daysFromNow(-18, 9)),
      accessToken: 'demo-token-502'
    }
  ];
  const base103 = {
    proposalId: 501,
    proposalNo: 'TM2612090001',
    enquiryId: 103,
    basedOnTourId: 12,
    startDate: start103,
    endDate: isoDate(new Date(new Date(`${start103}T00:00:00`).getTime() + 4 * 86400000)),
    nights: 4,
    adults: 2,
    children: 0,
    hotelNotes: 'Boutique hotels in Tokyo and Kyoto, one night in a traditional ryokan.',
    roomArrangement: '1 double room',
    introText: 'A relaxed honeymoon through Tokyo and Kyoto, with private transfers and one night in a ryokan.',
    inclusions: [...SAMPLE_TOUR_INCLUSIONS, 'One kaiseki dinner at the ryokan'],
    exclusions: [...SAMPLE_TOUR_EXCLUSIONS],
    currency: 'USD',
    cancellationPolicyCode: 'STD-2026-12-10',
    validDays: 14,
    depositPerPerson: 500,
    customerMessage: 'Dear Hannah, thank you for your patience. Here is the updated plan with the ryokan night in Kyoto.',
    internalNote: 'Ryokan rate is on request until 1 March; hold confirmed by the supplier.'
  };
  const versions: MockVersion[] = [
    {
      ...base103,
      id: 5011,
      versionNo: 1,
      status: 'SUPERSEDED',
      hotelLevel: 'SUPERIOR_4',
      totalPrice: 9200,
      pricePerPerson: 4600,
      nonRefundableAmount: 0,
      nonRefundableItems: [],
      sentTime: isoDateTime(daysFromNow(-6, 10)),
      validUntil: isoDateTime(daysFromNow(8, 10)),
      changeRequest: 'Could we add one night in a traditional ryokan in Kyoto? Happy to pay a bit more.',
      changeRequestTime: isoDateTime(daysFromNow(-3, 20)),
      viewCount: 4,
      firstViewedTime: isoDateTime(daysFromNow(-6, 12)),
      days: japanDays(start103, false)
    },
    {
      ...base103,
      id: 5012,
      versionNo: 2,
      status: 'SENT',
      hotelLevel: 'MIXED',
      totalPrice: 9800,
      pricePerPerson: 4900,
      nonRefundableAmount: 0,
      nonRefundableItems: [],
      sentTime: isoDateTime(daysFromNow(-1, 15)),
      validUntil: isoDateTime(daysFromNow(13, 15)),
      headline: 'A Slow Honeymoon Through Tokyo and Kyoto',
      advisorLetter:
        'Dear Hannah and Jonas,\n\nCongratulations on your wedding! I have kept the days relaxed, with early starts only where it makes a difference, and one night in a family-run ryokan in Kyoto.\n\nEverything here can still change: tell me what you would like more or less of.',
      advisor: { name: 'Emma Chen', role: 'Japan travel advisor', yearsExperience: 9, photoUrl: null, whatsapp: '447700900456', email: 'info@boxhilltravel.com', userId: 3 },
      highlights: [
        { title: 'Senso-ji before the crowds', summary: 'A private early visit with a local guide', imageUrl: null, dayNumber: 2 },
        { title: 'A night in a ryokan', summary: 'Kaiseki dinner and a private onsen bath', imageUrl: null, dayNumber: 4 },
        { title: 'Fushimi Inari at dawn', summary: 'Thousands of red gates, almost to yourselves', imageUrl: null, dayNumber: 4 },
        { title: 'Bullet train to Kyoto', summary: 'Reserved seats, luggage sent ahead', imageUrl: null, dayNumber: 3 }
      ],
      addOns: [
        { title: 'Tea ceremony in Uji', description: 'A private tea ceremony with a tea master, with matcha tasting.', pricePerPerson: 85, dayNumber: 4, durationText: 'About 2 hours', imageUrl: null },
        { title: 'Sumo morning practice', description: 'Watch a morning training session at a sumo stable.', pricePerPerson: 120, dayNumber: 2, durationText: 'About 3 hours', imageUrl: null }
      ],
      viewCount: 2,
      firstViewedTime: isoDateTime(daysFromNow(-1, 18)),
      days: japanDays(start103, true)
    },
    {
      id: 5021,
      proposalId: 502,
      proposalNo: 'TM2611280003',
      enquiryId: 104,
      versionNo: 1,
      status: 'ACCEPTED',
      startDate: isoDate(daysFromNow(150)),
      endDate: isoDate(daysFromNow(159)),
      nights: 9,
      adults: 2,
      children: 0,
      hotelLevel: 'SUPERIOR_4',
      inclusions: ['Hotels with breakfast', 'Private guide and driver'],
      exclusions: ['International flights'],
      currency: 'USD',
      totalPrice: 7600,
      pricePerPerson: 3800,
      nonRefundableAmount: 0,
      nonRefundableItems: [],
      depositPerPerson: 500,
      cancellationPolicyCode: 'STD-2026-12-10',
      validDays: 14,
      sentTime: isoDateTime(daysFromNow(-10, 9)),
      validUntil: isoDateTime(daysFromNow(4, 9)),
      acceptedTime: isoDateTime(daysFromNow(-4, 10)),
      termsVersion: 'tm-2026-12',
      viewCount: 6,
      firstViewedTime: isoDateTime(daysFromNow(-10, 11)),
      days: [
        { dayNumber: 1, title: 'Arrive in Beijing', description: 'Transfer to your hotel.', meals: '[]', activities: [] },
        { dayNumber: 2, title: 'Great Wall at Mutianyu', description: 'Private guide and driver.', meals: '["1"]', activities: [] }
      ]
    }
  ];
  return { proposals, versions };
};
