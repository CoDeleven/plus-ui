/**
 * Which screen a device opens after login: the phone workbench (/m) or the full admin (/index).
 *
 * - A phone (narrow screen or mobile user agent) opens the workbench unless the user picked
 *   "Desktop version" on this device.
 * - The choice is kept per device in localStorage; tablets and computers open the full admin.
 */

export const WORKBENCH_PATH = '/m';
export const WORKBENCH_MODE_KEY = 'bht-workbench-mode';
/** Screens this wide or narrower count as phones. */
export const PHONE_MAX_WIDTH = 767;

export type WorkbenchMode = 'mobile' | 'desktop';

const PHONE_UA =
  /iPhone|iPod|Android.+Mobile|Windows Phone|IEMobile|Opera Mini|BlackBerry|webOS|Mobile Safari(?!.*iPad)/i;

/** True for a phone: a phone user agent, or a narrow screen. */
export const isPhoneDevice = (userAgent: string, screenWidth: number): boolean =>
  PHONE_UA.test(userAgent || '') || (screenWidth > 0 && screenWidth <= PHONE_MAX_WIDTH);

/** The saved choice, or undefined when none (storage can be missing or blocked). */
export const readWorkbenchMode = (storage?: Pick<Storage, 'getItem'>): WorkbenchMode | undefined => {
  try {
    const value = storage?.getItem(WORKBENCH_MODE_KEY);
    return value === 'mobile' || value === 'desktop' ? value : undefined;
  } catch {
    return undefined;
  }
};

export const writeWorkbenchMode = (
  mode: WorkbenchMode | undefined,
  storage?: Pick<Storage, 'setItem' | 'removeItem'>
): void => {
  try {
    if (mode) storage?.setItem(WORKBENCH_MODE_KEY, mode);
    else storage?.removeItem(WORKBENCH_MODE_KEY);
  } catch {
    // private mode / blocked storage: the choice just is not remembered
  }
};

/** Open the workbench instead of the desktop home page? */
export const prefersWorkbench = (mode: WorkbenchMode | undefined, isPhone: boolean): boolean =>
  mode === 'mobile' || (mode === undefined && isPhone);

/**
 * Should this navigation to the desktop home page go to the workbench instead?
 * Only the landing after login or app start (`fromPath` is '/login' or empty) is redirected,
 * so a phone user who opened the full admin can move around it freely.
 */
export const redirectHomeToWorkbench = (
  toPath: string,
  fromPath: string | undefined,
  mode: WorkbenchMode | undefined,
  isPhone: boolean
): boolean => {
  if (toPath !== '/index' && toPath !== '/') return false;
  const landing = !fromPath || fromPath === '/' || fromPath === '/login';
  return landing && prefersWorkbench(mode, isPhone);
};

/** The current browser is a phone (safe outside a browser). */
export const currentDeviceIsPhone = (): boolean => {
  if (typeof window === 'undefined') return false;
  const width = Math.min(
    window.screen?.width || window.innerWidth || 0,
    window.innerWidth || window.screen?.width || 0
  );
  return isPhoneDevice(window.navigator?.userAgent ?? '', width);
};

export const browserStorage = (): Storage | undefined => {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
};
