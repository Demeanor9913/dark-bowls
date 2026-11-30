import { useState } from 'react';
import { Bowl } from '../components/Bowl';
import type { Day, Settings } from '../data/types';
import { daysBetween, longDate, type Clock, type DateKey } from '../game/dates';
import { actions, bandFor, closeKitchen, type Action } from '../game/rules';

const kcal = (n: number) => n.toLocaleString('en-GB');

interface Props {
  settings: Settings | null;
  days: Day[];
  clock: Clock;
  /** Days just written down as unlogged. */
  lapsed: number;
  onKeep: (day: Day) => Promise<void>;
}

function whenLabel(date: DateKey, clock: Clock): string {
  const late = daysBetween(date, clock.date);
  if (late === 0) return 'today';
  if (late === 1) return 'yesterday';
  return longDate(date).split(' ')[0] ?? date;
}

const restHref = (a: Extract<Action, { kind: 'checkIn' }>) =>
  a.today ? '#/rest' : `#/rest/${a.date}`;

const RESULT: Record<string, string> = {
  onTarget: 'The bowl held.',
  overflow: 'The bowl overflowed.',
  under: 'The bowl was left unfilled.',
};

export function Hearth({ settings, days, clock, lapsed, onKeep }: Props) {
  const [note, setNote] = useState('');

  if (!settings) {
    return (
      <div className="stack hearth">
        <h1 className="title">Dark Bowls</h1>
        <Bowl lit={false} />
        <p className="lede">The bowl has no measure yet. Only you can give it one.</p>
        <a className="button primary" href="#/settings">
          Set your measure
        </a>
      </div>
    );
  }

  const today = days.find((d) => d.date === clock.date);
  const target = today?.calorieTarget ?? settings.calorieTarget;
  const protein = today?.proteinTarget ?? settings.proteinTarget;
  const band = bandFor(target, settings, today?.flaskUsed ?? false);
  const list = actions(days, settings, clock);
  const [primary, ...rest] = list;

  async function onCloseKitchen() {
    const step = closeKitchen(today, settings!, clock);
    if (!step.ok) {
      setNote(step.reason);
      return;
    }
    try {
      await onKeep(step.day);
      setNote('The kitchen is sealed. Nothing more tonight.');
    } catch {
      setNote('It could not be kept. Try again.');
    }
  }

  function primaryButton(a: Action | undefined) {
    if (!a) {
      return (
        <button className="button primary" disabled>
          The fire is tended
        </button>
      );
    }
    switch (a.kind) {
      case 'pledge':
        return (
          <a className="button primary" href="#/pledge">
            Kindle the hearth
          </a>
        );
      case 'awaitKitchen':
        return (
          <button className="button primary" disabled>
            Kitchen closes at {a.time}
          </button>
        );
      case 'closeKitchen':
        return (
          <button className="button primary" type="button" onClick={onCloseKitchen}>
            Close the kitchen
          </button>
        );
      case 'checkIn':
        return (
          <a className="button primary" href={restHref(a)}>
            {a.today ? 'Rest at the fire' : `Rest for ${whenLabel(a.date, clock)}`}
          </a>
        );
    }
  }

  function quietLink(a: Action) {
    switch (a.kind) {
      case 'pledge':
        return <a href="#/pledge">Kindle today’s hearth</a>;
      case 'checkIn':
        return (
          <a href={restHref(a)}>
            {a.today ? 'Rest at the fire now' : `Rest for ${whenLabel(a.date, clock)}`}
          </a>
        );
      default:
        return null;
    }
  }

  const kindled = today?.pledged ?? false;
  const sealed = today?.checkpointDone ?? false;

  return (
    <div className="stack hearth">
      <h1 className="title">Dark Bowls</h1>
      <Bowl lit={kindled} />
      <p className="day-state" aria-live="polite">
        {today?.outcome
          ? RESULT[today.outcome]
          : kindled && sealed
            ? 'The hearth is kindled. The kitchen is closed.'
            : kindled
              ? 'The hearth is kindled.'
              : sealed
                ? 'The kitchen is closed.'
                : 'The hearth is cold.'}
      </p>
      <dl className="measure">
        <div>
          <dt>The measure</dt>
          <dd>
            {kcal(target)} <small>kcal</small>
          </dd>
        </div>
        <div>
          <dt>Held between</dt>
          <dd>
            {kcal(band.floor)} – {kcal(band.brim)}
          </dd>
        </div>
        <div>
          <dt>Protein</dt>
          <dd>
            {kcal(protein)} <small>g</small>
          </dd>
        </div>
        <div>
          <dt>Kitchen closes</dt>
          <dd>{settings.checkpointTime}</dd>
        </div>
      </dl>
      {primaryButton(primary)}
      {rest.length > 0 && (
        <ul className="quiet-links">
          {rest.map((a) => {
            const link = quietLink(a);
            return link && <li key={a.kind === 'checkIn' ? a.date : a.kind}>{link}</li>;
          })}
        </ul>
      )}
      <p className="note" role="status">
        {note ||
          (lapsed > 0 &&
            `${lapsed === 1 ? 'A day' : `${lapsed} days`} slipped past the fire unrecorded.`)}
      </p>
    </div>
  );
}
