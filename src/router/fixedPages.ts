/**
 * Admin pages with a fixed address built into the frontend, so links to them never depend on
 * the backend menu (sys_menu). The mobile workbench works the same way (/m/...).
 */

/** Old customer messages (contact us) address: forwards to Bookings > Enquiries (Messages was merged into it) */
export const CUSTOMER_MESSAGES_PATH = '/customer-messages';
/** Its route name: the page component's own name, so its tab is cached like any page */
export const CUSTOMER_MESSAGES_ROUTE = 'CustomerContactUs';
