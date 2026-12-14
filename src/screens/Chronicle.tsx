import { useState } from 'react';
import type { Day, Settings } from '../data/types';
import { addMonths, markFor, monthGrid, monthName, monthOf, monthRange, weekdayNames, type Mark } from '../game/chronicle';
import { config } from '../game/config';
import type { Clock, DateKey } from '../game/dates';
import { bossesBeaten } from '../game/growth';
import type { State } from '../game/rules';
import { ownedTrophies, TROPHIES } from '../game/trophies';

const n = (v: number) => v.toLocaleString('en-GB');

const fullDate = (date: DateKey) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

const MARK_WORDS: Record<Mark, string> = {
  onTarget: 'The bowl held.',
  overflow: 'The bowl overflowed.',
  under: 'The bowl was left unfilled.',
  unlogged: 'Unrecorded. The day slipped past the fire.',
  open: 'Not yet brought to the fire.',
  none: 'Nothing is written of this day.',
};

const MARK_SHORT: Record<Mark, string> = {
  onTarget: 'held',
  overflow: 'overflowed',
  under: 'unfilled',
  unlogged: 'unrecorded',
  open: 'open',
  none: 'no record',
};

interface Props {
  settings: Settings | null;
  state: State;
  clock: Clock;
}

export function Chronicle({ settings, state, clock }: Props) {
  const weekStart = settings?.weekStart ?? config.weekStart;
  const range = monthRange(state.days, clock.date);
  const [month, setMonth] = useState(range.last);
  const [picked, setPicked] = useState<DateKey | null>(null);

  const byDate = new Map(state.days.map((d) => [d.date, d]));
  const trophies = ownedTrophies(state.character.inventory);
  const beaten = bossesBeaten(state.days);
  const pickedDay = picked ? byDate.get(picked) : undefined;

  function go(step: number) {
    setMonth(addMonths(month, step));
    setPicked(null);
  }

  return (
    <div className="stack chronicle">
      <h1 className="title">The Chronicle</h1>

      <section aria-label="Calendar">
        <div className="month-bar">
          <button type="button" className="link month-step" onClick={() => go(-1)} disabled={month <= range.first} aria-label="Earlier month">
            ‹
          </button>
          <h2 aria-live="polite">{monthName(month)}</h2>
          <button type="button" className="link month-step" onClick={() => go(1)} disabled={month >= range.last} aria-label="Later month">
            ›
          </button>
        </div>

        <div className="calendar" role="grid" aria-label={monthName(month)}>
          <div className="week names" role="row">
            {weekdayNames(weekStart).map((name) => (
              <span key={name} role="columnheader">
                {name}
              </span>
            ))}
          </div>
          {monthGrid(month, weekStart).map((week, i) => (
            <div className="week" role="row" key={i}>
              {week.map((date, j) => {
                if (!date) return <span key={j} role="gridcell" />;
                const day = byDate.get(date);
                const mark = date > clock.date ? 'none' : markFor(day);
                const boss = day?.bossName ?? null;
                return (
                  <button
                    key={date}
                    type="button"
                    role="gridcell"
                    className={`cal-day mark-${mark}${boss ? ' boss' : ''}${date === clock.date ? ' today' : ''}`}
                    aria-pressed={picked === date}
                    aria-label={`${fullDate(date)}, ${MARK_SHORT[mark]}${boss ? `, boss day: ${boss}` : ''}`}
                    disabled={date > clock.date}
                    onClick={() => setPicked(picked === date ? null : date)}
                  >
                    {Number(date.slice(8))}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <ul className="legend" aria-label="Key">
          <li className="mark-onTarget">Held</li>
          <li className="mark-overflow">Overflowed</li>
          <li className="mark-under">Unfilled</li>
          <li className="mark-unlogged">Unrecorded</li>
          <li className="boss">Boss</li>
        </ul>
      </section>

      {picked ? (
        <DayDetails date={picked} day={pickedDay} trophies={trophies} future={picked > clock.date} />
      ) : state.days.length === 0 ? (
        <div className="empty">
          <p>Nothing is written here yet.</p>
          <p className="hint">
            Kindle the hearth and bring the day to the fire. Each day you keep is set down in this
            book, held or not.
          </p>
        </div>
      ) : (
        <p className="hint day-prompt">Touch a day to read it.</p>
      )}

      <section className="group">
        <h2>Trophies</h2>
        <p className="hint">
          {n(beaten)} {beaten === 1 ? 'boss' : 'bosses'} beaten. {n(trophies.length)} of {n(TROPHIES.length)}{' '}
          trophies taken.
        </p>
        {trophies.length === 0 ? (
          <div className="empty">
            <TrophyMark />
            <p>The shelf is bare.</p>
            <p className="hint">
              When a hard day is coming, name it as a boss as you kindle the hearth. Hold the bowl that
              day, and a trophy is set here with its lore.
            </p>
          </div>
        ) : (
          <ul className="shelf">
            {[...trophies].reverse().map(({ trophy, won }) => (
              <li key={trophy.id}>
                <TrophyMark />
                <div>
                  <span className="label">{trophy.name}</span>
                  <span className="lore">{trophy.lore}</span>
                  <button
                    type="button"
                    className="link won-from"
                    onClick={() => {
                      setMonth(monthOf(won.date));
                      setPicked(won.date);
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    Taken from {won.bossName}, {fullDate(won.date)}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function TrophyMark() {
  return (
    <svg className="trophy-mark" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.5l8.5 9.5-8.5 9.5L3.5 12z" />
      <path d="M12 7.5l4 4.5-4 4.5-4-4.5z" />
    </svg>
  );
}

interface DetailsProps {
  date: DateKey;
  day: Day | undefined;
  trophies: ReturnType<typeof ownedTrophies>;
  future: boolean;
}

function DayDetails({ date, day, trophies, future }: DetailsProps) {
  const mark = future ? 'none' : markFor(day);
  const trophy = trophies.find((t) => t.won.date === date);
  const judged = day && day.calories !== null;
  const did: string[] = [];
  if (day?.pledged) did.push('Hearth kindled');
  if (day?.checkpointDone) did.push('Kitchen closed');
  if (day && day.flasksUsed > 0) did.push(day.flasksUsed === 1 ? 'One flask raised' : 'Two flasks raised');
  if (day?.temptationHeld) did.push('Temptation held');

  return (
    <section className={`day-details mark-${mark}`} aria-live="polite">
      <h2>{fullDate(date)}</h2>
      <p className="day-outcome">{MARK_WORDS[mark]}</p>
      {day?.bossName && (
        <p className="boss-line">
          <span>{day.outcome === 'onTarget' ? 'Boss felled' : day.outcome ? 'The boss stood' : 'Boss'}</span>
          {day.bossName}
        </p>
      )}
      {day && (
        <dl className="day-facts">
          {judged && (
            <div>
              <dt>Calories</dt>
              <dd>
                {n(day.calories!)} <small>of {n(day.calorieTarget)} kcal</small>
              </dd>
            </div>
          )}
          {judged && day.protein !== null && (
            <div>
              <dt>Protein</dt>
              <dd>
                {n(day.protein)} <small>of {n(day.proteinTarget)} g</small>
              </dd>
            </div>
          )}
          {!judged && (
            <div>
              <dt>Measure</dt>
              <dd>
                {n(day.calorieTarget)} <small>kcal</small>
              </dd>
            </div>
          )}
          <div>
            <dt>{day.outcome ? 'Souls banked' : 'Souls carried'}</dt>
            <dd>{n(day.soulsEarned)}</dd>
          </div>
        </dl>
      )}
      {did.length > 0 && <p className="hint">{did.join(' · ')}</p>}
      {trophy && (
        <p className="hint">
          Trophy taken: <span className="gold">{trophy.trophy.name}</span>.
        </p>
      )}
    </section>
  );
}
