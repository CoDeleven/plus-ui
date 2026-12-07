/**
 * Country name -> ISO 3166-1 alpha-2 code, and flag rendering helpers for the Tour List.
 *
 * Flags are emoji built from the ISO code (no network, no extra dependency), drawn once to a small
 * 4:3 image so they all share one size. Windows does not draw flag emoji (it shows two letters), so
 * supportsFlagEmoji() checks once and the page falls back to a same-size code badge ("VN").
 */

const COUNTRY_CODES: Record<string, string> = {
  // Asia
  china: 'CN', 'mainland china': 'CN', 'peoples republic of china': 'CN', prc: 'CN', 中国: 'CN',
  'hong kong': 'HK', hongkong: 'HK', 香港: 'HK', 'china hong kong': 'HK',
  macau: 'MO', macao: 'MO', 澳门: 'MO',
  taiwan: 'TW', 台湾: 'TW',
  japan: 'JP', 日本: 'JP',
  'south korea': 'KR', korea: 'KR', 'republic of korea': 'KR', 韩国: 'KR',
  'north korea': 'KP', 朝鲜: 'KP',
  mongolia: 'MN', 蒙古: 'MN',
  vietnam: 'VN', 'viet nam': 'VN', 越南: 'VN',
  thailand: 'TH', 泰国: 'TH',
  cambodia: 'KH', 柬埔寨: 'KH',
  laos: 'LA', 'lao pdr': 'LA', 老挝: 'LA',
  myanmar: 'MM', burma: 'MM', 缅甸: 'MM',
  malaysia: 'MY', 马来西亚: 'MY',
  singapore: 'SG', 新加坡: 'SG',
  indonesia: 'ID', bali: 'ID', 印度尼西亚: 'ID', 印尼: 'ID',
  philippines: 'PH', 菲律宾: 'PH',
  brunei: 'BN', 文莱: 'BN',
  'timor-leste': 'TL', 'east timor': 'TL',
  india: 'IN', 印度: 'IN',
  nepal: 'NP', 尼泊尔: 'NP',
  bhutan: 'BT', 不丹: 'BT',
  'sri lanka': 'LK', 斯里兰卡: 'LK',
  maldives: 'MV', 马尔代夫: 'MV',
  bangladesh: 'BD', 孟加拉国: 'BD',
  pakistan: 'PK', 巴基斯坦: 'PK',
  afghanistan: 'AF',
  kazakhstan: 'KZ', 哈萨克斯坦: 'KZ',
  uzbekistan: 'UZ', 乌兹别克斯坦: 'UZ',
  kyrgyzstan: 'KG', 吉尔吉斯斯坦: 'KG',
  tajikistan: 'TJ', 塔吉克斯坦: 'TJ',
  turkmenistan: 'TM', 土库曼斯坦: 'TM',
  // Middle East
  turkey: 'TR', turkiye: 'TR', türkiye: 'TR', 土耳其: 'TR',
  'united arab emirates': 'AE', uae: 'AE', dubai: 'AE', 阿联酋: 'AE',
  qatar: 'QA', 卡塔尔: 'QA',
  oman: 'OM', 阿曼: 'OM',
  'saudi arabia': 'SA', 沙特阿拉伯: 'SA',
  jordan: 'JO', 约旦: 'JO',
  israel: 'IL', 以色列: 'IL',
  palestine: 'PS',
  lebanon: 'LB', 黎巴嫩: 'LB',
  iran: 'IR', 伊朗: 'IR',
  iraq: 'IQ',
  bahrain: 'BH',
  kuwait: 'KW',
  georgia: 'GE', 格鲁吉亚: 'GE',
  armenia: 'AM', 亚美尼亚: 'AM',
  azerbaijan: 'AZ', 阿塞拜疆: 'AZ',
  cyprus: 'CY', 塞浦路斯: 'CY',
  // Europe
  'united kingdom': 'GB', uk: 'GB', 'great britain': 'GB', britain: 'GB', england: 'GB', scotland: 'GB', wales: 'GB', 英国: 'GB',
  ireland: 'IE', 爱尔兰: 'IE',
  france: 'FR', 法国: 'FR',
  germany: 'DE', 德国: 'DE',
  italy: 'IT', 意大利: 'IT',
  spain: 'ES', 西班牙: 'ES',
  portugal: 'PT', 葡萄牙: 'PT',
  netherlands: 'NL', holland: 'NL', 'the netherlands': 'NL', 荷兰: 'NL',
  belgium: 'BE', 比利时: 'BE',
  luxembourg: 'LU', 卢森堡: 'LU',
  switzerland: 'CH', 瑞士: 'CH',
  austria: 'AT', 奥地利: 'AT',
  liechtenstein: 'LI',
  monaco: 'MC', 摩纳哥: 'MC',
  'vatican city': 'VA', vatican: 'VA', 梵蒂冈: 'VA',
  'san marino': 'SM',
  andorra: 'AD',
  malta: 'MT', 马耳他: 'MT',
  greece: 'GR', 希腊: 'GR',
  denmark: 'DK', 丹麦: 'DK',
  norway: 'NO', 挪威: 'NO',
  sweden: 'SE', 瑞典: 'SE',
  finland: 'FI', 芬兰: 'FI',
  iceland: 'IS', 冰岛: 'IS',
  poland: 'PL', 波兰: 'PL',
  'czech republic': 'CZ', czechia: 'CZ', 捷克: 'CZ',
  slovakia: 'SK', 斯洛伐克: 'SK',
  hungary: 'HU', 匈牙利: 'HU',
  slovenia: 'SI', 斯洛文尼亚: 'SI',
  croatia: 'HR', 克罗地亚: 'HR',
  'bosnia and herzegovina': 'BA', bosnia: 'BA', 波黑: 'BA',
  serbia: 'RS', 塞尔维亚: 'RS',
  montenegro: 'ME', 黑山: 'ME',
  albania: 'AL', 阿尔巴尼亚: 'AL',
  'north macedonia': 'MK', macedonia: 'MK', 北马其顿: 'MK',
  bulgaria: 'BG', 保加利亚: 'BG',
  romania: 'RO', 罗马尼亚: 'RO',
  moldova: 'MD',
  ukraine: 'UA', 乌克兰: 'UA',
  belarus: 'BY',
  russia: 'RU', 'russian federation': 'RU', 俄罗斯: 'RU',
  estonia: 'EE', 爱沙尼亚: 'EE',
  latvia: 'LV', 拉脱维亚: 'LV',
  lithuania: 'LT', 立陶宛: 'LT',
  // Africa
  egypt: 'EG', 埃及: 'EG',
  morocco: 'MA', 摩洛哥: 'MA',
  tunisia: 'TN', 突尼斯: 'TN',
  algeria: 'DZ',
  'south africa': 'ZA', 南非: 'ZA',
  kenya: 'KE', 肯尼亚: 'KE',
  tanzania: 'TZ', 坦桑尼亚: 'TZ',
  uganda: 'UG', 乌干达: 'UG',
  rwanda: 'RW', 卢旺达: 'RW',
  ethiopia: 'ET', 埃塞俄比亚: 'ET',
  namibia: 'NA', 纳米比亚: 'NA',
  botswana: 'BW', 博茨瓦纳: 'BW',
  zimbabwe: 'ZW', 津巴布韦: 'ZW',
  zambia: 'ZM', 赞比亚: 'ZM',
  mozambique: 'MZ',
  madagascar: 'MG', 马达加斯加: 'MG',
  mauritius: 'MU', 毛里求斯: 'MU',
  seychelles: 'SC', 塞舌尔: 'SC',
  ghana: 'GH',
  nigeria: 'NG',
  senegal: 'SN',
  // Americas
  'united states': 'US', 'united states of america': 'US', usa: 'US', us: 'US', america: 'US', 美国: 'US',
  canada: 'CA', 加拿大: 'CA',
  mexico: 'MX', 墨西哥: 'MX',
  cuba: 'CU', 古巴: 'CU',
  jamaica: 'JM',
  bahamas: 'BS',
  'dominican republic': 'DO',
  'puerto rico': 'PR',
  guatemala: 'GT', 危地马拉: 'GT',
  belize: 'BZ',
  honduras: 'HN',
  'el salvador': 'SV',
  nicaragua: 'NI',
  'costa rica': 'CR', 哥斯达黎加: 'CR',
  panama: 'PA', 巴拿马: 'PA',
  colombia: 'CO', 哥伦比亚: 'CO',
  venezuela: 'VE',
  ecuador: 'EC', 厄瓜多尔: 'EC', galapagos: 'EC',
  peru: 'PE', 秘鲁: 'PE',
  bolivia: 'BO', 玻利维亚: 'BO',
  chile: 'CL', 智利: 'CL',
  argentina: 'AR', 阿根廷: 'AR',
  uruguay: 'UY', 乌拉圭: 'UY',
  paraguay: 'PY',
  brazil: 'BR', 巴西: 'BR',
  antarctica: 'AQ', 南极洲: 'AQ', 南极: 'AQ',
  // Oceania
  australia: 'AU', 澳大利亚: 'AU', 澳洲: 'AU',
  'new zealand': 'NZ', 新西兰: 'NZ',
  fiji: 'FJ', 斐济: 'FJ',
  'papua new guinea': 'PG',
  vanuatu: 'VU',
  samoa: 'WS',
  tonga: 'TO',
  'new caledonia': 'NC',
  'french polynesia': 'PF', tahiti: 'PF'
};

const normalise = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[’'.]/g, '')
    .replace(/^the\s+/, '')
    .replace(/\s+/g, ' ');

/** ISO alpha-2 code for a country name, or undefined when it cannot be mapped */
export const countryCodeOf = (name: unknown): string | undefined => {
  if (typeof name !== 'string' || !name.trim()) return undefined;
  const raw = name.trim();
  // Already an ISO code ("VN")
  if (/^[A-Za-z]{2}$/.test(raw) && Object.values(COUNTRY_CODES).includes(raw.toUpperCase())) {
    return raw.toUpperCase();
  }
  return COUNTRY_CODES[normalise(raw)] ?? COUNTRY_CODES[raw];
};

/** Flag emoji from an ISO alpha-2 code (two regional indicator symbols) */
export const flagEmojiOf = (code: string) =>
  String.fromCodePoint(...code.toUpperCase().split('').map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));

let flagSupportCache: boolean | undefined;

/**
 * True when this system draws flag emoji as coloured flags. Windows shows the two letters
 * instead, so we draw one flag on a canvas and look for coloured pixels.
 */
export const supportsFlagEmoji = (): boolean => {
  if (flagSupportCache !== undefined) return flagSupportCache;
  flagSupportCache = false;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 24;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return flagSupportCache;
    ctx.textBaseline = 'top';
    ctx.font = '20px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
    ctx.fillText(flagEmojiOf('AU'), 0, 0);
    const pixels = ctx.getImageData(0, 0, 24, 24).data;
    for (let i = 0; i < pixels.length; i += 4) {
      const [r, g, b, a] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
      if (a > 0 && (Math.abs(r - g) > 30 || Math.abs(g - b) > 30 || Math.abs(r - b) > 30)) {
        flagSupportCache = true;
        break;
      }
    }
  } catch {
    flagSupportCache = false;
  }
  return flagSupportCache;
};

const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
const flagImageCache = new Map<string, string | undefined>();

/**
 * The flag emoji drawn on a canvas, trimmed to the flag itself and stretched to a 4:3 image
 * (48x36, shown at 24x18). This gives every flag the same size and shape on every system,
 * so it can get rounded corners and a border. Returns undefined when it cannot be drawn.
 */
export const flagImageOf = (code: string): string | undefined => {
  if (flagImageCache.has(code)) return flagImageCache.get(code);
  let url: string | undefined;
  try {
    const size = 96;
    const src = document.createElement('canvas');
    src.width = src.height = size;
    const sctx = src.getContext('2d', { willReadFrequently: true });
    if (sctx) {
      sctx.textBaseline = 'middle';
      sctx.textAlign = 'center';
      sctx.font = `72px ${EMOJI_FONT}`;
      sctx.fillText(flagEmojiOf(code), size / 2, size / 2);
      const px = sctx.getImageData(0, 0, size, size).data;
      let minX = size, minY = size, maxX = -1, maxY = -1;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (px[(y * size + x) * 4 + 3] > 16) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX > minX && maxY > minY) {
        // Trim a pixel of anti-aliased edge (and Apple's rounded corners) on each side
        const inset = 2;
        const sx = minX + inset, sy = minY + inset;
        const sw = maxX - minX + 1 - inset * 2, sh = maxY - minY + 1 - inset * 2;
        const out = document.createElement('canvas');
        out.width = 48;
        out.height = 36;
        const octx = out.getContext('2d');
        if (octx) {
          octx.imageSmoothingQuality = 'high';
          octx.drawImage(src, sx, sy, sw, sh, 0, 0, 48, 36);
          url = out.toDataURL('image/png');
        }
      }
    }
  } catch {
    url = undefined;
  }
  flagImageCache.set(code, url);
  return url;
};

export type CountryFlag = { name: string; code?: string; image?: string };

/** One entry per country: a flag image when it can be drawn, otherwise the code; unmapped names keep the name */
export const countryFlagsOf = (names: unknown): CountryFlag[] => {
  if (!Array.isArray(names)) return [];
  const useImage = supportsFlagEmoji();
  return names
    .filter((n) => typeof n === 'string' && n.trim())
    .map((name: string) => {
      const code = countryCodeOf(name);
      return { name: name.trim(), code, image: code && useImage ? flagImageOf(code) : undefined };
    });
};

/** Up to 4 countries are all shown; more than 4 shows the first 3 plus a "+N" badge */
export const MAX_FLAGS = 4;
