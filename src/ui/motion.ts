/** Whether the phone asks for less motion (Settings, Accessibility, Motion, Reduce Motion). */
export function reducedMotion(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
}

/** How long screens take to fade out before the next fades in. Matches --fade-out in styles.css. */
export const FADE_OUT_MS = 320;
/** How long a banner takes to fade away once touched. Matches .banner.leaving in styles.css. */
export const BANNER_OUT_MS = 900;
