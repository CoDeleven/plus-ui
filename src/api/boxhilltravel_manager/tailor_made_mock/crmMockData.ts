/**
 * Made-up customers for the CRM screens (dev mock only). Every name, address, link and amount is
 * invented: plus-ui is a public repository, real leads never go here.
 */
import { type MockEnquiry, isoDate, isoDateTime } from './mockData';

const day = (offset: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  date.setHours(hour, 5, 0, 0);
  return date;
};
const monthsAgo = (months: number, dayOfMonth: number) => {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() - months);
  date.setDate(dayOfMonth);
  date.setHours(11, 0, 0, 0);
  return date;
};

/** CRM fields for the seed enquiries 101-107 of mockData.ts */
export const CRM_SEED_FIELDS: Record<number, Partial<MockEnquiry>> = {
  101: { leadSource: 'WEBSITE', replyChannel: 'EMAIL', firstContactDate: undefined },
  102: { leadSource: 'META_LEAD_FORM', campaign: undefined, replyChannel: 'WHATSAPP', firstContactDate: isoDate(day(-2)), chatUrl: 'https://example.com/chat/demo-102' },
  103: { leadSource: 'META_AD', campaign: 'Japan autumn', replyChannel: 'EMAIL', firstContactDate: isoDate(day(-8)), quoteSentDate: isoDate(day(-6)), openToGroup: true },
  104: { leadSource: 'META_AD', campaign: 'Beijing & Shanghai', replyChannel: 'MESSENGER', firstContactDate: isoDate(day(-19)), quoteSentDate: isoDate(day(-15)) },
  105: { leadSource: 'REFERRAL', replyChannel: 'EMAIL', quoteSentDate: isoDate(day(-30)), finalPriceUsd: 6480, confirmedDepartureDate: isoDate(day(270)) },
  106: { leadSource: 'META_LEAD_FORM', replyChannel: 'WHATSAPP', lostReason: 'NO_RESPONSE' },
  107: { leadSource: 'WEBSITE', replyChannel: 'EMAIL' }
};

type Seed = Omit<MockEnquiry, 'enquiryCategory'> & { enquiryCategory?: MockEnquiry['enquiryCategory'] };

/** Extra customers from Meta forms, ads and WhatsApp, spread over this and the two last months */
export const seedCrmEnquiries = (): MockEnquiry[] =>
  (
    [
      {
        id: 201, createTime: isoDateTime(day(-4, 15)), pipelineStatus: 'NEGOTIATING', fullName: 'Grace Whitfield', phoneNumber: '+61 400 000 201',
        leadSource: 'META_AD', campaign: 'Beijing & Shanghai', replyChannel: 'WHATSAPP', destination: 'Beijing, Xi’an & Shanghai', travelWhen: 'Apr 2027, 10 days',
        adults: 2, children: 0, assigneeId: 3, assigneeName: 'Emma (Sales)', nextFollowUp: isoDate(day(0)), quoteSentDate: isoDate(day(-2)),
        quotedPriceText: 'USD 2,950 per person, 4-star', openToGroup: true, chatUrl: 'https://example.com/chat/demo-201', firstContactDate: isoDate(day(-4)), readStatus: 1
      },
      {
        id: 202, createTime: isoDateTime(day(-6, 9)), pipelineStatus: 'CONTACTED', fullName: 'Tomás Herrera', emailAddress: 'tomas.h@example.com',
        leadSource: 'META_LEAD_FORM', replyChannel: 'EMAIL', destination: 'Beijing & Shanghai', travelWhen: 'Apr 2027', adults: 1, children: 0,
        assigneeId: 4, assigneeName: 'Leo (Sales)', nextFollowUp: isoDate(day(-3)), openToGroup: true, firstContactDate: isoDate(day(-5)), readStatus: 1
      },
      {
        id: 203, createTime: isoDateTime(day(-2, 18)), pipelineStatus: 'NEW', fullName: 'Ingrid Solberg', phoneNumber: '+47 400 00 203',
        leadSource: 'META_AD', campaign: 'Harbin & Yabuli', replyChannel: 'MESSENGER', destination: 'Harbin ice festival', travelWhen: 'Jan 2027', adults: 3, children: 1,
        nextFollowUp: isoDate(day(0)), readStatus: 0
      },
      {
        id: 204, createTime: isoDateTime(day(-1, 13)), pipelineStatus: 'NEW', fullName: 'Kenji Watanabe', emailAddress: 'kenji.w@example.com',
        leadSource: 'META_LEAD_FORM', replyChannel: 'EMAIL', destination: 'Chongqing & Chengdu', travelWhen: '3–6 months away', adults: 2, children: 0, readStatus: 0
      },
      {
        id: 205, createTime: isoDateTime(day(-12, 10)), pipelineStatus: 'PROPOSAL_SENT', fullName: 'Amelia Brooks', emailAddress: 'amelia.b@example.com',
        leadSource: 'META_AD', campaign: 'Harbin & Yabuli', replyChannel: 'EMAIL', destination: 'Harbin & Yabuli ski', travelWhen: 'Feb 2027', adults: 2, children: 2,
        assigneeId: 3, assigneeName: 'Emma (Sales)', nextFollowUp: isoDate(day(-1)), quoteSentDate: isoDate(day(-7)), quotedPriceText: 'USD 7,400 total for 4', readStatus: 1
      },
      {
        id: 206, createTime: isoDateTime(monthsAgo(1, 8)), pipelineStatus: 'WON', fullName: 'Noah Fischer', emailAddress: 'noah.f@example.com',
        leadSource: 'META_AD', campaign: 'Beijing & Shanghai', replyChannel: 'WHATSAPP', destination: 'Beijing & Shanghai', travelWhen: 'Mar 2027', adults: 2, children: 0,
        assigneeId: 4, assigneeName: 'Leo (Sales)', quoteSentDate: isoDate(monthsAgo(1, 12)), finalPriceUsd: 5200, confirmedDepartureDate: isoDate(day(95)), orderNo: 'BH-DEMO-206', readStatus: 1
      },
      {
        id: 207, createTime: isoDateTime(monthsAgo(1, 14)), pipelineStatus: 'LOST', fullName: 'Chloé Martin', emailAddress: 'chloe.m@example.com',
        leadSource: 'META_LEAD_FORM', replyChannel: 'EMAIL', destination: 'Yunnan', travelWhen: 'May 2027', adults: 2, children: 0, assigneeId: 3, assigneeName: 'Emma (Sales)',
        lostReason: 'PRICE', quoteSentDate: isoDate(monthsAgo(1, 18)), readStatus: 1
      },
      {
        id: 208, createTime: isoDateTime(monthsAgo(1, 20)), pipelineStatus: 'WON', fullName: 'Rahul Mehta', phoneNumber: '+91 90000 00208',
        leadSource: 'WHATSAPP', replyChannel: 'WHATSAPP', destination: 'Guilin & Yangshuo', travelWhen: 'Jan 2027', adults: 4, children: 0, assigneeId: 3, assigneeName: 'Emma (Sales)',
        quoteSentDate: isoDate(monthsAgo(1, 22)), finalPriceUsd: 8900, confirmedDepartureDate: isoDate(day(30)), orderNo: 'BH-DEMO-208', readStatus: 1
      },
      {
        id: 209, createTime: isoDateTime(monthsAgo(1, 25)), pipelineStatus: 'LOST', fullName: 'Ella Novak', emailAddress: 'ella.n@example.com',
        leadSource: 'META_AD', campaign: 'Chongqing & Chengdu', replyChannel: 'MESSENGER', destination: 'Chengdu pandas', travelWhen: 'Apr 2027', adults: 1, children: 0,
        lostReason: 'NO_RESPONSE', readStatus: 1
      },
      {
        id: 210, createTime: isoDateTime(monthsAgo(2, 10)), pipelineStatus: 'WON', fullName: 'Oliver Grant', emailAddress: 'oliver.g@example.com',
        leadSource: 'WEBSITE', replyChannel: 'EMAIL', destination: 'Japan', travelWhen: 'Nov 2027', adults: 2, children: 0, assigneeId: 1, assigneeName: 'Admin',
        quoteSentDate: isoDate(monthsAgo(2, 13)), finalPriceUsd: 7350, readStatus: 1
      },
      {
        id: 211, createTime: isoDateTime(day(-3, 11)), pipelineStatus: 'CONTACTED', fullName: 'Mia Johansson', phoneNumber: '+46 70 000 0211',
        leadSource: 'META_AD', campaign: 'Beijing & Shanghai', replyChannel: 'WHATSAPP', destination: 'Shanghai, Beijing', travelWhen: 'May 2027', adults: 1, children: 0,
        nextFollowUp: isoDate(day(2)), openToGroup: true, readStatus: 1,
        tripRequirements: 'Solo traveller, happy to join a small group, vegetarian meals'
      }
    ] as Seed[]
  ).map(row => ({ enquiryCategory: 'TAILOR_MADE', ...row, ...BATCH1[row.id] }) as MockEnquiry);

const hoursAfter = (createTime: string | undefined, hours: number) => (createTime ? isoDateTime(new Date(Date.parse(createTime.replace(' ', 'T')) + hours * 3600000)) : undefined);

/** Batch 1 fields (nationality, budget, contact method, first reply, cadence, order dates), all made up */
const BATCH1: Record<number, Partial<MockEnquiry>> = {
  201: { nationality: 'AU', country: 'AU', budgetRange: '2000_3500', preferredContactMethod: 'WHATSAPP', followUpCount: 1, firstContactDate: isoDate(day(-4)), startDate: isoDate(day(45)) },
  202: { nationality: 'ES', country: 'ES', budgetRange: 'UNDER_1000', preferredContactMethod: 'EMAIL', followUpCount: 4, autoReplySentAt: isoDateTime(day(-6, 9)) },
  203: { nationality: 'NO', country: 'NO', budgetRange: 'NOT_SURE', preferredContactMethod: 'MESSENGER', followUpCount: 0 },
  204: { nationality: 'JP', country: 'SG', budgetRange: '1000_2000', preferredContactMethod: 'EMAIL', followUpCount: 0, autoReplySentAt: isoDateTime(day(-1, 13)) },
  205: { nationality: 'GB', country: 'GB', budgetRange: '1000_2000', preferredContactMethod: 'EMAIL', followUpCount: 2, autoReplySentAt: isoDateTime(day(-12, 10)) },
  206: { nationality: 'DE', country: 'DE', budgetRange: '2000_3500', preferredContactMethod: 'WHATSAPP', depositPaidDate: isoDate(day(-20)), balanceDueDate: isoDate(day(35)) },
  208: { nationality: 'IN', country: 'AE', budgetRange: '2000_3500', preferredContactMethod: 'WHATSAPP', depositPaidDate: isoDate(day(-25)), balanceDueDate: isoDate(day(0)) },
  210: { nationality: 'US', country: 'US', budgetRange: 'OVER_5000', preferredContactMethod: 'EMAIL', depositPaidDate: isoDate(day(-50)) },
  211: { nationality: 'SE', country: 'SE', budgetRange: '1000_2000', preferredContactMethod: 'WHATSAPP', followUpCount: 1 }
};
/** Minutes to the first staff reply per sample customer (for the report) */
export const FIRST_REPLY_HOURS: Record<number, number> = { 102: 3, 103: 1.5, 104: 26, 105: 0.5, 106: 8, 201: 0.4, 202: 5, 205: 2, 206: 1, 207: 30, 208: 0.7, 209: 52, 210: 4, 211: 6 };
export const withFirstReply = (row: MockEnquiry): MockEnquiry =>
  FIRST_REPLY_HOURS[row.id] !== undefined && !row.firstReplyTime ? { ...row, firstReplyTime: hoursAfter(row.createTime, FIRST_REPLY_HOURS[row.id]) } : row;
