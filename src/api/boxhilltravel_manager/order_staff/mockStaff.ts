/** Dev-server mock of staff-created orders, offline payments and order source (made-up data) */
import { isEmail } from './rules';
import type { OfflinePaymentVO, StaffOrderForm, StaffOrderResultVO } from './types';
import { OFFLINE_METHODS, ORDER_SOURCES } from './types';

type Handler = (match: RegExpMatchArray, params: Record<string, any>, body: any) => unknown;

export const createStaffMock = (ctx: { fail: (m: string) => never; now: () => string }): Array<[string, RegExp, Handler]> => {
  const payments: Record<string, OfflinePaymentVO[]> = {
    '9102': [{ id: 1, orderId: 9102, amount: 1500, currency: 'USD', paidOn: '2026-12-05', method: 'BANK_TRANSFER', reference: 'DEMO-TRANSFER-001', note: 'Deposit by bank transfer', createTime: '2026-12-06 09:15:00', createByName: 'Admin' }]
  };
  const sources: Record<string, { orderSource: string; sourceNote?: string }> = {};
  let seq = 300;

  const create = (b: StaffOrderForm): StaffOrderResultVO => {
    if (!isEmail(b?.customerEmail)) ctx.fail('Enter the customer email');
    if (!b.travellers?.length || b.travellers.some(t => !t.firstName?.trim() || !t.lastName?.trim())) ctx.fail('Every traveller needs a first and last name');
    if (!b.tourId || !b.departureId) ctx.fail('Choose the tour and departure');
    if (!ORDER_SOURCES.includes(b.orderSource)) ctx.fail('Choose where the booking came from');
    seq += 1;
    const sendLink = b.sendPayLink && !b.alreadyUnderWay;
    return {
      orderId: 9200 + seq,
      orderNo: `BH${ctx.now().slice(2, 10).replace(/-/g, '')}${String(seq).padStart(4, '0')}`,
      customerCreated: !/walsh|martin/i.test(b.customerEmail),
      invitationSent: !/walsh|martin/i.test(b.customerEmail),
      payLinkSent: sendLink,
      payLinkUrl: sendLink ? `https://www.boxhilltravel.com/account/orders/${9200 + seq}/pay` : undefined,
      paymentKind: b.alreadyUnderWay ? 'NONE' : Number(b.expectedAmountDue) < Number(b.expectedTotal) ? 'DEPOSIT' : 'FULL',
      amountDue: b.alreadyUnderWay ? 0 : Number(b.expectedAmountDue) || 0,
      currency: 'USD'
    };
  };

  const record = (orderId: string, b: OfflinePaymentVO) => {
    if (!(Number(b?.amount) > 0)) ctx.fail('Amount must be more than 0');
    if (!OFFLINE_METHODS.includes(b.method)) ctx.fail('Choose how it was paid');
    if (!b.reference?.trim()) ctx.fail('Enter the payment reference');
    if (b.paidOn > ctx.now().slice(0, 10)) ctx.fail('The payment date cannot be in the future');
    const row: OfflinePaymentVO = { ...b, id: ++seq, orderId, createTime: ctx.now(), createByName: 'Admin' };
    payments[orderId] = [...(payments[orderId] || []), row];
    return row;
  };

  return [
    ['post', /^\/boxhilltravel_manager\/order\/staff-create$/, (_m, _p, b) => create(b)],
    ['get', /^\/boxhilltravel_manager\/order\/(\d+)\/offline-payments$/, m => payments[m[1]] || []],
    ['post', /^\/boxhilltravel_manager\/order\/(\d+)\/offline-payments$/, (m, _p, b) => record(m[1], b)],
    [
      'put',
      /^\/boxhilltravel_manager\/order\/(\d+)\/source$/,
      (m, _p, b) => {
        if (!ORDER_SOURCES.includes(b?.orderSource)) ctx.fail('Unknown source');
        sources[m[1]] = { orderSource: b.orderSource, sourceNote: b.sourceNote };
      }
    ]
  ];
};
