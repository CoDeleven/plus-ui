export interface CustomerContactUsVO {
  id: string | number;
  fullName: string;
  emailAddress: string;
  phoneNumber: string;
  enquiryType: string;
  message: string;
  ipAddress?: string;
  readStatus: number;
  readTime?: string;
  lastRepliedAt?: string;
  repliedBy?: string | number;
  /** 0 new, 1 in progress, 2 resolved */
  handleStatus?: number;
  assigneeId?: string | number;
  assigneeName?: string;
  /** Internal note for staff only; never shown or emailed to the customer. */
  staffNote?: string;
  createTime?: string;
  updateTime?: string;
}

export interface CustomerContactUsReplyForm {
  replyBody: string;
}

export interface HolidaysContactUsReplyVO {
  id: string | number;
  contactUsId: string | number;
  replyBody: string;
  sentTo?: string;
  sentAt?: string;
  sendStatus?: string;
  errorMessage?: string;
  createBy?: string | number;
  createByName?: string;
  createTime?: string;
}

export interface CustomerContactUsQuery extends PageQuery {
  fullName?: string;
  emailAddress?: string;
  phoneNumber?: string;
  enquiryType?: string;
  message?: string;
  ipAddress?: string;
  readStatus?: number;
  handleStatus?: number;
  assigneeId?: string | number;
  params?: any;
}

export interface CustomerContactUsChangeStatusForm {
  id: string | number;
  readStatus: number;
}

export interface CustomerContactUsHandleStatusForm {
  id: string | number;
  handleStatus: number;
}

export interface CustomerContactUsAssignForm {
  id: string | number;
  /** undefined/null unassigns the enquiry. */
  assigneeId?: string | number;
}

export interface CustomerContactUsStaffNoteForm {
  id: string | number;
  staffNote?: string;
}
