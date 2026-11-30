# Dark Bowls: build spec for Claude Code

30 Nov 2026 · @Dan

## Overview

Dark Bowls is a personal, phone-first web app that turns sticking to a daily calorie plan into a dark-fantasy action-RPG loop. It should take about 30 seconds a day: a morning pledge, one evening checkpoint and an end-of-day check-in.

- **Goal:** put stakes on the in-the-moment decision (seconds, snacks, the evening kitchen), not just score the day afterwards.
- **Not a food logger:** Nutracheck stays the record of what was eaten. Dark Bowls only receives the day's totals, typed in by hand.
- **Scope:** single user, no accounts, no social features, no payments, no adverts.

## Platform and tech

Build an installable web app (PWA) with no backend, so everything runs and stays on the phone.

| Area | Decision |
| --- | --- |
| Form | PWA for iPhone, installed from Safari with Add to Home Screen; usable on desktop |
| Stack | React, TypeScript and Vite; hand-written CSS, no UI framework |
| Storage | IndexedDB on the device, with JSON export and import for backup |
| Backend | None; all game logic runs in the browser |
| Hosting | GitHub Pages from a public repository, deployed by a GitHub Actions workflow on every push to main. The repository is named dark-bowls, so set the Vite base path to /dark-bowls/ |
| Offline | Service worker; the app must work fully offline |
| Data in | Manual entry only; no Nutracheck integration or scraping |
| Reminders | Out of scope for v1; use the phone's own reminders for morning and evening |

## Daily loop

Each day has three touchpoints, and souls earned before the final check-in are only carried, not banked.

1. **Kindle the hearth (morning).** Confirm today's calorie target, pre-filled from settings. Optionally flag the day as a boss day and name it, or spend a flask. Pledging earns carried souls.
2. **Kitchen closed (evening checkpoint, default 20:00).** One tap seals the day and earns more carried souls. It can be tapped once per day and is taken on trust.
3. **Rest at the fire (end of day, or next morning).** Enter calories and protein from Nutracheck. The app judges the day, banks or drops the carried souls and shows a full-screen result banner.

A day can be checked in up to two days late. After that it is recorded as unlogged, which advances hollowing but is not treated as an overflow. Open days are checked in oldest first, so if yesterday is still open it comes before today.

## Game systems

Eight systems sit on top of the daily loop. The numbers are starting defaults and should live in one config file so they are easy to tune.

| System | Rule | Default |
| --- | --- | --- |
| The Bowl | The day's calorie budget, drawn as a vessel. A day is on target when final calories land inside the band. Above the band is an overflow. | Band: 90% to 105% of target |
| Souls | The currency. Earned as carried souls during the day, banked by an on-target check-in. | Pledge 50, checkpoint 50, on-target day 200, protein target hit +50 |
| Dropped souls | On an overflow, carried souls are dropped. The next on-target day reclaims them; a second miss in a row loses them. An unlogged day counts as a miss: it loses souls already dropped, and its own carried souls fade rather than drop. Banked souls are never lost. | One day to reclaim |
| Unbroken days | Count of consecutive on-target days, which multiplies the day's reward. The bonus counts the run before the day, so the first on-target day earns +0% and the second +5%. It covers the whole day's reward, carried souls included, but not reclaimed souls. An overflow or unlogged day ends the run. | +5% per day, capped at +50% |
| Flasks | Planned flex meals. A charge raises that day's upper limit, and must be spent before the meal, never afterwards. | 2 per week, refill Monday, +20% of target |
| Bosses | A hard day flagged and named in advance (a meal out, a party, Christmas). Winning pays extra and awards a trophy item with original lore text. Losing carries no extra penalty. | Reward x3 |
| Levels and stats | Banked souls buy levels. Stats grow from behaviour: Vigour (on-target days), Strength (protein hits), Endurance (longest unbroken run), Faith (pledges kept). They unlock titles and gear, all cosmetic. | Level cost: 100 x level |
| Hollowing | A 0 to 5 meter that rises with each unlogged day and falls with each check-in, whatever the result. The character portrait decays as it rises. Cosmetic only. | +1 unlogged, -1 per check-in |

## Screens and style

Six screens cover v1, and the home screen always shows one large button for the next action due.

| Screen | Contents |
| --- | --- |
| Hearth (home) | The Bowl, souls carried and banked, unbroken days, flasks left, next-action button |
| Pledge | Today's target, boss toggle and name, flask toggle |
| Check-in | Two number fields (calories, protein), then the result banner |
| Bowl Bearer | Level, stats, portrait with hollowing state, gear and titles |
| Chronicle | Calendar of past days, bosses beaten, trophy items and their lore |
| Settings | Calorie and protein targets, band, checkpoint time, export and import |

- **Look:** near-black background, ash and ember tones, one dull-gold accent, sparse layout, slow fades. No confetti.
- **Type:** an open-licence serif such as EB Garamond or Cormorant Garamond.
- **Banners:** large, letter-spaced serif text across the screen, for example "BOWL HELD" on target and "OVERFLOWED" on a miss.
- **Voice:** terse, melancholy, second person. Never chirpy and never shaming.
- **Art:** CSS and SVG only in v1.
- **Originality:** the style is an homage. All art, icons, names, lore and sound must be original or open-licence, with nothing copied from FromSoftware's games.

## Guardrails

The difficulty lives in the flavour, not the rules, and these constraints are not to be tuned away.

- **Band, not minimum:** rewards are for landing inside the band. Eating less than the band earns nothing extra.
- **Under the band:** a day below the floor is logged as neutral. It pays no on-target reward and drops no souls. Its carried souls (pledge and checkpoint) are banked, and it neither extends nor breaks the unbroken run, nor reclaims or loses dropped souls.
- **Always recoverable:** banked souls and levels are never removed, and dropped souls can be reclaimed.
- **No shaming:** miss messages stay in-world and sombre. No insults and no guilt prompts.
- **No body metrics:** no weight entry, no measurements, no progress photos.
- **User-set targets:** the app never suggests or adjusts a calorie target. Targets can be changed in settings at any time, and each day keeps the target it was judged against.
- **Trust:** entries and taps are taken as honest, with no verification.

## Data model and build order

Three stored records are enough, and the game rules should be a pure, unit-tested module kept separate from the UI.

| Record | Fields |
| --- | --- |
| Settings | calorieTarget, proteinTarget, bandLow, bandHigh, checkpointTime, weekStart |
| Day | date, calorieTarget, proteinTarget, pledged, bossName, flaskUsed, checkpointDone, calories, protein, outcome (onTarget, overflow, under, unlogged), soulsEarned |
| Character | bankedSouls, carriedSouls, droppedSouls, level, stats, hollowing, unbrokenDays, flasksLeft, inventory |

Build in this order, with a working app at the end of each step:

1. Scaffold the PWA with settings, storage, and export and import.
2. Daily loop: pledge, checkpoint, check-in, day judging and result banners, with unit tests for the rules.
3. Souls: carried, banked and dropped, plus unbroken days and flasks.
4. Character: levels, stats and the hollowing portrait.
5. Bosses, trophy items, lore text and the Chronicle.
6. Visual polish, offline support and install prompt.

Steps 1 to 3 are the v1 worth a week of real use before building the rest.

## Open questions

- None outstanding.

## Decided

- **Phone:** iPhone.
- **Daily entry:** calories and protein only.
- **Host:** GitHub Pages, with the code in a public repository.
- **Under days:** fully neutral; carried souls kept, run and dropped souls untouched.
- **Unlogged days:** a miss for dropped souls; the run ends.
- **Unbroken bonus:** counts the run before the day; applies to the day's reward, not reclaimed souls.
- **Check-in order:** oldest open day first.
