// The optional image slots. vite.config.ts looks for public/art/bearer.webp
// and public/art/ealdred.webp at build time and sets __ART__ to say which
// exist, so a missing image costs no request and never flashes.

declare const __ART__: { bearer: boolean; ealdred: boolean };

export type ArtName = keyof typeof __ART__;

/** The image for a slot, or null when the drawing should be shown. */
export function artUrl(name: ArtName): string | null {
  return __ART__[name] ? `${import.meta.env.BASE_URL}art/${name}.webp` : null;
}
