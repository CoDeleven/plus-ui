import i18n from '@/lang/index';

/** Name of an icon or icon group in the current admin language (Chinese in Chinese mode, English otherwise). */
export const activityIconText = (item: { zh: string; en: string }): string => {
  const locale = String((i18n.global.locale as any).value ?? i18n.global.locale);
  return locale === 'zh_CN' ? item.zh : item.en;
};
