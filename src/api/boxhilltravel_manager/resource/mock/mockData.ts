/**
 * Demo data for the resource library mock (dev server only, see resRequest.ts). Texts are made up.
 * EVERY PRICE, RATE, EXCHANGE RATE AND STEP HERE IS FAKE (this repository is public): they are
 * multiples of 11 or round test values chosen to look nothing like real supplier rates. Real rates
 * are entered as data in the admin.
 */
import type { ExperienceVO, GuideVO, HotelVO, PackageVO, RateCardVO, ResourceCostVO, RestaurantVO, ServiceVO, SightVO, TransportVO, VehicleVO } from '../types';

/** Countries and cities the demo records use (ids match the tailor-made mock where they overlap) */
export const MOCK_DESTINATIONS: Array<{ id: number; name: string; level: 2 | 3; parentId?: number }> = [
  { id: 101, name: 'China', level: 2 },
  { id: 102, name: 'Japan', level: 2 },
  { id: 2101, name: 'Beijing', level: 3, parentId: 101 },
  { id: 2102, name: "Xi'an", level: 3, parentId: 101 },
  { id: 2103, name: 'Shanghai', level: 3, parentId: 101 },
  { id: 2104, name: 'Guilin', level: 3, parentId: 101 },
  { id: 2105, name: 'Chengdu', level: 3, parentId: 101 },
  { id: 2106, name: 'Chongqing', level: 3, parentId: 101 },
  { id: 2107, name: 'Yichang', level: 3, parentId: 101 },
  { id: 2001, name: 'Tokyo', level: 3, parentId: 102 },
  { id: 2002, name: 'Kyoto', level: 3, parentId: 102 },
  { id: 2003, name: 'Osaka', level: 3, parentId: 102 },
  { id: 103, name: 'Vietnam', level: 2 },
  { id: 2201, name: 'Hanoi', level: 3, parentId: 103 },
  { id: 2202, name: 'Ha Long', level: 3, parentId: 103 },
  { id: 2203, name: 'Hoi An', level: 3, parentId: 103 },
  { id: 2204, name: 'Da Nang', level: 3, parentId: 103 },
  { id: 2205, name: 'Ho Chi Minh City', level: 3, parentId: 103 }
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

const baseHotels = (): HotelVO[] => [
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
    id: 413,
    name: 'Ha Long Bay cruise route',
    countryId: 103,
    cityId: 2202,
    images: pics(9037),
    description: 'Limestone islands and caves on a day cruise through the bay.',
    tip: 'The boat is booked separately from the bay ticket.',
    durationText: 'Full day',
    useCount: 3
  },
  {
    ...base,
    id: 414,
    name: 'Hoi An Ancient Town',
    countryId: 103,
    cityId: 2203,
    images: pics(9038),
    description: 'Lantern-lit lanes, assembly halls and the Japanese Covered Bridge.',
    durationText: 'Half day',
    useCount: 2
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
const HOTEL_TYPE: Record<number, string> = { 301: 'BOUTIQUE', 302: 'CITY', 303: 'CITY', 304: 'HERITAGE', 305: 'GUESTHOUSE', 306: 'CITY', 307: 'CITY', 308: 'RYOKAN' };
const VIETNAM_HOTELS: HotelVO[] = [
  { ...base, id: 309, name: 'Old Quarter Boutique Hotel', nameLocal: 'Khách sạn Phố Cổ (demo)', contactName: 'Ms Lan (reservations)', contactPhone: '+84 24 0000 0309', contactWhatsapp: '+84 90 000 0309', contactEmail: 'reservations.oldquarter@example.com', docLanguage: 'en', countryId: 103, cityId: 2201, hotelLevel: 'SUPERIOR_4', hotelType: 'BOUTIQUE', breakfastIncluded: true, intro: 'Small hotel a short walk from Hoan Kiem Lake.', images: pics(9039), useCount: 2, roomTypes: [{ id: 3091, name: 'Deluxe Double', maxOccupancy: 2, sortOrder: 0 }] },
  { ...base, id: 310, name: 'Lakeside Grand Hanoi', contactName: 'Mr Hai', contactPhone: '+84 24 0000 0310', contactEmail: 'booking.lakeside@example.com', docLanguage: 'vi', countryId: 103, cityId: 2201, hotelLevel: 'DELUXE_5', hotelType: 'CITY', breakfastIncluded: true, intro: 'Five-star hotel by West Lake.', images: pics(9040), useCount: 1, roomTypes: [{ id: 3101, name: 'Grand Room', maxOccupancy: 2, sortOrder: 0 }] },
  { ...base, id: 311, name: 'Bay View Hotel', countryId: 103, cityId: 2202, hotelLevel: 'SUPERIOR_4', hotelType: 'CITY', breakfastIncluded: true, images: pics(9041), useCount: 1, roomTypes: [{ id: 3111, name: 'Bay View Double', maxOccupancy: 2, sortOrder: 0 }] },
  { ...base, id: 312, name: 'Riverside Resort Hoi An', contactName: 'Ms Mai', contactPhone: '+84 235 000 0312', contactWhatsapp: '+84 90 000 0312', docLanguage: 'en', countryId: 103, cityId: 2203, hotelLevel: 'DELUXE_5', hotelType: 'RESORT', breakfastIncluded: true, images: pics(9042), useCount: 1, roomTypes: [{ id: 3121, name: 'Garden Villa', maxOccupancy: 2, sortOrder: 0 }] }
];
export const seedHotels = (): HotelVO[] => [...baseHotels().map(h => ({ ...h, hotelType: HOTEL_TYPE[Number(h.id)] })), ...VIETNAM_HOTELS];

export const seedPackages = (): PackageVO[] => [
  {
    ...base,
    id: 1101,
    name: 'Fictional River Star cruise (demo only)',
    cruiseDirection: 'DOWNSTREAM',
    sailings: [{ date: '2027-04-02', status: 'CONFIRMED' }, { date: '2027-04-09', status: 'ON_REQUEST' }, { date: '2027-04-16', status: 'BLOCKED' }],
    nameLocal: '长江三峡游轮',
    countryId: 101,
    cityId: 2106,
    nights: 3,
    coversMeals: true,
    cabinText: 'Balcony cabin',
    description: 'All meals on board, shore excursions to the Shibaozhai Pagoda and the Three Gorges Dam.',
    tip: 'Boarding is in the evening; dinner on the first night is served on board.',
    images: pics(9043),
    useCount: 2
  },
  {
    ...base,
    id: 1102,
    name: 'Ha Long Bay overnight cruise',
    countryId: 103,
    cityId: 2202,
    nights: 1,
    coversMeals: true,
    cabinText: 'Deluxe cabin',
    description: 'Lunch, dinner and breakfast on board, kayaking and a cave visit.',
    images: pics(9044),
    useCount: 1
  }
];

export const seedRestaurants = (): RestaurantVO[] => [
  { ...base, id: 601, name: 'Courtyard duck house', nameLocal: '四合院烤鸭馆', contactName: '王经理（示例）', contactPhone: '+86 10 0000 0601', contactWechat: 'demo_duck_601', countryId: 101, cityId: 2101, cuisine: 'Peking duck', mealTypes: 'LUNCH,DINNER', address: 'Near Qianmen', description: 'Duck carved at the table in a quiet courtyard.', images: pics(9032), useCount: 6 },
  { ...base, id: 602, name: 'Muslim Quarter noodle hall', countryId: 101, cityId: 2102, cuisine: 'Biangbiang noodles', mealTypes: 'LUNCH', images: pics(9033), useCount: 3 },
  { ...base, id: 603, name: 'Izakaya in Shinjuku', countryId: 102, cityId: 2001, cuisine: 'Japanese small plates', mealTypes: 'DINNER', tip: 'Shoes off at the entrance.', images: pics(9034), useCount: 2 },
  { ...base, id: 605, name: 'Lantern Garden Kitchen', countryId: 103, cityId: 2203, cuisine: 'Central Vietnamese', mealTypes: 'DINNER', contactName: 'Mr Tuan', contactPhone: '+84 90 000 0605', docLanguage: 'vi', images: '', useCount: 1 },
  { ...base, id: 604, name: 'Kaiseki dinner', countryId: 102, cityId: 2002, cuisine: 'Kaiseki', mealTypes: 'DINNER', images: pics(9035), useCount: 1 }
];

export const seedVehicles = (): VehicleVO[] => [
  { ...base, id: 701, name: 'Tokyo 7-seat van with driver', countryId: 102, cityId: 2001, vehicleClass: 'VEHICLE_7', seats: 7, maxGuests: 5, modelText: 'Toyota Alphard or similar', luggageText: '5 large cases', hoursIncluded: 8, images: pics(9036), useCount: 2 },
  { ...base, id: 703, name: 'Vietnam 7-seat van with driver', supplierName: 'Red River Demo Transport', countryId: 103, vehicleClass: 'VEHICLE_7', seats: 7, maxGuests: 4, modelText: 'Ford Transit or similar', hoursIncluded: 10, contactName: 'Mr Minh', contactPhone: '+84 90 000 0703', contactWhatsapp: '+84 90 000 0703', docLanguage: 'vi', images: '', useCount: 1 },
  { ...base, id: 702, name: 'Beijing 5-seat car with driver', countryId: 101, cityId: 2101, vehicleClass: 'VEHICLE_5', seats: 5, maxGuests: 3, modelText: 'Buick sedan or similar', hoursIncluded: 8, images: '', useCount: 1 }
];

export const seedGuides = (): GuideVO[] => [
  { ...base, id: 801, name: 'English-speaking guide, Kyoto', countryId: 102, cityId: 2002, languages: 'EN', hoursIncluded: 8, description: 'Licensed guide for temples and gardens.', images: '', useCount: 2 },
  { ...base, id: 803, name: 'English-speaking guide, Vietnam', supplierName: 'Lotus Demo Guides', countryId: 103, languages: 'EN', hoursIncluded: 8, contactName: 'Ms Thu', contactPhone: '+84 90 000 0803', contactWhatsapp: '+84 90 000 0803', docLanguage: 'en', images: '', useCount: 1 },
  { ...base, id: 802, name: 'French-speaking guide, Beijing', countryId: 101, cityId: 2101, languages: 'FR,EN', hoursIncluded: 8, images: '', useCount: 1 }
];

export const seedTransports = (): TransportVO[] => [
  { ...base, id: 901, name: "Beijing → Xi'an", countryId: 101, cityId: 2101, toCityId: 2102, mode: 'TRAIN', className: 'Second class', typicalNumber: 'G87', durationText: 'About 4.5 hours', distanceKm: 1100, images: '', useCount: 8 },
  { ...base, id: 902, name: "Xi'an → Shanghai", countryId: 101, cityId: 2102, toCityId: 2103, mode: 'FLIGHT', className: 'Economy', durationText: 'About 2.5 hours', distanceKm: 1400, images: '', useCount: 5 },
  { ...base, id: 903, name: 'Tokyo → Kyoto', countryId: 102, cityId: 2001, toCityId: 2002, mode: 'TRAIN', className: 'Reserved seats', typicalNumber: 'Nozomi', durationText: 'About 2 hours 15 minutes', distanceKm: 450, images: '', useCount: 4 },
  { ...base, id: 905, name: 'Hanoi → Ha Long', countryId: 103, cityId: 2201, toCityId: 2202, mode: 'CAR', durationText: 'About 2.5 hours', distanceKm: 170, images: '', useCount: 3 },
  { ...base, id: 906, name: 'Ha Long → Hanoi', countryId: 103, cityId: 2202, toCityId: 2201, mode: 'CAR', durationText: 'About 2.5 hours', distanceKm: 170, images: '', useCount: 3 },
  { ...base, id: 907, name: 'Hanoi → Da Nang', countryId: 103, cityId: 2201, toCityId: 2204, mode: 'FLIGHT', className: 'Flexible economy', durationText: 'About 1 hour 20 minutes', distanceKm: 760, images: '', useCount: 2 },
  { ...base, id: 908, name: 'Da Nang → Hoi An', countryId: 103, cityId: 2204, toCityId: 2203, mode: 'CAR', durationText: 'About 45 minutes', distanceKm: 30, images: '', useCount: 2 },
  { ...base, id: 904, name: 'Kyoto → Osaka', countryId: 102, cityId: 2002, toCityId: 2003, mode: 'CAR', durationText: 'About 1 hour', distanceKm: 55, images: '', useCount: 2 }
];

export const seedServices = (): ServiceVO[] => [
  { ...base, id: 1001, name: 'China visa letter help', countryId: 101, category: 'VISA', unit: 'PER_PERSON', description: 'We prepare the invitation letter and check the form.', images: '', useCount: 4 },
  { ...base, id: 1002, name: 'Travel insurance (basic)', countryId: 101, category: 'INSURANCE', unit: 'PER_PERSON', images: '', useCount: 2 },
  { ...base, id: 1003, name: 'Japan eSIM, 10 GB', countryId: 102, category: 'SIM', unit: 'PER_PERSON', pricePerUnit: 22, images: '', useCount: 3 },
  { ...base, id: 1004, name: 'Station porterage', countryId: 102, category: 'PORTERAGE', unit: 'PER_ITEM', images: '', useCount: 1 },
  { ...base, id: 1005, name: 'Tips for guide and driver', countryId: 101, category: 'TIPS', unit: 'PER_DAY', images: '', useCount: 3 }
];

/** An imported sight nobody has checked yet: hidden, no picture */
export const seedImportedSight = (): SightVO => ({
  ...base,
  id: 412,
  name: 'Summer Palace',
  countryId: 101,
  cityId: 2101,
  description: 'Imported from tour itineraries.',
  images: '',
  status: 0,
  origin: 'IMPORT',
  needsReview: true,
  useCount: 0
});

/** FAKE demo cost rows by "TYPE:id" (see the note at the top of this file) */
export const seedCosts = (): Record<string, ResourceCostVO[]> => ({
  'HOTEL:301': [
    { id: 1, kind: 'ROOM', roomTypeId: 3011, label: 'Standard', unit: 'PER_ROOM_NIGHT', costAdult: 111, currency: 'USD', supplier: 'Demo supplier', source: 'Demo contract', checkedOn: '2026-12-01' },
    { id: 2, kind: 'ROOM', roomTypeId: 3011, label: 'Peak season', dateFrom: '2027-04-28', dateTo: '2027-05-06', unit: 'PER_ROOM_NIGHT', costAdult: 1210, currency: 'CNY', supplier: 'Demo supplier', source: 'Demo contract', checkedOn: '2026-12-01' },
    { id: 3, kind: 'ROOM', roomTypeId: 3012, label: 'Standard', unit: 'PER_ROOM_NIGHT', costAdult: 111, currency: 'USD', supplier: 'Demo supplier' }
  ],
  'HOTEL:307': [{ id: 6, kind: 'ROOM', roomTypeId: 3071, label: 'Standard', unit: 'PER_ROOM_NIGHT', costAdult: 22000, currency: 'JPY', supplier: 'Demo supplier', checkedOn: '2026-12-01' }],
  'SIGHT:401': [{ id: 4, kind: 'TICKET', label: 'Peak adult', dateFrom: '2027-04-01', dateTo: '2027-10-31', unit: 'PER_PERSON', costAdult: 121, currency: 'CNY', source: 'https://example.org/official-site', checkedOn: '2026-12-01' }],
  'SIGHT:409': [{ id: 7, kind: 'TICKET', label: 'Peak adult', unit: 'PER_PERSON', costAdult: 0, currency: 'JPY', source: 'Free entry (demo)', checkedOn: '2026-12-01' }],
  'SIGHT:411': [{ id: 8, kind: 'TICKET', label: 'Peak adult', unit: 'PER_PERSON', costAdult: 1100, currency: 'JPY', source: 'https://example.org/museum', checkedOn: '2026-12-01' }],
  'EXPERIENCE:501': [{ id: 5, kind: 'PRICE', label: 'Set menu', unit: 'PER_PERSON', costAdult: 33, currency: 'USD', supplier: 'Demo restaurant' }],
  'EXPERIENCE:508': [{ id: 9, kind: 'PRICE', label: 'Small group', unit: 'PER_PERSON', costAdult: 44, currency: 'USD', supplier: 'Demo supplier' }],
  'RESTAURANT:603': [{ id: 10, kind: 'MEAL', label: 'Dinner', unit: 'PER_PERSON', costAdult: 3300, currency: 'JPY' }],
  'VEHICLE:701': [
    { id: 11, kind: 'DAY', label: 'Full day', unit: 'PER_DAY', costAdult: 33000, currency: 'JPY', supplier: 'Demo transport' },
    { id: 12, kind: 'OVERTIME', label: 'Per hour', unit: 'PER_HOUR', costAdult: 11, currency: 'USD' },
    { id: 13, kind: 'TRANSFER', label: 'Airport transfer', unit: 'PER_TRANSFER', costAdult: 99, currency: 'USD' }
  ],
  'GUIDE:801': [{ id: 14, kind: 'DAY', label: 'Full day', unit: 'PER_DAY', costAdult: 222, currency: 'USD', supplier: 'Demo guide' }],
  'TRANSPORT:901': [{ id: 15, kind: 'FARE', label: 'Second class', unit: 'PER_PERSON', costAdult: 550, currency: 'CNY', source: 'Demo timetable', checkedOn: '2026-12-01' }],
  'TRANSPORT:902': [{ id: 16, kind: 'FARE', label: 'Economy full fare', unit: 'PER_PERSON', costAdult: 1100, currency: 'CNY', source: 'Demo airline', checkedOn: '2026-12-01' }],
  'TRANSPORT:903': [{ id: 17, kind: 'FARE', label: 'Reserved seat', unit: 'PER_PERSON', costAdult: 11000, currency: 'JPY', source: 'Demo timetable', checkedOn: '2026-12-01' }],
  'SIGHT:413': [{ id: 20, kind: 'TICKET', label: 'Peak adult', unit: 'PER_PERSON', costAdult: 220000, currency: 'VND', source: 'https://example.org/bay-ticket', checkedOn: '2026-12-01' }],
  'TRANSPORT:907': [{ id: 21, kind: 'FARE', label: 'Flexible economy', unit: 'PER_PERSON', costAdult: 2200000, currency: 'VND', source: 'Demo airline', checkedOn: '2026-12-01' }],
  'HOTEL:309': [{ id: 22, kind: 'ROOM', roomTypeId: 3091, label: 'Standard', unit: 'PER_ROOM_NIGHT', costAdult: 66, currency: 'USD' }],
  'HOTEL:310': [{ id: 23, kind: 'ROOM', roomTypeId: 3101, label: 'Standard', unit: 'PER_ROOM_NIGHT', costAdult: 2640000, currency: 'VND' }],
  'HOTEL:312': [{ id: 24, kind: 'ROOM', roomTypeId: 3121, label: 'Standard', unit: 'PER_ROOM_NIGHT', costAdult: 121, currency: 'USD' }],
  'PACKAGE:1101': [
    { id: 25, kind: 'CABIN', level: 'SUPERIOR_4', label: 'Standard balcony', unit: 'PER_PERSON', costAdult: 3300, currency: 'CNY', source: 'Demo cruise line', checkedOn: '2026-12-01' },
    { id: 26, kind: 'CABIN', level: 'DELUXE_5', label: 'Executive suite', unit: 'PER_PERSON', costAdult: 5500, currency: 'CNY', source: 'Demo cruise line', checkedOn: '2026-12-01' }
  ],
  'PACKAGE:1102': [
    { id: 27, kind: 'CABIN', level: 'SUPERIOR_4', label: 'Deluxe cabin', unit: 'PER_PERSON', costAdult: 2200000, currency: 'VND' },
    { id: 28, kind: 'CABIN', level: 'DELUXE_5', label: 'Suite', unit: 'PER_PERSON', costAdult: 3300000, currency: 'VND' }
  ],
  'SERVICE:1003': [{ id: 18, kind: 'PRICE', label: 'eSIM', unit: 'PER_PERSON', costAdult: 11, currency: 'USD' }],
  'SERVICE:1005': [{ id: 19, kind: 'PRICE', label: 'Per day', unit: 'PER_DAY', costAdult: 22, currency: 'USD' }]
});

/** China 2027 public holidays: State Council notice 国办发明电〔2026〕10号 (5 Nov 2026), gov.cn. Dates are public, not rates. */
const CHINA_2027 = [
  { name: 'New Year 元旦', dateFrom: '2027-01-01', dateTo: '2027-01-03' },
  { name: 'Spring Festival 春节', dateFrom: '2027-02-05', dateTo: '2027-02-13', note: 'Make-up working days 31 Jan and 14 Feb' },
  { name: 'Qingming 清明节', dateFrom: '2027-04-03', dateTo: '2027-04-05' },
  { name: 'Labour Day 劳动节', dateFrom: '2027-05-01', dateTo: '2027-05-05', note: 'Make-up working day 8 May' },
  { name: 'Dragon Boat 端午节', dateFrom: '2027-06-09', dateTo: '2027-06-09' },
  { name: 'Mid-Autumn 中秋节', dateFrom: '2027-09-15', dateTo: '2027-09-15' },
  { name: 'National Day 国庆节', dateFrom: '2027-10-01', dateTo: '2027-10-07', note: 'Make-up working days 26 Sep and 9 Oct' }
].map(h => ({ ...h, confirmed: true, note: [h.note, 'gov.cn 国办发明电〔2026〕10号'].filter(Boolean).join(' · ') }));

/** Vietnam 2027 public holidays (owner's notes); expected dates are marked to confirm */
const VIETNAM_2027 = [
  { name: 'New Year', dateFrom: '2027-01-01', dateTo: '2027-01-03', confirmed: false },
  { name: 'Tet', dateFrom: '2027-02-04', dateTo: '2027-02-10', confirmed: true },
  { name: 'Hung Kings', dateFrom: '2027-04-16', dateTo: '2027-04-18', confirmed: false },
  { name: 'Reunification / Labour Day', dateFrom: '2027-04-30', dateTo: '2027-05-03', confirmed: false },
  { name: 'War Invalids and Martyrs Day', dateFrom: '2027-07-27', dateTo: '2027-07-27', confirmed: true },
  { name: 'National Day', dateFrom: '2027-09-02', dateTo: '2027-09-05', confirmed: true },
  { name: 'Vietnam Culture Day', dateFrom: '2027-11-24', dateTo: '2027-11-24', confirmed: false }
].map(h => ({ ...h, note: h.confirmed ? undefined : 'Expected date: check the official notice' }));

/**
 * FAKE demo rate cards (see the note at the top of this file): every amount, exchange rate and
 * step below is a test value. Holiday dates and vehicle sizes are not rates.
 */
export const seedRateCards = (): RateCardVO[] => {
  const china: RateCardVO = {
    id: 1,
    countryId: 101,
    currency: 'CNY',
    exchangeRates: { CNY: 10 },
    rules: {
      steps: { ACCOMMODATION: 5, MEAL: 1, VEHICLE: 1, GUIDE: 1, TRANSPORT: 1, PUBLIC_TRANSPORT: 1, HOURLY: 1, TICKET: 1, OTHER: 1 },
      ticketMinimum: 3,
      childrenPayAdultTickets: true,
      flightFareFactor: 0.8,
      vehicleHoursPerDay: 8,
      guideHoursPerDay: 8,
      guideAccommodationRule: 'AWAY_FROM_HOME',
      guideMealsPerDay: 2,
      intercityMinKm: 80,
      driverTipDefault: false,
      holidaySurchargePct: 30,
      publicTransportCountsGuide: true,
      publicTransportMaxGuests: 6,
      sellPriceStep: 10,
      transferEstimatePct: 50,
      transferEstimateStep: 5
    },
    cityGroups: [
      { code: 'A', name: 'Big cities (demo)', cityIds: [2101, 2103], cityNames: ['Beijing', 'Shanghai'] },
      { code: 'B', name: 'Other cities', cityIds: [], cityNames: [], isDefault: true }
    ],
    vehicleClasses: [
      { code: '5', label: '5 seats', maxGuests: 2 },
      { code: '7', label: '7 seats', maxGuests: 4 },
      { code: '19', label: '19 seats', maxGuests: 12 }
    ],
    rates: {
      A: { MEAL_PP: 12, HOTEL_STANDARD_3: 85, HOTEL_SUPERIOR_4: 109, HOTEL_DELUXE_5: 145, VEHICLE_5: 109, VEHICLE_7: 145, VEHICLE_19: 218, VEHICLE_OVERTIME_HOUR: 11, GUIDE_DAY: 133, GUIDE_OVERTIME_HOUR: 11, GUIDE_ACCOMMODATION_NIGHT: 41, GUIDE_MEAL_ALLOWANCE: 3, PUBLIC_TRANSPORT_PP_DAY: 3, GUIDE_NO_VEHICLE_DAY: 11 },
      B: { MEAL_PP: 11, HOTEL_STANDARD_3: 77, HOTEL_SUPERIOR_4: 99, HOTEL_DELUXE_5: 132, VEHICLE_5: 99, VEHICLE_7: 132, VEHICLE_19: 198, VEHICLE_OVERTIME_HOUR: 11, GUIDE_DAY: 121, GUIDE_OVERTIME_HOUR: 11, GUIDE_ACCOMMODATION_NIGHT: 37, GUIDE_MEAL_ALLOWANCE: 3, PUBLIC_TRANSPORT_PP_DAY: 3, GUIDE_NO_VEHICLE_DAY: 11 }
    },
    holidays: CHINA_2027,
    defaultMarginPct: 22,
    defaultPaymentFeePct: 3.3,
    status: 1,
    note: 'Demo card: every amount is fake. Holiday dates are the official 2027 dates.',
    updateTime: '2026-12-21 10:15:00',
    updateByName: 'Admin'
  };
  const japan: RateCardVO = {
    ...JSON.parse(JSON.stringify(china)),
    id: 2,
    countryId: 102,
    currency: 'JPY',
    exchangeRates: { JPY: 100 },
    rules: { ...china.rules, holidaySurchargePct: 0 },
    cityGroups: [
      { code: 'A', name: 'Tokyo and Kyoto (demo)', cityIds: [2001, 2002], cityNames: ['Tokyo', 'Kyoto'] },
      { code: 'B', name: 'Other cities', cityIds: [], cityNames: [], isDefault: true }
    ],
    holidays: [{ name: 'Golden Week (demo)', dateFrom: '2027-04-29', dateTo: '2027-05-05', confirmed: false, note: 'Demo period' }],
    note: 'Demo card: every number is fake.'
  };
  const vietnamRates = (k: number) => ({
    MEAL_PP: 9,
    HOTEL_STANDARD_3: 33,
    HOTEL_SUPERIOR_4: Math.round(55 * k),
    HOTEL_DELUXE_5: Math.round(99 * k),
    VEHICLE_4: 44,
    VEHICLE_7: 55,
    VEHICLE_16: 77,
    VEHICLE_29: Math.round(121 * k),
    VEHICLE_45: Math.round(154 * k),
    VEHICLE_OT_4: 7,
    VEHICLE_OT_7: 7,
    VEHICLE_OT_16: 7,
    VEHICLE_OT_29: 9,
    VEHICLE_OT_45: 9,
    VEHICLE_EXTRA_KM: 2,
    DRIVER_TIP_4: 3,
    DRIVER_TIP_7: 3,
    DRIVER_TIP_16: 4,
    DRIVER_TIP_29: 7,
    DRIVER_TIP_45: 9,
    GUIDE_DAY: Math.round(44 * k),
    GUIDE_OTHER_LANGUAGE_DAY: 11,
    GUIDE_OVERTIME_HOUR: 7,
    GUIDE_ACCOMMODATION_NIGHT: 22,
    GUIDE_MEAL_ALLOWANCE: 3,
    GUIDE_NO_VEHICLE_DAY: 11,
    GUIDE_HOLIDAY_DAY: Math.round(33 * k)
  });
  const vietnam: RateCardVO = {
    id: 3,
    countryId: 103,
    currency: 'VND',
    exchangeRates: { VND: 20000 },
    rules: {
      steps: { ACCOMMODATION: 5, MEAL: 1, VEHICLE: 1, GUIDE: 1, TRANSPORT: 1, PUBLIC_TRANSPORT: 1, HOURLY: 1, TICKET: 1, OTHER: 1 },
      ticketMinimum: 3,
      childrenPayAdultTickets: true,
      flightFareFactor: 1,
      vehicleHoursPerDay: 8,
      vehicleKmPerDay: 80,
      guideHoursPerDay: 8,
      guideAccommodationRule: 'MULTI_CITY_LONG_LEGS',
      guideAccommodationMinKm: 80,
      guideMealsPerDay: 2,
      guideMealAllowanceMaxGuests: 7,
      intercityMinKm: 80,
      publicTransportPaidByGuests: true,
      publicTransportMaxGuests: 6,
      driverTipDefault: true,
      holidaySurchargePct: 0,
      sellPriceStep: 10,
      transferEstimatePct: 50,
      transferEstimateStep: 5
    },
    cityGroups: [
      { code: 'A', name: 'Big cities (demo)', cityIds: [2201, 2205], cityNames: ['Hanoi', 'Ho Chi Minh City'] },
      { code: 'B', name: 'Coast and bay (demo)', cityIds: [2204, 2203, 2202], cityNames: ['Da Nang', 'Hoi An', 'Ha Long'], isDefault: true }
    ],
    vehicleClasses: [
      { code: '4', label: '4 seats', maxGuests: 2 },
      { code: '7', label: '7 seats', maxGuests: 4 },
      { code: '16', label: '16 seats', maxGuests: 10 },
      { code: '29', label: '29 seats', maxGuests: 20 },
      { code: '45', label: '45 seats', maxGuests: 35 }
    ],
    rates: { A: vietnamRates(1.1), B: vietnamRates(1) },
    holidays: VIETNAM_2027,
    defaultMarginPct: 22,
    defaultPaymentFeePct: 3.3,
    status: 1,
    note: 'Demo card: every amount is fake. Supplier holiday surcharges (hotels, vehicles, restaurants) are typed into the cost sheet by hand.',
    updateTime: '2026-12-21 10:15:00',
    updateByName: 'Admin'
  };
  // Transfers (one airport / station / pier transfer per vehicle), fake amounts
  Object.assign(china.rates.A, { TRANSFER_5: 55, TRANSFER_7: 66, TRANSFER_19: 99 });
  Object.assign(china.rates.B, { TRANSFER_5: 44, TRANSFER_7: 55, TRANSFER_19: 88 });
  Object.assign(vietnam.rates.A, { TRANSFER_4: 22, TRANSFER_7: 27, TRANSFER_16: 38, TRANSFER_29: 55, TRANSFER_45: 66 });
  Object.assign(vietnam.rates.B, { TRANSFER_4: 19, TRANSFER_7: 24, TRANSFER_16: 33, TRANSFER_29: 49, TRANSFER_45: 61 });
  // Transfers are estimates until a supplier quotes them
  china.estimatedRates = ['A', 'B'].flatMap(g => ['5', '7', '19'].map(c => `${g}:TRANSFER_${c}`));
  vietnam.estimatedRates = ['A', 'B'].flatMap(g => ['4', '7', '16', '29', '45'].map(c => `${g}:TRANSFER_${c}`));
  return [china, japan, vietnam];
};
