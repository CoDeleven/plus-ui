export interface DepartureVO {
  /**
   * 
   */
  id: string | number;
  /**
   * 出发日期
   */
  departureDate: string;
  /**
   * 返程日期
   */
  returnDate: string;
  /**
   * 行程天数
   */
  durationDays: number;
  /**
   * 团期类型 1固定 2不固定
   */
  departureType: number;
  /**
   * 核载人数
   */
  maxCapacity: number;
  /**
   * 最小成团人数
   */
  minCapacity: number;
  /**
   * 已预订人数
   */
  bookedCount: number;
  /**
   * 剩余名额
   */
  availableCount: number;
  /**
   * 原价
   */
  basePrice: number;
  /**
   * 售价
   */
  salePrice: number;
  /**
   * 折扣率
   */
  discountRate: number;
  /**
   * 状态 1可预订 2已满 3已结束 4已取消
   */
  status: number;
  /**
   * 备注
   */
  remark: string;

  /** Staff stopped new bookings on this date without cancelling it. */
  salesClosed?: boolean;
  /**
   * 有效订单数（待付款、已支付、已确认、已完成），只在 GET /{id} 返回
   */
  activeOrderCount?: number;
  /**
   * 有效订单的旅客人数，只在 GET /{id} 返回
   */
  activeTravelerCount?: number;
}

export interface DepartureForm extends BaseEntity {
  /**
   * 
   */
  id?: string | number;
  /**
   * 线路ID
   */
  tourId?: string | number;
  /**
   * 出发日期
   */
  departureDate?: string;
  /**
   * 返程日期
   */
  returnDate?: string;
  /**
   * 行程天数
   */
  durationDays?: number;
  /**
   * 团期类型 1固定 2不固定
   */
  departureType?: number;
  /**
   * 核载人数
   */
  maxCapacity?: number;
  /**
   * 最小成团人数
   */
  minCapacity?: number;
  /**
   * 已预订人数
   */
  bookedCount?: number;
  /**
   * 剩余名额
   */
  availableCount?: number;
  /**
   * 原价
   */
  basePrice?: number;
  /**
   * 售价
   */
  salePrice?: number;
  /**
   * 折扣率
   */
  discountRate?: number;
  /**
   * 状态 1可预订 2已满 3已结束 4已取消
   */
  status?: number;
  /**
   * 备注
   */
  remark?: string;

  /** Stop new bookings on this date without cancelling it. */
  salesClosed?: boolean;
}

export interface DepartureQuery extends PageQuery {
  /**
   * 线路ID
   */
  tourId?: string | number;
  /**
   * 状态 1可预订 2已满 3已结束 4已取消
   */
  status?: number;
  /**
   * Only departures on or after this date (YYYY-MM-DD)
   */
  fromDate?: string;
  /**
   * 日期范围参数
   */
  params?: any;
}
