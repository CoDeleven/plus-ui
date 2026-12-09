/**
 * Countries whose visa text and FAQs on the public website come from the website code
 * (holidays repo: app/data/countryFaqs/countries/<slug>.ts, and app/data/chinaVisa.ts for China),
 * not from the admin's Page Content. For these countries the admin's Visa, Visa title, Visa note
 * and Practical info are NOT shown on the website. For other countries they are a fallback.
 *
 * Copied from the website on 2026-12-09. When the website adds a country file, add its slug here
 * (the admin cannot read the website code, so this list is kept by hand).
 */
const WEBSITE_FAQ_COUNTRY_SLUGS = new Set([
  'argentina', 'australia', 'austria', 'belgium', 'bolivia', 'botswana', 'brazil', 'bulgaria', 'canada', 'chile',
  'china', 'costa-rica', 'croatia', 'czech-republic', 'egypt', 'france', 'germany', 'greece', 'hungary', 'indonesia',
  'italy', 'japan', 'kenya', 'mexico', 'morocco', 'namibia', 'netherlands', 'new-zealand', 'peru', 'poland',
  'romania', 'slovenia', 'south-africa', 'sri-lanka', 'tanzania', 'thailand', 'turkey', 'united-states', 'uruguay',
  'vietnam', 'zimbabwe'
]);

/** Same idea as the website's country slug: "Costa Rica" -> "costa-rica" */
export const countrySlugOf = (nameEn?: string) =>
  String(nameEn ?? '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** True when the website uses its own visa / FAQ text for this country */
export const websiteOwnsVisaAndFaq = (nameEn?: string) => WEBSITE_FAQ_COUNTRY_SLUGS.has(countrySlugOf(nameEn));
