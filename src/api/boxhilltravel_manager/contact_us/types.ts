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
  params?: any;
}

export interface CustomerContactUsChangeStatusForm {
  id: string | number;
  readStatus: number;
}
