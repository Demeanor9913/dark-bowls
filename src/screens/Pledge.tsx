import { useState, type FormEvent } from 'react';
import { NumberField, parseWhole } from '../components/NumberField';
import type { Character, Day, Settings } from '../data/types';
import { config } from '../game/config';
import { longDate, type Clock } from '../game/dates';
import { bandFor, canRaiseFlask, flasksLeftNow, pledge, type State } from '../game/rules';

const kcal = (n: number) => n.toLocaleString('en-GB');

const CHOICES = [
  { count: 0, label: 'None' },
  { count: 1, label: 'One' },
  { count: 2, label: 'Both' },
] as const;

interface Props {
  settings: Settings;
  state: State;
  clock: Clock;
  onKeep: (day: Day, character: Character) => Promise<void>;
}

export function Pledge({ settings, state, clock, onKeep }: Props) {
  const [target, setTarget] = useState(String(settings.calorieTarget));
  const [flask, setFlask] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Before anything is typed, see whether a pledge is possible at all.
  const probe = pledge(state, settings, clock, { calorieTarget: settings.calorieTarget, flasks: 0 });
  if (!probe.ok && !busy) {
    return (
      <div className="stack">
        <h1 className="title">Kindle the hearth</h1>
        <p className="lede">{probe.reason}</p>
        <a className="button" href="#/">
          Return
        </a>
      </div>
    );
  }

  const flasks = flasksLeftNow(state, settings, clock);
  const flaskOpen = canRaiseFlask(state, settings, clock);
  const typed = parseWhole(target);
  const band = Number.isFinite(typed) && typed > 0 ? bandFor(typed, settings, flask) : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const step = pledge(state, settings, clock, { calorieTarget: parseWhole(target), flasks: flask });
    if (!step.ok) {
      setError(step.reason);
      return;
    }
    setBusy(true);
    try {
      await onKeep(step.day, step.character);
      window.location.replace('#/');
    } catch {
      setError('It could not be kept. Try again.');
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={onSubmit} noValidate>
      <h1 className="title">Kindle the hearth</h1>
      <p className="dateline">{longDate(clock.date)}</p>
      <p className="lede">Name the measure you will hold today.</p>
      <NumberField
        id="pledge-target"
        label="Today’s measure"
        unit="kcal"
        value={target}
        onChange={(v) => {
          setTarget(v);
          setError('');
        }}
        error={error}
      />
      <p className="hint">
        {band
          ? `Held between ${kcal(band.floor)} and ${kcal(band.brim)} kcal. Protein, ${kcal(settings.proteinTarget)} g.`
          : ' '}
      </p>

      <fieldset className={`flask-choice${flaskOpen ? '' : ' spent'}`}>
        <legend className="label">Raise a flask</legend>
        <p className="hint">
          {flaskOpen
            ? `Each lifts today’s brim by ${config.flasks.extraPercentOfTarget}% for a meal you know is coming. Both may be raised for a feast. ${flasks} of ${config.flasks.perWeek} left this week.`
            : 'No flasks remain this week. They refill when the week begins.'}
        </p>
        <div className="choices">
          {CHOICES.map((c) => (
            <label key={c.count} className="choice">
              <input
                type="radio"
                name="flasks"
                value={c.count}
                checked={flask === c.count}
                disabled={c.count > 0 && (!flaskOpen || c.count > flasks)}
                onChange={() => {
                  setFlask(c.count);
                  setError('');
                }}
              />
              <span>{c.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <p className="hint">
        The pledge carries {config.souls.pledge} souls. They are banked only if the bowl holds.
      </p>
      <button className="button primary" type="submit" disabled={busy}>
        I pledge
      </button>
      <a className="quiet-back" href="#/">
        Not yet
      </a>
    </form>
  );
}
