/**
 * Admin pages with a fixed address built into the frontend, so links to them never depend on
 * the backend menu (sys_menu). The mobile workbench works the same way (/m/...).
 */

/** Customer messages (contact us) page, opened from the home page */
export const CUSTOMER_MESSAGES_PATH = '/customer-messages';
/** Its route name: the page component's own name, so its tab is cached like any page */
export const CUSTOMER_MESSAGES_ROUTE = 'CustomerContactUs';
