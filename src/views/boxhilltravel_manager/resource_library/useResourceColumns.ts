/** Extra list columns per library (after name and place) */
import type { AnyResource, ResourceType, ResourceVO } from '@/api/boxhilltravel_manager/resource/types';
import { useResourceLabels } from './useResourceLabels';

type TagType = 'primary' | 'success' | 'warning' | 'info' | 'danger';
export interface Cell {
  main?: string;
  sub?: string;
  tag?: string;
  tagType?: TagType;
}
export interface Column {
  key: string;
  label: string;
  width?: number;
  align?: 'left' | 'center' | 'right';
  cell: (row: ResourceVO) => Cell;
}

export const useResourceColumns = () => {
  const { bt, hotelLevelLabel, weekdayText, usd, codesText } = useResourceLabels();
  const r = (row: ResourceVO) => row as AnyResource;
  const levelTag = (level?: string): TagType => (level === 'DELUXE_5' ? 'warning' : level === 'SUPERIOR_4' ? 'primary' : 'info');
  const duration = (label = 'rlDuration'): Column => ({ key: 'duration', label, width: 120, cell: row => ({ main: r(row).durationText || undefined }) });

  const columnsFor = (type: ResourceType): Column[] => {
    switch (type) {
      case 'HOTEL':
        return [
          { key: 'level', label: 'rlHotelLevel', width: 150, cell: row => ({ tag: hotelLevelLabel(r(row).hotelLevel), tagType: levelTag(r(row).hotelLevel), sub: r(row).hotelType ? bt(`rlHotelType${r(row).hotelType}`) : undefined }) },
          {
            key: 'rooms',
            label: 'rlRoomTypes',
            width: 170,
            cell: row => ({
              main: (r(row).roomTypes || []).map(room => room.name).join(', ') || bt('rlNoRoomTypes'),
              sub: r(row).breakfastIncluded ? bt('rlBreakfastIncluded') : bt('rlBreakfastNotIncluded')
            })
          }
        ];
      case 'SIGHT':
        return [
          duration('rlSuggestedDuration'),
          { key: 'closed', label: 'rlClosedDays', width: 150, cell: row => ({ main: weekdayText(r(row).closedWeekdays) || bt('rlOpenEveryDay'), sub: r(row).closedNote }) }
        ];
      case 'EXPERIENCE':
        return [
          duration(),
          { key: 'price', label: 'rlPricePerPerson', width: 130, align: 'right', cell: row => (r(row).pricePerPerson != null ? { main: usd(r(row).pricePerPerson) } : { sub: bt('rlNoPrice') }) }
        ];
      case 'RESTAURANT':
        return [
          { key: 'cuisine', label: 'rlCuisine', width: 150, cell: row => ({ main: r(row).cuisine, sub: codesText(r(row).mealTypes, 'rlMeal') }) },
          { key: 'address', label: 'rlAddress', width: 180, cell: row => ({ sub: r(row).address }) }
        ];
      case 'VEHICLE':
        return [
          { key: 'class', label: 'rlVehicleClass', width: 150, cell: row => ({ tag: r(row).vehicleClass, main: r(row).modelText, sub: r(row).seats ? bt('rlSeatsGuests', { seats: r(row).seats, guests: r(row).maxGuests ?? '-' }) : undefined }) },
          { key: 'hours', label: 'rlHoursIncluded', width: 110, align: 'center', cell: row => ({ main: r(row).hoursIncluded ? String(r(row).hoursIncluded) : undefined }) }
        ];
      case 'GUIDE':
        return [
          { key: 'lang', label: 'rlLanguages', width: 180, cell: row => ({ main: codesText(r(row).languages, 'rlLang') }) },
          { key: 'hours', label: 'rlHoursIncluded', width: 110, align: 'center', cell: row => ({ main: r(row).hoursIncluded ? String(r(row).hoursIncluded) : undefined }) }
        ];
      case 'TRANSPORT':
        return [
          { key: 'mode', label: 'rlMode', width: 150, cell: row => ({ tag: r(row).mode ? bt(`rlMode${r(row).mode}`) : undefined, main: [r(row).className, r(row).typicalNumber].filter(Boolean).join(' · ') || undefined }) },
          { key: 'dist', label: 'rlDistanceKm', width: 120, cell: row => ({ main: r(row).distanceKm != null ? `${r(row).distanceKm} km` : undefined, sub: r(row).durationText }) }
        ];
      case 'SERVICE':
        return [
          { key: 'cat', label: 'rlServiceCategory', width: 140, cell: row => ({ tag: r(row).category ? bt(`rlServiceCat${r(row).category}`) : undefined, sub: r(row).unit ? bt(`rlUnit${r(row).unit}`) : undefined }) },
          { key: 'price', label: 'rlPricePerUnitUsd', width: 130, align: 'right', cell: row => (r(row).pricePerUnit != null ? { main: usd(r(row).pricePerUnit) } : { sub: bt('rlNoPrice') }) }
        ];
      case 'PACKAGE':
        return [
          { key: 'nights', label: 'rlNights', width: 120, cell: row => ({ main: r(row).nights ? bt('rlNightsN', { n: r(row).nights }) : undefined, sub: r(row).cabinText }) },
          { key: 'meals', label: 'rlCoversMeals', width: 140, cell: row => ({ tag: r(row).coversMeals ? bt('rlIncluded') : bt('rlNotIncluded'), tagType: r(row).coversMeals ? 'success' : 'info' }) }
        ];
      default:
        return [];
    }
  };
  return { columnsFor };
};
