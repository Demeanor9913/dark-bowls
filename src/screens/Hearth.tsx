import { useState } from 'react';
import { Bowl } from '../components/Bowl';
import type { Character, Day, Settings } from '../data/types';
import { config } from '../game/config';
import { sound } from '../sound/engine';
import { daysBetween, longDate, type Clock, type DateKey } from '../game/dates';
import {
  actions,
  bandFor,
  canSetBoss,
  closeKitchen,
  flasksLeftNow,
  raiseFlask,
  type Action,
  type State,
  type Step,
} from '../game/rules';

const n = (v: number) => v.toLocaleString('en-GB');

interface Props {
  settings: Settings | null;
  state: State;
  clock: Clock;
  /** Days just written down as unlogged, and dropped souls lost with them. */
  lapsed: { days: number; lost: number };
  onKeep: (day: Day, character: Character) => Promise<void>;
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

function lapsedNote(lapsed: Props['lapsed']): string {
  if (lapsed.days === 0) return '';
  const days = lapsed.days === 1 ? 'A day' : `${lapsed.days} days`;
  const lost = lapsed.lost > 0 ? ` The ${n(lapsed.lost)} souls you dropped went with them.` : '';
  return `${days} slipped past the fire unrecorded.${lost}`;
}

export function Hearth({ settings, state, clock, lapsed, onKeep }: Props) {
  const [note, setNote] = useState('');
  const [confirmFlask, setConfirmFlask] = useState(false);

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

  const measure: Settings = settings;
  const { character } = state;
  const today = state.days.find((d) => d.date === clock.date);
  const target = today?.calorieTarget ?? settings.calorieTarget;
  const flask = today?.flasksUsed ?? 0;
  const band = bandFor(target, settings, flask);
  const flasks = flasksLeftNow(state, settings, clock);
  const [primary, ...rest] = actions(state, settings, clock);

  async function keep(step: Step, done: string): Promise<boolean> {
    if (!step.ok) {
      setNote(step.reason);
      return false;
    }
    try {
      await onKeep(step.day, step.character);
      setNote(done);
      return true;
    } catch {
      setNote('It could not be kept. Try again.');
      return false;
    }
  }

  async function onCloseKitchen() {
    if (await keep(closeKitchen(state, measure, clock), 'The kitchen is sealed. Nothing more tonight.')) {
      sound.play('kitchen');
    }
  }

  async function onRaiseFlask() {
    setConfirmFlask(false);
    await keep(
      raiseFlask(state, measure, clock),
      flask === 0 ? 'A flask is raised. The brim is higher today.' : 'A second flask is raised. The brim rises again.',
    );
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
      case 'raiseFlask':
        return null;
    }
  }

  function quietLink(a: Action) {
    switch (a.kind) {
      case 'pledge':
        return <a href="#/pledge">Kindle today’s hearth</a>;
      case 'raiseFlask':
        return (
          <button type="button" className="link" onClick={() => setConfirmFlask(true)}>
            {flask === 0 ? 'Raise a flask' : 'Raise the second flask'}
          </button>
        );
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
  const quiet = rest.map((a) => [a, quietLink(a)] as const).filter(([, link]) => link);
  const boss = today?.bossName ?? null;
  // Before the pledge the boss is named on the pledge itself.
  const bossOpen = kindled && canSetBoss(state, settings, clock);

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

      <p className="measure-line">
        <span>
          {n(target)} <small>kcal</small>
        </span>
        <span className="measure-band">
          held {n(band.floor)} – {n(band.brim)}
          {flask > 0 && (
            <span className="flask-mark"> · {flask === 1 ? 'flask raised' : 'two flasks raised'}</span>
          )}
        </span>
      </p>

      <dl className="measure">
        <div>
          <dt>Souls banked</dt>
          <dd>{n(character.bankedSouls)}</dd>
        </div>
        <div>
          <dt>Carried</dt>
          <dd className={character.carriedSouls > 0 ? 'carried' : undefined}>
            {n(character.carriedSouls)}
          </dd>
        </div>
        <div>
          <dt>Unbroken</dt>
          <dd>
            {n(character.unbrokenDays)} <small>{character.unbrokenDays === 1 ? 'day' : 'days'}</small>
          </dd>
        </div>
        <div>
          <dt>Flasks</dt>
          <dd aria-label={`${flasks} of ${config.flasks.perWeek} flasks left this week`}>
            <Flasks left={flasks} />
          </dd>
        </div>
      </dl>

      {boss && (
        <p className="boss-line">
          <span>{today?.outcome === 'onTarget' ? 'Boss felled' : today?.outcome ? 'The boss stood' : 'Today’s boss'}</span>
          {boss}
        </p>
      )}

      {character.droppedSouls > 0 && (
        <p className="dropped">
          {n(character.droppedSouls)} souls lie where you dropped them. Hold the next bowl to
          reclaim them.
        </p>
      )}

      <div className="dock">{primaryButton(primary)}</div>

      {confirmFlask && (
        <div className="confirm calm" role="alertdialog" aria-label="Raise a flask">
          <p>
            {flask === 0 ? 'A flask lifts' : 'A second flask lifts'} today’s brim to{' '}
            {n(bandFor(target, settings, flask + 1).brim)} kcal. Raise it before the meal, never
            after. {flasks === 1 ? 'It is the last this week.' : ''}
          </p>
          <div className="pair">
            <button className="button" type="button" onClick={onRaiseFlask}>
              Raise it
            </button>
            <button className="button" type="button" onClick={() => setConfirmFlask(false)}>
              Leave it
            </button>
          </div>
        </div>
      )}

      {(quiet.length > 0 || bossOpen) && !confirmFlask && (
        <ul className="quiet-links">
          {quiet.map(([a, link]) => (
            <li key={a.kind === 'checkIn' ? a.date : a.kind}>{link}</li>
          ))}
          {bossOpen && (
            <li>
              <a href="#/pledge">{boss ? 'Change the boss' : 'Mark today as a boss day'}</a>
            </li>
          )}
        </ul>
      )}

      <p className="note" role="status">
        {note || lapsedNote(lapsed)}
      </p>

      <a className="tempted" href="#/cell">
        I am tempted
      </a>
    </div>
  );
}

function Flasks({ left }: { left: number }) {
  return (
    <span className="flasks" aria-hidden="true">
      {Array.from({ length: config.flasks.perWeek }, (_, i) => (
        <svg key={i} viewBox="0 0 20 28" className={i < left ? 'flask full' : 'flask'}>
          <path d="M7 2h6v6l5 8v6a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4v-6l5-8z" />
          {i < left && <path className="fill" d="M3.5 17h13v5a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 22z" />}
        </svg>
      ))}
    </span>
  );
}
