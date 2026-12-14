# Dark Bowls

A personal, phone-first PWA that turns keeping a daily calorie plan into a dark-fantasy loop. See [SPEC.md](SPEC.md) for the full spec and build order.

## Develop

```bash
npm install
npm run dev
```

`npm test` runs the unit tests; `npm run build` type-checks and builds to `dist/`.

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes to GitHub Pages at `/dark-bowls/`. In the repository's Settings → Pages, the source must be set to **GitHub Actions**.

## Optional portraits

Ealdred and the Bowl Bearer are painted in SVG. To use your own pictures instead, add either or both of these files and push:

- `public/art/bearer.webp`: portrait, 4:5 (for example 800 x 1000), face in the upper middle
- `public/art/ealdred.webp`: landscape, 16:13 (for example 1280 x 1040)

The build looks for them and shows each in place of its painting. Hollowing is laid over the bearer image with filters and overlays, so one picture is enough. Use only original or open-licence images.

## Layout

- `src/game/config.ts`: every tunable game number
- `src/game/rules.ts`: the daily loop as pure, unit-tested functions (pledge, checkpoint, check-in, judging, lapsed days, next action)
- `src/game/souls.ts`: carried, banked and dropped souls, unbroken days and flasks (pure, unit-tested)
- `src/game/growth.ts`: levels, stats, hollowing, titles and gear, worked out from the days (pure, unit-tested)
- `src/game/ealdred.ts`: everything Ealdred says in the temptation cell (unit-tested for tone)
- `src/game/trophies.ts`: the pool of trophy items and their lore
- `src/game/chronicle.ts`: the Chronicle's calendar
- `src/game/words.ts`: result banner text
- `src/data/`: stored records, IndexedDB storage, backup export and import
- `src/data/migrate.ts`: reads days kept by older versions in the current shape
- `src/sound/`: every sound, synthesised with the Web Audio API (`synth.ts`), the player that fades it in and out (`engine.ts`), which stings a banner plays (`plan.ts`) and the device's sound toggles (`prefs.ts`)
- `src/ui/`: the Home Screen note's rule and Reduce Motion
- `src/screens/`: one file per screen
- `sw/`: the service worker and the build plugin that writes it into `dist/` with a per-build version
- `scripts/splash-images.mjs`: redraws the iPhone launch images in `public/splash/` from the splash in `index.html`
