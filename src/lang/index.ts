
import { createI18n } from 'vue-i18n';
import { LanguageEnum } from '@/enums/LanguageEnum';
import en_US from '@/lang/en_US';
import zh_CN from '@/lang/zh_CN';
import { resourceLibraryText } from '@/lang/resourceLibrary';


export const getLanguage = (): LanguageEnum => {
  const language = useStorage<LanguageEnum>('language', LanguageEnum.en_US);
  if (language.value) {
    return language.value;
  }
  return LanguageEnum.en_US;
};

const i18n = createI18n({
  globalInjection: true,
  allowComposition: true,
  legacy: false,
  locale: getLanguage(),
  messages: {
    zh_CN: zh_CN,
    en_US: en_US
  }
});

// Resource library texts live in their own file (bt('rl…'))
i18n.global.mergeLocaleMessage('en_US', { boxhilltravelManager: { text: resourceLibraryText.en_US } });
i18n.global.mergeLocaleMessage('zh_CN', { boxhilltravelManager: { text: resourceLibraryText.zh_CN } });

export default i18n;

export type LanguageType = typeof zh_CN;
