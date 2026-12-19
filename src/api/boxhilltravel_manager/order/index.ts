import type {
  CancellationQuoteForm,
  CancellationQuoteVO,
  OrderCancelForm,
  OrderEventVO,
  OrderQuery,
  OrderRefundForm,
  OrderRefundVO,
  OrderVO,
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

export const markOrderCompleted = (id: string | number): AxiosPromise<void> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/markCompleted',
    method: 'put'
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
