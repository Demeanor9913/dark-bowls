// The note offering to put the app on the Home Screen. Shown only when the app
// is open in a browser tab on an iPhone or iPad, never from the Home Screen,
// and never again once dismissed in that browser.

export const INSTALL_DISMISSED_KEY = 'dark-bowls.install-dismissed';

export interface InstallContext {
  /** Safari's navigator.standalone: true from the Home Screen, false in a tab, undefined off Apple phones. */
  standalone: boolean | undefined;
  /** Whether the page runs in the standalone display mode. */
  displayStandalone: boolean;
  /** An iPhone, iPod or iPad (iPads may say they are a Mac with touch). */
  appleTouch: boolean;
  dismissed: boolean;
}

export function shouldOfferInstall(c: InstallContext): boolean {
  if (c.dismissed) return false;
  if (c.standalone === true || c.displayStandalone) return false;
  return c.appleTouch;
}

export function readInstallContext(): InstallContext {
  const nav = navigator as Navigator & { standalone?: boolean };
  let dismissed = false;
  try {
    dismissed = window.localStorage.getItem(INSTALL_DISMISSED_KEY) === '1';
  } catch {
    // Private browsing: offer it each time.
  }
  return {
    standalone: nav.standalone,
    displayStandalone: window.matchMedia?.('(display-mode: standalone)').matches ?? false,
    appleTouch:
      /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1),
    dismissed,
  };
}

export function dismissInstall(): void {
  try {
    window.localStorage.setItem(INSTALL_DISMISSED_KEY, '1');
  } catch {
    // Nothing to keep it in; it returns next time.
  }
}
