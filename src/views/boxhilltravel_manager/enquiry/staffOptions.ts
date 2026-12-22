/**
 * Staff for the "Assigned to" lists: the enquiry staff list, or (for users who only have the old
 * Messages permissions) the system user list Messages used. Empty when neither is allowed.
 */
import { listEnquiryStaffOptions } from '@/api/boxhilltravel_manager/enquiry';
import type { StaffOptionVO } from '@/api/boxhilltravel_manager/enquiry/types';
import { listUser } from '@/api/system/user';
import { checkPermi } from '@/utils/permission';

export const loadStaffOptions = async (): Promise<StaffOptionVO[]> => {
  try {
    if (checkPermi(['boxhilltravel_manager:enquiry:list'])) return (await listEnquiryStaffOptions()).data || [];
    // Without the user-list permission the request would only show a "no permission" message
    if (checkPermi(['boxhilltravel_manager:contact_us:edit']) && checkPermi(['system:user:list'])) {
      const res = await listUser({ pageNum: 1, pageSize: 100, status: '0' } as any);
      return (res.data?.rows || []).map(u => ({ userId: u.userId, nickName: u.nickName }));
    }
  } catch {
    /* no list: assignee shows as plain text */
  }
  return [];
};
