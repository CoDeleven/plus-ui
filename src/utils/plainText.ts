// Accent-insensitive text matching for destination searches: "Hà Nội", "ha noi" and "Hanoi" all
// match "Hanoi". Letters with no accent-free decomposition (Đ, Ł, ı, ß, Ø...) are mapped by hand.
const SPECIAL: Record<string, string> = {
  Đ: 'D', đ: 'd', Ł: 'L', ł: 'l', ı: 'i', İ: 'I', Ø: 'O', ø: 'o', Æ: 'AE', æ: 'ae', Œ: 'OE', œ: 'oe',
  ß: 'ss', Þ: 'Th', þ: 'th', Ð: 'D', ð: 'd', Ħ: 'H', ħ: 'h', '’': "'", '‘': "'", '–': '-', '—': '-'
};

/** Lower case, accents removed, special letters mapped. */
export function plainText(value?: string | null): string {
  return String(value ?? '')
    .replace(/[^\u0000-\u007f]/g, (ch) => SPECIAL[ch] ?? ch)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/** True when the search text appears in any of the values, ignoring case, accents and spaces. */
export function matchesText(query: string | null | undefined, ...values: Array<string | null | undefined>): boolean {
  const q = plainText(query);
  if (!q) return true;
  const qCompact = q.replace(/\s+/g, '');
  return values.some((value) => {
    const v = plainText(value);
    return v.includes(q) || v.replace(/\s+/g, '').includes(qCompact);
  });
}
