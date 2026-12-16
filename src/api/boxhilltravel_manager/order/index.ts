import type {
  CancellationQuoteForm,
  CancellationQuoteVO,
  OrderQuery,
  OrderRefundForm,
  OrderRefundVO,
  OrderVO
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

export const quoteCancellation = (id: string | number, data: CancellationQuoteForm): AxiosPromise<CancellationQuoteVO> => {
  return request({
    url: '/boxhilltravel_manager/order/' + id + '/cancellationQuote',
    method: 'post',
    data
  });
};
