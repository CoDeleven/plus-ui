/**
 * English / Chinese labels for the tailor-made codes (statuses, lost reasons, hotel levels, note
 * types). They come from the locale files, not from sys_dict, because the dict rows of #142 only
 * hold English labels. An unknown code (e.g. a new dict value) is shown as it is.
 */
import { useI18n } from 'vue-i18n';
import { useBoxhillI18n } from '../useBoxhillI18n';

export const useTailorMadeLabels = () => {
  const { bt } = useBoxhillI18n();
  const { te } = useI18n();

  const label = (prefix: string, code?: string | null, fallback = '-') => {
    if (!code) return fallback;
    const key = `${prefix}${code}`;
    return te(`boxhilltravelManager.text.${key}`) ? bt(key) : code;
  };

  /** "2 adults, 1 child" / "2 位成人，1 位儿童" */
  const travellersText = (adults?: number, children?: number) => {
    const a = Number(adults) || 0;
    const c = Number(children) || 0;
    const adultText = bt(a === 1 ? 'tmOneAdult' : 'tmTravellersAdults', { adults: a });
    if (!c) return adultText;
    return bt('tmTravellersAdultsChildren', { adults: adultText, children: bt(c === 1 ? 'tmOneChild' : 'tmChildrenN', { n: c }) });
  };

  return {
    travellersText,
    statusLabel: (code?: string | null) => label('tmStatus', code || 'NEW'),
    versionLabel: (code?: string | null) => label('tmVersionStatus', code),
    proposalStatusLabel: (code?: string | null) => label('tmVersionStatus', code),
    lostReasonLabel: (code?: string | null) => label('tmLost', code),
    hotelLevelLabel: (code?: string | null) => label('tmHotel', code),
    noteTypeLabel: (code?: string | null) => label('tmNote', code),
    channelLabel: (code?: string | null) => label('tmChannel', code)
  };
};
