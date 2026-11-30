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
- `src/game/words.ts`: result banner text
- `src/data/`: stored records, IndexedDB storage, backup export and import
- `src/screens/`: one file per screen
