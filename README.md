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

## Layout

- `src/game/config.ts`: every tunable game number
- `src/game/rules.ts`: the daily loop as pure, unit-tested functions (pledge, checkpoint, check-in, judging, lapsed days, next action)
- `src/game/souls.ts`: carried, banked and dropped souls, unbroken days and flasks (pure, unit-tested)
- `src/game/growth.ts`: levels, stats, hollowing, titles and gear, worked out from the days (pure, unit-tested)
- `src/game/ealdred.ts`: everything Ealdred says in the temptation cell (unit-tested for tone)
- `src/game/words.ts`: result banner text
- `src/data/`: stored records, IndexedDB storage, backup export and import
- `src/data/migrate.ts`: reads days kept by older versions in the current shape
- `src/screens/`: one file per screen
- `sw/`: the service worker and the build plugin that writes it into `dist/` with a per-build version
- `scripts/splash-images.mjs`: redraws the iPhone launch images in `public/splash/` from the splash in `index.html`
