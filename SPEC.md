# Dark Bowls: build spec for Claude Code

30 Nov 2026 · @Dan

## Overview

Dark Bowls is a personal, phone-first web app that turns sticking to a daily calorie plan into a dark-fantasy action-RPG loop. It should take about 30 seconds a day: a morning pledge, one evening checkpoint and an end-of-day check-in.

- **Goal:** put stakes on the in-the-moment decision (seconds, snacks, the evening kitchen), not just score the day afterwards.
- **Not a food logger:** Nutracheck stays the record of what was eaten. Dark Bowls only receives the day's totals, typed in by hand.
- **Scope:** single user, no accounts, no social features, no payments, no adverts.

## Platform and tech

Build an installable web app (PWA) with no backend for the game, so everything runs and stays on the phone. The one exception, from step 7, is a small Cloudflare Worker that rings push notifications; it learns only whether the day's tasks are done.

| Area | Decision |
| --- | --- |
| Form | PWA for iPhone, installed from Safari with Add to Home Screen; usable on desktop |
| Stack | React, TypeScript and Vite; hand-written CSS, no UI framework |
| Storage | IndexedDB on the device, with JSON export and import for backup |
| Backend | None for the game; all game logic runs in the browser. From step 7, a Cloudflare Worker (`worker/`) sends push notifications and nothing else |
| Hosting | GitHub Pages from a public repository, deployed by a GitHub Actions workflow on every push to main. The repository is named dark-bowls, so set the Vite base path to /dark-bowls/ |
| Offline | Service worker, from step 4; the app opens from cache and works fully offline, and a new deploy still reaches the phone |
| Data in | Manual entry only; no Nutracheck integration or scraping |
| Reminders | Out of scope for v1. From step 7, in-world push notifications (bells) from the Worker, on the Workers free plan |

## Daily loop

Each day has three touchpoints, and souls earned before the final check-in are only carried, not banked.

1. **Kindle the hearth (morning).** Confirm today's calorie target, pre-filled from settings. Optionally mark the day as a boss day and name the boss, or spend one or both flasks. Pledging earns carried souls. The boss can be set, renamed or removed until the kitchen closes, never afterwards.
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
| Bosses | A hard day marked and named in advance (a meal out, a party, Christmas), on the Pledge screen, until the kitchen closes. Beating the boss means ending that day on target: it pays three times the day's reward and awards one trophy item with original lore text. Losing carries no extra penalty. See below. | Reward x3, one trophy |
| Levels and stats | Banked souls buy levels. Stats grow from behaviour: Vigour (on-target days), Strength (protein hits), Endurance (longest unbroken run), Faith (pledges kept, and temptations held). They unlock titles and gear, all cosmetic. | Level cost: 500 x level |
| Hollowing | A 0 to 5 meter that rises with each unlogged day and falls with each check-in, whatever the result. The character portrait decays as it rises. Cosmetic only. | +1 unlogged, -1 per check-in |
| Temptation | An "I am tempted" button on the Hearth opens a dungeon cell, where Ealdred talks you out of overeating. The first "I held" of a day earns carried souls and counts towards Faith. See below. | 25 carried souls, once a day |

## Bosses, trophies and the Chronicle (step 5)

- **Marking a boss day:** a toggle on the Pledge screen marks today as a boss day, and the boss must be given a name (1 to 40 characters). After the pledge, the Hearth links back to the same screen to name, rename or remove the boss. All of this stops when the kitchen closes (the checkpoint time): from then on the boss cannot be set, changed or removed, and a day already at rest can never be marked.
- **Beating a boss:** a boss day that ends on target. A raised flask counts as usual. The whole day's reward (carried souls, the on-target reward and protein, after the unbroken bonus) is paid three times. Reclaimed souls are not multiplied.
- **Losing:** an overflow, an under day or an unlogged day on a boss day is settled exactly as on any other day. Nothing extra is lost and no trophy is awarded.
- **Trophies:** a pool of 36 original items, each with a name and two or three sentences of lore, in `src/game/trophies.ts`. Beating a boss awards one the player does not yet own, picked at random, and records the boss's name and the date with it. Once all are owned, a beaten boss still pays three times but awards nothing.
- **Chronicle:** a month calendar of past days, each marked by its outcome (held, overflowed, unfilled, unrecorded, or still open), with boss days marked. Tapping a day shows its details: outcome, calories and protein against their targets, souls banked, flasks, the boss and any trophy. Below it, a shelf of trophies won, newest first, each with its lore, the boss it came from and the date.
- **Bearer:** shows the count of bosses beaten, and lists trophies under gear.

## Temptation dungeon (step 4)

A small "I am tempted" button sits on the Hearth at all times. It opens a dungeon cell. In the next cell, locked away, is Ealdred, a crazed cleric who talks you out of overeating.

- **Ealdred:** an original character, painted in SVG (or shown from the optional image, see Art). He is unhinged, fervent and oddly fond of you. He rants; he never insults, shames or mentions your body.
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
| Settings | Calorie and protein targets, band, checkpoint time, export and import; from step 6, sound toggles; from step 7, bells: an "Allow notifications" button, a toggle per bell and "Send a test" |

- **Look:** near-black background, ash and ember tones, one dull-gold accent, sparse layout, slow fades. No confetti.
- **Type:** an open-licence serif such as EB Garamond or Cormorant Garamond.
- **Banners:** large, letter-spaced serif text across the screen, for example "BOWL HELD" on target and "OVERFLOWED" on a miss.
- **Voice:** terse, melancholy, second person. Never chirpy and never shaming.
- **Art:** Ealdred and the Bearer are painted in SVG in a realistic, painterly style: natural proportions, soft shading from a single firelight, and brush and grain texture. Not a cartoon look. Everything else is CSS and SVG.
- **Image slots:** each character has an optional image. If `public/art/bearer.webp` or `public/art/ealdred.webp` exists when the app is built, it is shown instead of the painting (bearer 4:5 portrait, for example 800 x 1000; Ealdred 16:13 landscape, for example 1280 x 1040). The images must be original or open-licence.
- **Hollowing on the portrait:** there is one Bearer portrait, painted or image. Hollowing is shown on it with filters (colour and light drain away) and overlays (a closing dark, ash, and cracks). The painted portrait also sinks its eye sockets and, at 5, shows ember eyes. Gear is drawn on the painted portrait only.
- **Loading:** from step 4, index.html paints the dark background and bowl mark before React mounts, with iPhone launch images to match, and the manifest and theme colours set to the same near-black.
- **Sound (step 6):** all audio is synthesised in code with the Web Audio API; no audio files. Short stings for the pledge, closing the kitchen, each result banner, a boss beaten, a level gained and "I held" in the cell, plus an optional quiet ambient drone, with a different, closer tone inside Ealdred's cell. Sound starts only after the first tap. Separate Settings toggles for stings and drone, both off by default. See below.
- **Originality:** the style is an homage. All art, icons, names, lore and sound must be original or open-licence, with nothing copied from FromSoftware's games.

## Polish, sound and the install prompt (step 6)

- **Sound engine:** `src/sound/`. Nothing is created until the first tap, and then only if a toggle is on: the audio context is made inside that tap, as the iPhone requires. Each sting is a recipe of oscillators and filtered noise on its own envelope, so every voice fades in and out and nothing is cut. A soft limiter sits before the speaker.
- **Stings:** the pledge (a flame catching, an open fifth), closing the kitchen (a latch and a low bell), bowl held (rising bells over a major chord), overflowed (a sinking low tone, never harsh), unfilled (one hollow toll), a boss felled (a gong and brass; it takes the place of the held sting), a level gained (three rising bells, played a little after the banner's own sting) and "I held" (chains settle, a low bell). The pledge sting plays on the pledge itself, not on naming or changing the boss later. "I held" plays on every hold, paid or not.
- **Drone:** a low, wide hum with a breathing fire by the hearth; in the cell a closer, drier, slowly beating tone with water dripping on stone. Switching between them crossfades over 2.5 seconds. It fades in over 3 seconds, fades out over 1.5 seconds when turned off, and fades away and stops when the app goes to the background; it returns when the app comes back (or at the next tap, if the phone will not allow it sooner).
- **The phone's own sound:** the audio session is set to ambient where Safari allows it, so the app plays alongside the phone's music and the silent switch hushes it.
- **Sound toggles:** a setting for this device, kept in the browser's local storage (`dark-bowls.sound`), not in the Settings record or in backups. Turning sound on or off never touches stored days, and backups stay schema 3.
- **Design tokens:** one scale for type, letter-spacing, space and colour, at the top of `src/styles.css`. Screens use the tokens, not their own numbers.
- **Fades:** a screen fades out (0.32 s) before the next fades in (0.8 s). A result banner fades in over about 2.4 s, line by line, and fades away over 0.9 s when touched. With the phone's Reduce Motion on, screens and banners change at once and nothing moves: the embers, the firelight and Ealdred are still.
- **Fit:** each screen's main button sits in a dock that never scrolls below the tab bar or the home bar, so it is always in view on any iPhone, the notch and home bar areas included. Content scrolls under it and fades into the dark. Short screens (an iPhone SE, or Safari with its bars) draw a smaller bowl, and Ealdred never takes more than 44% of the screen's height.
- **Tap targets:** everything a thumb must hit is at least 44 points, quiet links and calendar days included.
- **Empty states:** a Chronicle with no days yet says how the first page is written; an empty trophy shelf says how a trophy is won.
- **Install prompt:** opened in a Safari tab on an iPhone or iPad (never from the Home Screen, never on a desktop), the Hearth shows a note on adding the app to the Home Screen, and that the Home Screen app keeps its own records apart from Safari's, so days are carried across with Export and Import. Dismissing it is remembered in that browser (`dark-bowls.install-dismissed`).

## Bells: push notifications (step 7)

Three in-world notifications, sent as standard Web Push with VAPID to the app on the iPhone's Home Screen (iOS 16.4 or later). They are called bells in the app.

| Bell | Time (Europe/London) | Silent if | Says | A tap opens |
| --- | --- | --- | --- | --- |
| Dawn | 06:30 | The day is pledged, or at rest | "The hearth is cold." Dawn is grey at the window. Kindle the fire and name the day's measure. | Pledge |
| The kitchen | The checkpoint time from Settings (default 20:00) | The kitchen is closed, or the day is at rest | "The kitchen closes." Night gathers at the door. Bar it now, and what you carry is sealed. | Hearth, where closing the kitchen is the main button |
| Late | 21:30 | The day is at rest (checked in) | "The fire still waits." Sit with it when you are ready. The day may be told tonight, or at first light. | Check-in for today |
| Test | At once | Never | "A bell in the dark." So the hearth will call you. Nothing more is asked tonight. | Settings |

- **The Worker:** `worker/`, deployed to Cloudflare by `.github/workflows/worker.yml` on every push to main that touches it, with the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. It is named `dark-bowls-push` and served at `dark-bowls-push.<account subdomain>.workers.dev`.
- **Storage:** one SQLite-backed Durable Object, which is on the Workers free plan and is created by the deploy from `wrangler.toml`, with no namespace or database to make by hand. It holds the VAPID key pair and up to six devices; a seventh lets the longest silent go.
- **VAPID keys:** made by the Worker itself on first use and kept in the Durable Object, so no private key is ever handled by a person or stored in GitHub. The app fetches the public key. If the keys are ever lost, the Worker makes new ones and Settings asks to allow notifications again.
- **Timing:** a cron trigger runs every minute. The Worker reads the London clock with `Intl` each time, so the bells keep their hour across the clock changes. A bell rings once a day per device, and may still ring up to 45 minutes late if a run is missed, never later.
- **What the app sends:** for each device, its push subscription, the three toggles, the kitchen time, and three done flags for the day (pledged, kitchen closed, at rest). Never calories, protein, souls, flasks or a boss's name. Flags are sent when the records are read and they have changed, and again when the phone comes back online or the app to the front.
- **Settings:** "Allow notifications" asks the iPhone's permission on the tap itself. Once allowed, a toggle for each bell (all on to start), "Send a test", and "Silence them", which unsubscribes this device.
- **Bell-tower status:** under the bells, a panel asks the Worker what it holds for this phone: whether the phone is subscribed and known to the Worker, the next time each bell will ring and how it stands today (later, rang, silent because done, missed, off), the kitchen time and toggles it holds, the day flags it holds, and its last 10 send attempts with time, result, the Topic header sent, the push service's status and its reason. If the Worker has let the device go while the phone is still subscribed, the panel hangs it again. "Ring in 2 minutes" asks the Worker for a real kitchen bell, and "Ring late nudge in 2 minutes" for a real late bell, each sent by its own minute run two minutes later whatever the day's flags, so the scheduled path can be tested with the app closed.
- **Sending:** one VAPID token per push service is reused for an hour (Apple asks for no more than one an hour), valid for two. A push request is given up after 10 seconds. A bell that fails is tried again five minutes later, not every minute, while it is still within its 45 minutes. A bell the push service refuses with a 400 (a malformed request, such as Apple's BadWebPushTopic) is logged once and not tried again that day; the panel shows it as stopped, and it rings as usual the next day. One device's failure never stops another's bells. Each kind has a fixed Topic header (`dawn`, `shut` for the kitchen, `late`, `test`), exactly 4 or 8 characters of A-Z, a-z, 0-9, hyphen and underscore. Apple decodes the topic as base64url and refused the 5-character `nudge` with BadWebPushTopic, so a test holds every topic to whole groups of 4, and the Worker refuses to send a topic Apple could not decode. The first message the app sends at each launch is always sent, so a device the Worker has let go is hung again when the app next opens. In a Safari tab on an iPhone, the section says bells ring only for the Home Screen app. If permission was refused, it says where to allow it.
- **Device setting:** the toggles and the device's id are kept in the browser's local storage (`dark-bowls.bells`), not in the Settings record or in backups. Backups stay schema 3.
- **Worker unreachable:** the app never waits on it. Every call has a short timeout; the game, its records and the Settings screen work as before, a changed toggle is kept on the phone and carried to the Worker when it answers, and "Send a test" says the bell-tower cannot be reached.
- **Taps:** the service worker shows every push (the iPhone withdraws push from apps that show nothing), and a tap brings the app forward on the bell's screen, or opens it there.
- **App build:** the Pages workflow looks up the account's workers.dev subdomain with the same Cloudflare token and builds the app with `VITE_PUSH_URL`. A repository variable `PUSH_URL` overrides it. With neither, the app is built without bells and says so in Settings.
- **Free plan:** one cron trigger, about 1,440 Worker and Durable Object requests a day, and a few kilobytes of storage, all far inside the free allowance.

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
| Character | bankedSouls, carriedSouls, droppedSouls, level, stats, hollowing, unbrokenDays, flasksLeft, inventory (trophies won: id, bossName, date) |

Build in this order, with a working app at the end of each step:

1. Scaffold the PWA with settings, storage, and export and import.
2. Daily loop: pledge, checkpoint, check-in, day judging and result banners, with unit tests for the rules.
3. Souls: carried, banked and dropped, plus unbroken days and flasks.
4. Character: levels, stats and the hollowing portrait. Stacking flasks. Fast loading and the service worker (brought forward from step 6). The temptation dungeon.
5. Bosses, trophy items, lore text and the Chronicle.
6. Visual polish, install prompt and sound.
7. In-world push notifications (bells): pledge at dawn, kitchen closing, and a late nudge, from a Cloudflare Worker, with Settings toggles. See above.

Steps 1 to 3 are the v1 worth a week of real use before building the rest.

Step 6 changes no stored record: sound toggles and the install note's dismissal live in the browser's local storage, apart from the game's data. Step 7 changes none either: the bells' toggles and device id live there too.

Days stored before step 4 hold flaskUsed (true or false); they are read as flasksUsed 1 or 0, with temptationHeld false. Backups are schema 2 from step 4 and schema 3 from step 5 (the inventory holds trophies); schema 1 and 2 files still import. Data kept before step 5 needs no change: no day has a boss and the inventory is empty.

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
- **Levels:** reached by banked souls, which are never spent, so a level can never be lost. Level L to L+1 costs 500 x L (raised from 100 x L to slow levels down). The level is always worked out from banked souls, so existing characters are re-read on the new scale the next time the app opens; no souls are lost.
- **Stats and hollowing:** worked out from the stored days, not counted up, so existing data counts at once. Strength counts protein met on any day brought to the fire. Endurance follows the unbroken run, which under days pause. A pledge is kept when its day is held on target.
- **Temptation:** the eaten-so-far number is never stored. A hold after the day is at rest earns nothing.
- **Service worker:** every page load is answered from cache. A new deploy is fetched in the background and the page moves onto it within a few seconds of opening, or the next time the app is brought back.
- **Bosses:** set on the Pledge screen until the kitchen closes. The x3 covers the day's whole reward including the unbroken bonus, but not reclaimed souls. Bosses beaten are counted from the stored days.
- **Trophies:** 36 in the pool, never awarded twice. Each records its boss and date. When all are owned, a beaten boss pays but awards none.
- **Portraits:** painted in SVG, with an optional image slot for each, found at build time. Hollowing is filters and overlays on the one portrait.
- **Sound:** stings and drone each have their own toggle, both off by default, kept on the device and not in backups. A beaten boss's sting replaces the held sting; a level gained adds its own after it. The drone stops in the background and has a closer tone in the cell.
- **Main buttons:** docked, so they never scroll out of view.
- **Install prompt:** shown only in a Safari tab on an iPhone or iPad, until dismissed.
- **Push service:** a Cloudflare Worker on the free plan, with a SQLite Durable Object for storage and a cron every minute; deployed by GitHub Actions with no dashboard steps.
- **Bell times:** 06:30, the checkpoint time (20:00 by default), and 21:30, all Europe/London. The kitchen bell follows the checkpoint time because the kitchen cannot be closed before it.
- **Bell privacy:** the Worker hears only done flags for the day, never calories, protein or souls.
- **VAPID keys:** made and kept by the Worker; no secret to add by hand.
