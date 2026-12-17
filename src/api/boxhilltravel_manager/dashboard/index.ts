import type { DashboardSummaryVO } from '@/api/boxhilltravel_manager/dashboard/types';
import type { AxiosPromise } from '@/utils/api-types';
import request from '@/utils/request';

export const getDashboardSummary = (params?: { departureDays?: number; topToursLimit?: number }): AxiosPromise<DashboardSummaryVO> => {
  return request({
    url: '/boxhilltravel_manager/dashboard/summary',
    method: 'get',
    params
  });
};
