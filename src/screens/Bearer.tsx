import { Portrait } from '../components/Portrait';
import type { Character, Day, Stats } from '../data/types';
import { ownedTrophies } from '../game/trophies';
import { bossesBeaten, GEAR, gearOwned, HOLLOWING_WORDS, levelProgress, TITLES, titleFor } from '../game/growth';

const n = (v: number) => v.toLocaleString('en-GB');

const STATS: { key: keyof Stats; name: string; grows: string }[] = [
  { key: 'vigour', name: 'Vigour', grows: 'Days the bowl held' },
  { key: 'strength', name: 'Strength', grows: 'Days protein was met' },
  { key: 'endurance', name: 'Endurance', grows: 'Longest unbroken run' },
  { key: 'faith', name: 'Faith', grows: 'Pledges kept, temptations held' },
];

const STAT_NAMES: Record<keyof Stats, string> = {
  vigour: 'Vigour',
  strength: 'Strength',
  endurance: 'Endurance',
  faith: 'Faith',
};

export function Bearer({ character, days }: { character: Character; days: Day[] }) {
  const trophies = ownedTrophies(character.inventory);
  const beaten = bossesBeaten(days);
  const progress = levelProgress(character.bankedSouls);
  const title = titleFor(progress.level);
  const nextTitle = TITLES.find((t) => t.level > progress.level);
  const owned = gearOwned(character.stats);
  const ownedIds = owned.map((g) => g.id);
  const locked = GEAR.filter((g) => !ownedIds.includes(g.id));
  const hollowing = Math.max(0, Math.min(5, character.hollowing));
  const percent = Math.min(100, (progress.into / progress.cost) * 100);

  return (
    <div className="stack bearer">
      <h1 className="title">The Bowl Bearer</h1>

      <figure className="portrait-frame">
        <Portrait hollowing={hollowing} gear={ownedIds} />
        <figcaption>
          <span className="bearer-title">{title.name}</span>
          <span className="hollowing-line">{HOLLOWING_WORDS[hollowing]}</span>
        </figcaption>
      </figure>

      <section className="level" aria-label="Level">
        <p className="level-number">
          <small>Level</small> {n(progress.level)}
        </p>
        <div
          className="level-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={progress.cost}
          aria-valuenow={progress.into}
          aria-label="Souls towards the next level"
        >
          <span style={{ width: `${percent}%` }} />
        </div>
        <p className="hint">
          {n(progress.cost - progress.into)} banked souls to level {n(progress.level + 1)}.
        </p>
      </section>

      <dl className="stats">
        {STATS.map((s) => (
          <div key={s.key}>
            <dt>{s.name}</dt>
            <dd>{n(character.stats[s.key])}</dd>
            <dd className="grows">{s.grows}</dd>
          </div>
        ))}
      </dl>

      <p className="bosses-beaten">
        <span>Bosses beaten</span> {n(beaten)}
      </p>

      <section className="group">
        <h2>Hollowing</h2>
        <div className="hollow-meter" aria-label={`Hollowing ${hollowing} of 5`}>
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i} className={i < hollowing ? 'on' : undefined} />
          ))}
        </div>
        <p className="hint">
          Each day left unrecorded hollows you a little. Each rest at the fire, whatever its result,
          restores you.
        </p>
      </section>

      <section className="group">
        <h2>Gear</h2>
        {owned.length === 0 && <p className="hint">Nothing yet but the hood you came in.</p>}
        <ul className="gear">
          {owned.map((g) => (
            <li key={g.id}>
              <span className="label">{g.name}</span>
              <span className="lore">{g.lore}</span>
            </li>
          ))}
          {locked.map((g) => (
            <li key={g.id} className="locked">
              <span className="label">Unknown</span>
              <span className="lore">
                Waits for {STAT_NAMES[g.stat]} {n(g.needs)}.
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="group">
        <h2>Trophies</h2>
        {trophies.length === 0 ? (
          <p className="hint">None yet. A trophy is taken from each boss you beat.</p>
        ) : (
          <>
            <ul className="gear">
              {trophies.map(({ trophy, won }) => (
                <li key={trophy.id}>
                  <span className="label">{trophy.name}</span>
                  <span className="lore">Taken from {won.bossName}.</span>
                </li>
              ))}
            </ul>
            <a className="quiet-back" href="#/chronicle">
              Read their lore in the Chronicle
            </a>
          </>
        )}
      </section>

      <section className="group">
        <h2>Titles</h2>
        <ul className="titles">
          {TITLES.filter((t) => t.level <= progress.level).map((t) => (
            <li key={t.name} className={t === title ? 'current' : undefined}>
              {t.name}
            </li>
          ))}
        </ul>
        {nextTitle && <p className="hint">Another title waits at level {n(nextTitle.level)}.</p>}
      </section>
    </div>
  );
}
