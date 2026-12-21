/**
 * Demo data for the resource library mock (dev server only, see resRequest.ts). Hotel, sight and
 * experience texts are made up for the demo; prices are examples, not real supplier rates.
 */
import type { ExperienceVO, HotelVO, ResourceCostVO, SightVO } from '../types';

/** Countries and cities the demo records use (ids match the tailor-made mock where they overlap) */
export const MOCK_DESTINATIONS: Array<{ id: number; name: string; level: 2 | 3; parentId?: number }> = [
  { id: 101, name: 'China', level: 2 },
  { id: 102, name: 'Japan', level: 2 },
  { id: 2101, name: 'Beijing', level: 3, parentId: 101 },
  { id: 2102, name: "Xi'an", level: 3, parentId: 101 },
  { id: 2103, name: 'Shanghai', level: 3, parentId: 101 },
  { id: 2104, name: 'Guilin', level: 3, parentId: 101 },
  { id: 2105, name: 'Chengdu', level: 3, parentId: 101 },
  { id: 2001, name: 'Tokyo', level: 3, parentId: 102 },
  { id: 2002, name: 'Kyoto', level: 3, parentId: 102 },
  { id: 2003, name: 'Osaka', level: 3, parentId: 102 }
];

/** Demo pictures: made-up OSS ids */
const pics = (...ids: number[]) => ids.join(',');

const PALETTE = ['#2f6f73', '#8a5a44', '#4a6fa5', '#7a8b3c', '#a0525e', '#5b5f97', '#3f7f5f', '#9a7b2f'];

/** A plain coloured placeholder picture for a demo OSS id (no network needed) */
export const mockImageUrl = (ossId: string | number): string => {
  const color = PALETTE[Number(ossId) % PALETTE.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320"><rect width="480" height="320" fill="${color}"/><path d="M0 250 L120 150 L210 230 L300 120 L480 260 L480 320 L0 320 Z" fill="rgba(255,255,255,0.25)"/><circle cx="380" cy="80" r="34" fill="rgba(255,255,255,0.35)"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

const base = { status: 1 as const, sortOrder: 0, updateTime: '2026-12-20 10:15:00', updateByName: 'Admin' };

export const seedHotels = (): HotelVO[] => [
  {
    ...base,
    id: 301,
    name: 'Courtyard Garden Hotel',
    nameLocal: '四合院花园酒店',
    countryId: 101,
    cityId: 2101,
    hotelLevel: 'SUPERIOR_4',
    address: 'Dongcheng District, 10 minutes on foot from Wangfujing',
    intro: 'A quiet courtyard hotel in the old hutong lanes, close to the Forbidden City. Rooms face a planted inner garden.',
    breakfastIncluded: true,
    images: pics(9001, 9002),
    useCount: 14,
    roomTypes: [
      { id: 3011, name: 'Deluxe King', bedText: '1 king bed', maxOccupancy: 2, breakfastIncluded: true, sortOrder: 0 },
      { id: 3012, name: 'Deluxe Twin', bedText: '2 single beds', maxOccupancy: 2, breakfastIncluded: true, sortOrder: 1 },
      { id: 3013, name: 'Family Suite', bedText: '1 king + 1 sofa bed', maxOccupancy: 3, breakfastIncluded: true, sortOrder: 2 }
    ]
  },
  {
    ...base,
    id: 302,
    name: 'Imperial Palace Grand',
    nameLocal: '皇城大酒店',
    countryId: 101,
    cityId: 2101,
    hotelLevel: 'DELUXE_5',
    address: 'Wangfujing Street, Dongcheng District',
    intro: 'Five-star hotel on Wangfujing with views over the palace roofs, an indoor pool and a Cantonese restaurant.',
    breakfastIncluded: true,
    images: pics(9003),
    useCount: 9,
    roomTypes: [
      { id: 3021, name: 'Grand King', bedText: '1 king bed', maxOccupancy: 2, sortOrder: 0 },
      { id: 3022, name: 'Palace View Twin', bedText: '2 queen beds', maxOccupancy: 3, sortOrder: 1 }
    ]
  },
  {
    ...base,
    id: 303,
    name: 'Bell Tower Hotel',
    nameLocal: '钟楼饭店',
    countryId: 101,
    cityId: 2102,
    hotelLevel: 'SUPERIOR_4',
    address: 'Next to the Bell Tower, inside the city walls',
    intro: 'Central hotel inside the Ming city walls, steps from the Muslim Quarter food street.',
    breakfastIncluded: true,
    images: pics(9004),
    useCount: 11,
    roomTypes: [
      { id: 3031, name: 'Superior King', bedText: '1 king bed', maxOccupancy: 2, sortOrder: 0 },
      { id: 3032, name: 'Superior Twin', bedText: '2 single beds', maxOccupancy: 2, sortOrder: 1 }
    ]
  },
  {
    ...base,
    id: 304,
    name: 'Bund Riverside Hotel',
    nameLocal: '外滩江畔酒店',
    countryId: 101,
    cityId: 2103,
    hotelLevel: 'DELUXE_5',
    address: 'Zhongshan Road East, The Bund',
    intro: 'Art-deco building on the Bund with river-view rooms looking across to Pudong.',
    breakfastIncluded: true,
    images: pics(9005, 9006),
    useCount: 7,
    roomTypes: [{ id: 3041, name: 'River View King', bedText: '1 king bed', maxOccupancy: 2, sortOrder: 0 }]
  },
  {
    ...base,
    id: 305,
    name: 'Li River Lodge',
    nameLocal: '漓江山居',
    countryId: 101,
    cityId: 2104,
    hotelLevel: 'STANDARD_3',
    address: 'Yangshuo, 5 minutes from West Street',
    intro: 'Family-run lodge among karst hills with bikes to borrow and a rooftop terrace.',
    breakfastIncluded: false,
    images: pics(9007),
    useCount: 3,
    roomTypes: [{ id: 3051, name: 'Mountain View Double', bedText: '1 queen bed', maxOccupancy: 2, sortOrder: 0 }]
  },
  {
    ...base,
    id: 306,
    name: 'Old Station Inn',
    countryId: 101,
    cityId: 2101,
    hotelLevel: 'STANDARD_3',
    address: 'Qianmen, near the old railway station',
    intro: 'Simple, clean rooms near Qianmen and Tiananmen Square.',
    breakfastIncluded: false,
    images: '',
    status: 0,
    useCount: 0,
    roomTypes: [{ id: 3061, name: 'Standard Double', bedText: '1 double bed', maxOccupancy: 2, sortOrder: 0 }]
  },
  {
    ...base,
    id: 307,
    name: 'Shinjuku Garden Hotel',
    countryId: 102,
    cityId: 2001,
    hotelLevel: 'SUPERIOR_4',
    address: 'Nishi-Shinjuku, 5 minutes from Shinjuku station',
    intro: 'Modern hotel with city views, easy for trains to Hakone and the airport.',
    breakfastIncluded: true,
    images: pics(9008),
    useCount: 5,
    roomTypes: [{ id: 3071, name: 'Moderate Twin', bedText: '2 single beds', maxOccupancy: 2, sortOrder: 0 }]
  },
  {
    ...base,
    id: 308,
    name: 'Gion Ryokan',
    countryId: 102,
    cityId: 2002,
    hotelLevel: 'DELUXE_5',
    address: 'Higashiyama, a short walk from Yasaka Shrine',
    intro: 'Traditional inn with tatami rooms, a cedar bath and a kaiseki dinner served in your room.',
    breakfastIncluded: true,
    images: pics(9009),
    useCount: 4,
    roomTypes: [{ id: 3081, name: 'Japanese Room with Garden View', bedText: 'Futons', maxOccupancy: 2, sortOrder: 0 }]
  }
];

export const seedSights = (): SightVO[] => [
  {
    ...base,
    id: 401,
    name: 'Forbidden City (Palace Museum)',
    nameLocal: '故宫博物院',
    countryId: 101,
    cityId: 2101,
    images: pics(9011, 9012),
    description:
      'Home to 24 emperors over five centuries, the Forbidden City is the largest palace complex in the world. Walk through the Meridian Gate, the great halls of state and the quieter inner courts and gardens.',
    tip: 'Tickets are released 7 days ahead and sell out in summer. Bring the passport used for the booking.',
    durationText: '3-4 hours',
    closedWeekdays: 'MON',
    closedNote: 'Closed on Mondays except national holidays',
    useCount: 21
  },
  {
    ...base,
    id: 402,
    name: 'Mutianyu Great Wall',
    nameLocal: '慕田峪长城',
    countryId: 101,
    cityId: 2101,
    images: pics(9013),
    description: 'A restored, forested stretch of the Great Wall with 23 watchtowers, about 90 minutes from Beijing. Ride the cable car up and the toboggan down.',
    tip: 'Wear good shoes: some sections are steep. The toboggan is closed in rain.',
    durationText: 'Half day',
    useCount: 18
  },
  {
    ...base,
    id: 403,
    name: 'Temple of Heaven',
    nameLocal: '天坛',
    countryId: 101,
    cityId: 2101,
    images: pics(9014),
    description: 'Where emperors prayed for good harvests. Early in the morning the park fills with locals doing tai chi, singing and playing cards.',
    tip: 'Come before 9 am to see the morning exercises.',
    durationText: '1.5-2 hours',
    closedNote: 'Inner halls close on Mondays in low season',
    useCount: 12
  },
  {
    ...base,
    id: 404,
    name: 'Terracotta Warriors',
    nameLocal: '兵马俑',
    countryId: 101,
    cityId: 2102,
    images: pics(9015, 9016),
    description: 'Thousands of life-size clay soldiers guarding the tomb of the first emperor of China, still being excavated today.',
    tip: 'Pit 1 is the largest; see it last so the others are not an anticlimax.',
    durationText: '3 hours',
    useCount: 16
  },
  {
    ...base,
    id: 405,
    name: "Xi'an City Wall",
    nameLocal: '西安城墙',
    countryId: 101,
    cityId: 2102,
    images: pics(9017),
    description: 'The most complete city wall in China, 14 km around. Cycle the top for views over the old city.',
    tip: 'Bikes are rented on the wall; tandem bikes are available.',
    durationText: '2 hours',
    useCount: 10
  },
  {
    ...base,
    id: 406,
    name: 'Yu Garden',
    nameLocal: '豫园',
    countryId: 101,
    cityId: 2103,
    images: pics(9018),
    description: 'A classical Ming dynasty garden of rockeries, ponds and pavilions in the heart of the old town.',
    tip: 'Very busy at weekends; go at opening time.',
    durationText: '1.5 hours',
    closedWeekdays: 'MON',
    useCount: 8
  },
  {
    ...base,
    id: 407,
    name: 'Great Wall (any section)',
    countryId: 101,
    images: '',
    description: 'Standard text for a Great Wall visit when the section is chosen later.',
    tip: 'Ask your guide which section suits your fitness.',
    durationText: 'Half day',
    useCount: 2
  },
  {
    ...base,
    id: 409,
    name: 'Senso-ji Temple',
    countryId: 102,
    cityId: 2001,
    images: pics(9027),
    description: "Tokyo's oldest temple, reached through the Thunder Gate and the busy Nakamise shopping street.",
    tip: 'The main hall closes at 5 pm, but the grounds are open and lit up at night.',
    durationText: '1.5 hours',
    useCount: 7
  },
  {
    ...base,
    id: 410,
    name: 'Meiji Shrine',
    countryId: 102,
    cityId: 2001,
    images: pics(9028),
    description: 'A calm Shinto shrine in a forest of 100,000 trees, right next to Harajuku.',
    tip: 'Sunday mornings you may see a traditional wedding procession.',
    durationText: '1 hour',
    useCount: 5
  },
  {
    ...base,
    id: 411,
    name: 'Tokyo National Museum',
    countryId: 102,
    cityId: 2001,
    images: pics(9029),
    description: "Japan's largest art museum, with samurai armour, kimono and Buddhist sculpture.",
    durationText: '2 hours',
    closedWeekdays: 'MON',
    closedNote: 'Closed on Mondays (open on holiday Mondays, closed the next day)',
    useCount: 1
  },
  {
    ...base,
    id: 408,
    name: 'Fushimi Inari Shrine',
    countryId: 102,
    cityId: 2002,
    images: pics(9019),
    description: 'Thousands of vermilion torii gates winding up Mount Inari.',
    tip: 'Go early or late to avoid the crowds at the lower gates.',
    durationText: '2 hours',
    useCount: 6
  }
];

export const seedExperiences = (): ExperienceVO[] => [
  {
    ...base,
    id: 501,
    name: 'Peking duck dinner',
    nameLocal: '北京烤鸭晚餐',
    countryId: 101,
    cityId: 2101,
    images: pics(9021),
    description: 'Dinner at a well-known duck restaurant, with the duck carved at your table.',
    tip: 'Let us know about any food allergies.',
    durationText: 'About 2 hours',
    pricePerPerson: 55,
    useCount: 13
  },
  {
    ...base,
    id: 502,
    name: 'Kung fu show',
    nameLocal: '功夫表演',
    countryId: 101,
    cityId: 2101,
    images: pics(9022),
    description: 'An evening show of Shaolin kung fu and acrobatics at the Red Theatre.',
    durationText: '80 minutes',
    pricePerPerson: 48,
    useCount: 4
  },
  {
    ...base,
    id: 503,
    name: 'Dumpling-making class',
    nameLocal: '饺子制作课',
    countryId: 101,
    cityId: 2102,
    images: pics(9023),
    description: 'Learn to fold dumplings with a local family, then eat what you made.',
    tip: 'Vegetarian fillings are available.',
    durationText: 'About 2 hours',
    pricePerPerson: 35,
    useCount: 6
  },
  {
    ...base,
    id: 504,
    name: 'Huangpu River night cruise',
    nameLocal: '黄浦江夜游',
    countryId: 101,
    cityId: 2103,
    images: pics(9024),
    description: 'See the Bund and Pudong lit up from the water.',
    durationText: 'About 1 hour',
    pricePerPerson: 45,
    useCount: 9
  },
  {
    ...base,
    id: 505,
    name: 'Li River bamboo rafting',
    nameLocal: '漓江竹筏',
    countryId: 101,
    cityId: 2104,
    images: pics(9025),
    description: 'Drift down the Yulong River on a bamboo raft between karst peaks.',
    tip: 'Bring a dry bag for phones and cameras.',
    durationText: 'About 1.5 hours',
    pricePerPerson: 30,
    useCount: 5
  },
  {
    ...base,
    id: 507,
    name: 'Sushi-making class',
    countryId: 102,
    cityId: 2001,
    images: pics(9030),
    description: 'Make nigiri and rolls with a sushi chef, then eat your creations.',
    tip: 'Tell us about allergies; vegetarian options are available.',
    durationText: 'About 2.5 hours',
    pricePerPerson: 85,
    useCount: 3
  },
  {
    ...base,
    id: 508,
    name: 'Tsukiji outer market food walk',
    countryId: 102,
    cityId: 2001,
    images: pics(9031),
    description: 'Taste tamagoyaki, fresh tuna and matcha sweets with a local guide.',
    durationText: 'About 3 hours',
    pricePerPerson: 70,
    useCount: 4
  },
  {
    ...base,
    id: 506,
    name: 'Tea ceremony',
    countryId: 102,
    cityId: 2002,
    images: pics(9026),
    description: 'A private tea ceremony in a traditional machiya townhouse.',
    durationText: '1 hour',
    useCount: 2
  }
];

/** Cost rows by "TYPE:id" */
export const seedCosts = (): Record<string, ResourceCostVO[]> => ({
  'HOTEL:301': [
    { id: 1, roomTypeId: 3011, label: 'Standard', unit: 'PER_ROOM_NIGHT', costAdult: 780, currency: 'CNY', supplier: 'Direct contract' },
    { id: 2, roomTypeId: 3011, label: 'Peak season', dateFrom: '2027-04-28', dateTo: '2027-05-06', unit: 'PER_ROOM_NIGHT', costAdult: 980, currency: 'CNY', supplier: 'Direct contract' },
    { id: 3, roomTypeId: 3012, label: 'Standard', unit: 'PER_ROOM_NIGHT', costAdult: 780, currency: 'CNY', supplier: 'Direct contract' }
  ],
  'SIGHT:401': [{ id: 4, label: 'Peak season ticket', dateFrom: '2027-04-01', dateTo: '2027-10-31', unit: 'PER_PERSON', costAdult: 60, costChild: 30, currency: 'CNY' }],
  'EXPERIENCE:501': [{ id: 5, label: 'Set menu', unit: 'PER_PERSON', costAdult: 260, costChild: 150, currency: 'CNY', supplier: 'Restaurant' }]
});
