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
- `src/data/`: stored records, IndexedDB storage, backup export and import
- `src/screens/`: one file per screen
