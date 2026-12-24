/**
 * Ready-made messages for the first reply and the follow-up cadence (owner, batch 1). Staff copy
 * them into WhatsApp / Messenger / email; nothing is sent from here. The first reply by email is
 * sent automatically by the server (holidays#275, batch 1) with the same text.
 *
 * Customers read English, so the texts are English in both admin languages. Placeholders:
 * {name} customer's first name, {rep} staff first name, {trip} destination or tour.
 */

export type TemplateStep = 0 | 1 | 2 | 3 | 4;

export interface MessageTemplate {
  step: TemplateStep;
  /** Day of the cadence (0 = first reply) */
  day: number;
  subject: string;
  body: string;
}

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    step: 0,
    day: 0,
    subject: 'Your trip to {trip} – a few quick questions',
    body:
      'Hi {name}, thank you for contacting BoxHillTravel! I am {rep} and I will help you plan your trip to {trip}.\n' +
      'To send you a first idea and price, could you tell me:\n' +
      '1. Which month would you like to travel, and for how many days?\n' +
      '2. How many people are travelling (adults and children)?\n' +
      '3. Roughly what budget per person do you have in mind?\n' +
      'Reply here whenever it suits you. Have a great day!'
  },
  {
    step: 1,
    day: 1,
    subject: 'Following up on your trip to {trip}',
    body: 'Hi {name}, just checking you saw my message about your trip to {trip}. If you share your travel month and group size, I can send you a first itinerary today.'
  },
  {
    step: 2,
    day: 3,
    subject: 'Ideas for your trip to {trip}',
    body: 'Hi {name}, I put together a few ideas for {trip}: the highlights most of our guests love and the best time to go. Would you like me to send a sample itinerary with prices?'
  },
  {
    step: 3,
    day: 7,
    subject: 'Still planning {trip}?',
    body: 'Hi {name}, are you still thinking about {trip}? Prices and hotel availability change quickly for popular dates, so I am happy to hold a first quote for you. Just reply with your dates.'
  },
  {
    step: 4,
    day: 14,
    subject: 'Shall I keep your trip request open?',
    body: 'Hi {name}, I have not heard back, so I will close your request for now. If you would like to plan {trip} later, just reply to this message and I will pick it up straight away. Happy travels!'
  }
];

export interface TemplateValues {
  name?: string;
  rep?: string;
  trip?: string;
}

/** Fills the placeholders; missing values get a neutral word */
export const fillTemplate = (text: string, values: TemplateValues) =>
  text
    .replaceAll('{name}', String(values.name || '').trim().split(/\s+/)[0] || 'there')
    .replaceAll('{rep}', String(values.rep || '').trim().split(/\s+/)[0] || 'your travel advisor')
    .replaceAll('{trip}', String(values.trip || '').trim() || 'your trip');

/** Template for the next message: 0 = first reply, then follow-up 1..4 */
export const templateFor = (followUpCount = 0, replied = true): MessageTemplate =>
  MESSAGE_TEMPLATES[Math.min(MESSAGE_TEMPLATES.length - 1, replied ? followUpCount + 1 : 0)];
