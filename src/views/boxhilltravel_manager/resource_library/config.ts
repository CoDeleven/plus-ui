/** Permissions and labels of the three resource libraries */
import type { ResourceType } from '@/api/boxhilltravel_manager/resource/types';

export const RESOURCE_TYPES: ResourceType[] = ['HOTEL', 'SIGHT', 'EXPERIENCE'];

/** `boxhilltravel_manager:resource_hotel:list` / `:query` / `:add` / `:edit` / `:remove` */
export const perm = (type: ResourceType, action: 'list' | 'query' | 'add' | 'edit' | 'remove') =>
  `boxhilltravel_manager:resource_${type.toLowerCase()}:${action}`;

/** See and edit cost prices (all three libraries). Without it the cost tab and fields are hidden. */
export const COST_PERMISSION = 'boxhilltravel_manager:resource:cost';

/** Use the picker in the quote editor (staff who edit proposals have it through tm_proposal:edit) */
export const PICK_PERMISSIONS = ['boxhilltravel_manager:resource:pick', 'boxhilltravel_manager:tm_proposal:edit'];

/** i18n keys per library */
export const TYPE_LABEL: Record<ResourceType, { list: string; one: string; add: string; icon: string }> = {
  HOTEL: { list: 'rlHotels', one: 'rlHotel', add: 'rlAddHotel', icon: 'House' },
  SIGHT: { list: 'rlSights', one: 'rlSight', add: 'rlAddSight', icon: 'Camera' },
  EXPERIENCE: { list: 'rlExperiences', one: 'rlExperience', add: 'rlAddExperience', icon: 'Star' }
};

/** Hotel levels a single hotel can have (MIXED only makes sense for a whole trip) */
export const HOTEL_ONLY_LEVELS = ['STANDARD_3', 'SUPERIOR_4', 'DELUXE_5'];

export const COST_CURRENCIES = ['CNY', 'USD', 'JPY', 'EUR', 'THB', 'VND', 'KRW', 'HKD'];

/** Picture rule of the site: upload WebP or JPG, the website serves WebP in phone and desktop sizes */
export const PICTURE_TYPES = ['webp', 'jpg', 'jpeg', 'png'];
export const PICTURE_LIMIT = 8;
export const PICTURE_MAX_MB = 5;
