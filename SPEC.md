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
| Offline | Service worker, from step 4; the app opens from cache and works fully offline, and a new deploy still reaches the phone |
| Data in | Manual entry only; no Nutracheck integration or scraping |
| Reminders | Out of scope for v1; use the phone's own reminders for morning and evening. In-world push notifications come later, after step 6 |

## Daily loop

Each day has three touchpoints, and souls earned before the final check-in are only carried, not banked.

1. **Kindle the hearth (morning).** Confirm today's calorie target, pre-filled from settings. Optionally flag the day as a boss day and name it, or spend one or both flasks. Pledging earns carried souls.
2. **Kitchen closed (evening checkpoint, default 20:00).** One tap seals the day and earns more carried souls. It can be tapped once per day and is taken on trust.
3. **Rest at the fire (end of day, or next morning).** Enter calories and protein from Nutracheck. The app judges the day, banks or drops the carried souls and shows a full-screen result banner.

A day can be checked in up to two days late. After that it is recorded as unlogged, which advances hollowing but is not treated as an overflow. Open days are checked in oldest first, so if yesterday is still open it comes before today.

## Game systems

Nine systems sit on top of the daily loop. The numbers are starting defaults and should live in one config file so they are easy to tune.

| System | Rule | Default |
| --- | --- | --- |
| The Bowl | The day's calorie budget, drawn as a vessel. A day is on target when final calories land inside the band. Above the band is an overflow. | Band: 90% to 105% of target |
| Souls | The currency. Earned as carried souls during the day, banked by an on-target check-in. | Pledge 50, checkpoint 50, on-target day 200, protein target hit +50 |
| Dropped souls | On an overflow, carried souls are dropped. The next on-target day reclaims them; a second miss in a row loses them. An unlogged day counts as a miss: it loses souls already dropped, and its own carried souls fade rather than drop. Banked souls are never lost. | One day to reclaim |
| Unbroken days | Count of consecutive on-target days, which multiplies the day's reward. The bonus counts the run before the day, so the first on-target day earns +0% and the second +5%. It covers the whole day's reward, carried souls included, but not reclaimed souls. An overflow or unlogged day ends the run. | +5% per day, capped at +50% |
| Flasks | Planned flex meals. A charge raises that day's upper limit, and must be spent before the meal, never afterwards. Both weekly charges can be raised on the same day, and their lifts add together. | 2 per week, refill Monday, +20% of target each (+40% with both) |
| Bosses | A hard day flagged and named in advance (a meal out, a party, Christmas). Winning pays extra and awards a trophy item with original lore text. Losing carries no extra penalty. | Reward x3 |
| Levels and stats | Banked souls buy levels. Stats grow from behaviour: Vigour (on-target days), Strength (protein hits), Endurance (longest unbroken run), Faith (pledges kept, and temptations held). They unlock titles and gear, all cosmetic. | Level cost: 100 x level |
| Hollowing | A 0 to 5 meter that rises with each unlogged day and falls with each check-in, whatever the result. The character portrait decays as it rises. Cosmetic only. | +1 unlogged, -1 per check-in |
| Temptation | An "I am tempted" button on the Hearth opens a dungeon cell, where Ealdred talks you out of overeating. The first "I held" of a day earns carried souls and counts towards Faith. See below. | 25 carried souls, once a day |

## Temptation dungeon (step 4)

A small "I am tempted" button sits on the Hearth at all times. It opens a dungeon cell. In the next cell, locked away, is Ealdred, a crazed cleric who talks you out of overeating.

- **Ealdred:** an original character drawn in CSS and SVG. He is unhinged, fervent and oddly fond of you. He rants; he never insults, shames or mentions your body.
- **Lines:** one line at a time, picked at random from a pool of at least 40 original lines. Some use what is at stake today: carried souls, unbroken days and calories left in the Bowl.
- **Calories left:** the app does not know what has been eaten during the day, so the cell offers an optional "eaten so far" field. The number is used for that visit only and is never stored.
- **Vigil:** an optional two-minute vigil timer, with a new line every 20 seconds.
- **Ways out:** "I held", "Raise a flask" (if one is left and the kitchen is still open), or "I ate". None is punished.
- **Reward:** the first "I held" each day carries 25 souls on that day, and counts towards Faith. Later visits that day earn nothing, and nor does a hold once the day is at rest. Like any carried souls, they are banked or dropped when the day is judged.
- **Guardrail:** he only argues against going over the Bowl. He never urges skipping meals or eating under the band, and if calories remain he says how many.

## Screens and style

Seven screens cover v1, and the home screen always shows one large button for the next action due.

| Screen | Contents |
| --- | --- |
| Hearth (home) | The Bowl, souls carried and banked, unbroken days, flasks left, next-action button, and the small "I am tempted" button |
| Pledge | Today's target, boss toggle and name, flask toggle |
| Check-in | Two number fields (calories, protein), then the result banner |
| Bowl Bearer | Level, stats, portrait with hollowing state, gear and titles |
| Cell | Ealdred behind the bars, his line, the vigil timer, the optional eaten-so-far field and the three ways out |
| Chronicle | Calendar of past days, bosses beaten, trophy items and their lore |
| Settings | Calorie and protein targets, band, checkpoint time, export and import; from step 6, sound toggles; later, a notifications toggle |

- **Look:** near-black background, ash and ember tones, one dull-gold accent, sparse layout, slow fades. No confetti.
- **Type:** an open-licence serif such as EB Garamond or Cormorant Garamond.
- **Banners:** large, letter-spaced serif text across the screen, for example "BOWL HELD" on target and "OVERFLOWED" on a miss.
- **Voice:** terse, melancholy, second person. Never chirpy and never shaming.
- **Art:** CSS and SVG only in v1.
- **Loading:** from step 4, index.html paints the dark background and bowl mark before React mounts, with iPhone launch images to match, and the manifest and theme colours set to the same near-black.
- **Sound (step 6):** all audio is synthesised in code with the Web Audio API; no audio files. Short stings for the pledge, closing the kitchen and each result banner, plus an optional quiet ambient drone. Sound starts only after the first tap. Separate Settings toggles for stings and drone, both off by default.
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
| Day | date, calorieTarget, proteinTarget, pledged, bossName, flasksUsed (0 to 2), checkpointDone, calories, protein, outcome (onTarget, overflow, under, unlogged), soulsEarned, temptationHeld |
| Character | bankedSouls, carriedSouls, droppedSouls, level, stats, hollowing, unbrokenDays, flasksLeft, inventory |

Build in this order, with a working app at the end of each step:

1. Scaffold the PWA with settings, storage, and export and import.
2. Daily loop: pledge, checkpoint, check-in, day judging and result banners, with unit tests for the rules.
3. Souls: carried, banked and dropped, plus unbroken days and flasks.
4. Character: levels, stats and the hollowing portrait. Stacking flasks. Fast loading and the service worker (brought forward from step 6). The temptation dungeon.
5. Bosses, trophy items, lore text and the Chronicle.
6. Visual polish, install prompt and sound.
7. Later: in-world push notifications for the morning pledge and kitchen closing, using a small free push service and a Settings toggle. Build last.

Steps 1 to 3 are the v1 worth a week of real use before building the rest.

Days stored before step 4 hold flaskUsed (true or false); they are read as flasksUsed 1 or 0, with temptationHeld false. Backups are schema 2 from step 4; schema 1 files still import.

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
- **Flasks:** both weekly charges may be raised on one day; their lifts add (+40% of target).
- **Levels:** reached by banked souls, which are never spent, so a level can never be lost. Level L to L+1 costs 100 x L.
- **Stats and hollowing:** worked out from the stored days, not counted up, so existing data counts at once. Strength counts protein met on any day brought to the fire. Endurance follows the unbroken run, which under days pause. A pledge is kept when its day is held on target.
- **Temptation:** the eaten-so-far number is never stored. A hold after the day is at rest earns nothing.
- **Service worker:** every page load is answered from cache. A new deploy is fetched in the background and the page moves onto it within a few seconds of opening, or the next time the app is brought back.
