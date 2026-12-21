import type {
  AddTravelerForm,
  AdjustDatesForm,
  CancellationQuoteForm,
  ChangeDepartureForm,
  CancellationQuoteVO,
  OrderCancelForm,
  OrderEventVO,
  OrderQuery,
  OrderRefundForm,
  OrderRefundVO,
  OrderVO,
  RemoveTravelerForm,
  RoomArrangementForm,
  StaffTravelerEditForm
} from '@/api/boxhilltravel_manager/order/types';
import type { PageResult } from '@/api/types';
import type { AxiosPromise } from '@/utils/api-types';
import request from '@/utils/request';

export const listOrder = (query?: OrderQuery): AxiosPromise<PageResult<OrderVO>> => {
  return request({
    url: '/boxhilltravel_manager/order/list',
    method: 'get',
    params: query
  });
};

export const getOrder = (id: string | number): AxiosPromise<OrderVO> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id,
    method: 'get'
  });
};

/**
 * Mark an order as traveled (completed). The backend refuses an order whose return date is today or
 * later unless `force` is set.
 */
export const markOrderCompleted = (id: string | number, force = false): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/markCompleted',
    method: 'put',
    params: force ? { force: true } : undefined
  });
};

export const refundOrder = (id: string | number, data: OrderRefundForm): AxiosPromise<OrderRefundVO> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/refund',
    method: 'post',
    data
  });
};

export const listOrderRefunds = (id: string | number): AxiosPromise<OrderRefundVO[]> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/refunds',
    method: 'get'
  });
};

export const confirmOrder = (id: string | number): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/confirm',
    method: 'put'
  });
};

export const resendOrderConfirmation = (id: string | number): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/resendConfirmation',
    method: 'post'
  });
};

// Emails the customer a fresh link to pay the balance of a deposit-paid order (holidays#136).
export const resendBalanceLink = (id: string | number): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/resendBalanceLink',
    method: 'post'
  });
};

export const cancelOrder = (id: string | number, data: OrderCancelForm): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/cancel',
    method: 'put',
    data
  });
};

export const quoteCancellation = (id: string | number, data: CancellationQuoteForm): AxiosPromise<CancellationQuoteVO> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/cancellationQuote',
    method: 'post',
    data
  });
};

export const updateOrderTraveler = (id: string | number, travelerId: string | number, data: StaffTravelerEditForm): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/travelers/' + travelerId,
    method: 'put',
    data
  });
};

/** Lock the traveller details on the customer's behalf (holidays#79). */
export const lockOrderTravelerDetails = (id: string | number): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/travelers/lock',
    method: 'put'
  });
};

/** Unlock the traveller details so the customer can edit and confirm them again (holidays#79). */
export const unlockOrderTravelerDetails = (id: string | number): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/travelers/unlock',
    method: 'put'
  });
};

export const updateOrderStaffRemark = (id: string | number, staffRemark: string): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/staffRemark',
    method: 'put',
    data: { staffRemark }
  });
};

export const listOrderEvents = (id: string | number): AxiosPromise<OrderEventVO[]> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/events',
    method: 'get'
  });
};

// Free booking changes (holidays#137). Each one logs to the order history and emails the customer.

/** Replace a traveller with another person (free, staff only). */
export const replaceOrderTraveler = (id: string | number, travelerId: string | number, data: StaffTravelerEditForm): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/travelers/' + travelerId + '/replace',
    method: 'put',
    data
  });
};

/** Add a traveller: checks seats, prices at the booked per-person price. */
export const addOrderTraveler = (id: string | number, data: AddTravelerForm): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/travelers',
    method: 'post',
    data
  });
};

/** Remove a traveller: refunds per the cancellation policy. */
export const removeOrderTraveler = (id: string | number, travelerId: string | number, data: RemoveTravelerForm): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/travelers/' + travelerId,
    method: 'delete',
    data
  });
};

/** Move the order to another departure of the same tour. */
export const changeOrderDeparture = (id: string | number, data: ChangeDepartureForm): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/departure',
    method: 'put',
    data
  });
};

/** Change the number of single rooms (share <-> own room). */
export const changeOrderRoomArrangement = (id: string | number, data: RoomArrangementForm): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/rooms',
    method: 'put',
    data
  });
};

/** Arrive earlier / depart later (no seat or price change). */
export const adjustOrderDates = (id: string | number, data: AdjustDatesForm): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/dates',
    method: 'put',
    data
  });
};
