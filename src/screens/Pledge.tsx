import { useState, type FormEvent } from 'react';
import { NumberField, parseWhole } from '../components/NumberField';
import type { Character, Day, Settings } from '../data/types';
import { config } from '../game/config';
import { longDate, type Clock } from '../game/dates';
import { sound } from '../sound/engine';
import { bandFor, canRaiseFlask, bossNameFrom, canSetBoss, flasksLeftNow, pledge, setBoss, type State } from '../game/rules';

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

interface BossProps {
  on: boolean;
  name: string;
  error: string;
  onToggle: (on: boolean) => void;
  onName: (name: string) => void;
}

/** The boss toggle and name. Shared by the pledge and by changing the boss later in the day. */
function BossField({ on, name, error, onToggle, onName }: BossProps) {
  return (
    <fieldset className={`boss-choice${on ? ' on' : ''}`}>
      <legend className="label">A boss day</legend>
      <label className="switch">
        <input type="checkbox" checked={on} onChange={(e) => onToggle(e.target.checked)} />
        <span className="switch-track" aria-hidden="true" />
        <span>Today holds a boss</span>
      </label>
      <p className="hint">
        A hard day you can see coming: a meal out, a party, a feast. Hold the bowl and the day pays{' '}
        {config.boss.rewardMultiplier} times over, and you take a trophy. Fall, and nothing more is
        lost than on any other day.
      </p>
      {on && (
        <label className="field">
          <span className="label">Name the boss</span>
          <input
            type="text"
            value={name}
            maxLength={config.boss.nameMaxLength}
            placeholder="The Long Table"
            autoCapitalize="words"
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={error ? true : undefined}
            onChange={(e) => onName(e.target.value)}
          />
          <span className="error" role="alert">
            {error}
          </span>
        </label>
      )}
    </fieldset>
  );
}

export function Pledge({ settings, state, clock, onKeep }: Props) {
  const today = state.days.find((d) => d.date === clock.date);
  const [target, setTarget] = useState(String(settings.calorieTarget));
  const [flask, setFlask] = useState(0);
  const [bossOn, setBossOn] = useState(today?.bossName != null);
  const [bossName, setBossName] = useState(today?.bossName ?? '');
  const [bossError, setBossError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const bossField = (
    <BossField
      on={bossOn}
      name={bossName}
      error={bossError}
      onToggle={(on) => {
        setBossOn(on);
        setBossError('');
      }}
      onName={(name) => {
        setBossName(name);
        setBossError('');
      }}
    />
  );

  // The hearth is kindled, but the boss can be set or changed until the kitchen closes.
  if (today?.pledged && canSetBoss(state, settings, clock)) {
    const onBoss = async (e: FormEvent) => {
      e.preventDefault();
      const step = setBoss(state, settings, clock, bossOn ? bossName : null);
      if (!step.ok) {
        setBossError(step.reason);
        return;
      }
      setBusy(true);
      try {
        await onKeep(step.day, step.character);
        window.location.replace('#/');
      } catch {
        setBossError('It could not be kept. Try again.');
        setBusy(false);
      }
    };
    return (
      <form className="stack" onSubmit={onBoss} noValidate>
        <h1 className="title">The day’s boss</h1>
        <p className="dateline">{longDate(clock.date)}</p>
        <p className="lede">
          The hearth is kindled. The boss may be named or changed until the kitchen closes at{' '}
          {settings.checkpointTime}.
        </p>
        {bossField}
        {!bossOn && <p className="error" role="alert">{bossError}</p>}
        <div className="dock">
          <button className="button primary" type="submit" disabled={busy}>
            {bossOn ? 'Name the boss' : today.bossName ? 'No boss today' : 'Keep it so'}
          </button>
        </div>
        <a className="quiet-back" href="#/">
          Leave it
        </a>
      </form>
    );
  }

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
    const step = pledge(state, settings, clock, {
      calorieTarget: parseWhole(target),
      flasks: flask,
      bossName: bossOn ? bossName : null,
    });
    if (!step.ok) {
      // The name is checked last, so a refusal while a boss is on with a sound measure is about the name.
      const named = bossOn && bossNameFrom(bossName);
      if (named && !named.ok && step.reason === named.reason) setBossError(step.reason);
      else setError(step.reason);
      return;
    }
    setBusy(true);
    try {
      await onKeep(step.day, step.character);
      sound.play('pledge');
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
          ? `Held between ${kcal(band.floor)} and ${kcal(band.brim)} kcal. Protein, ${kcal(settings.proteinTarget)}\u00a0g.`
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

      {bossField}

      <p className="hint">
        The pledge carries {config.souls.pledge} souls. They are banked only if the bowl holds.
      </p>
      <div className="dock">
        <button className="button primary" type="submit" disabled={busy}>
          I pledge
        </button>
      </div>
      <a className="quiet-back" href="#/">
        Not yet
      </a>
    </form>
  );
}
