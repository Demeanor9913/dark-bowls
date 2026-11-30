import { useState, type FormEvent } from 'react';
import { NumberField, parseWhole } from '../components/NumberField';
import type { Day, Settings } from '../data/types';
import { longDate, type Clock } from '../game/dates';
import { bandFor, pledge } from '../game/rules';

const kcal = (n: number) => n.toLocaleString('en-GB');

interface Props {
  settings: Settings;
  days: Day[];
  clock: Clock;
  onKeep: (day: Day) => Promise<void>;
}

export function Pledge({ settings, days, clock, onKeep }: Props) {
  const today = days.find((d) => d.date === clock.date);
  const [target, setTarget] = useState(String(settings.calorieTarget));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Before anything is typed, see whether a pledge is possible at all.
  const probe = pledge(today, settings, clock, settings.calorieTarget);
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

  const typed = parseWhole(target);
  const band = Number.isFinite(typed) && typed > 0 ? bandFor(typed, settings, false) : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const step = pledge(today, settings, clock, parseWhole(target));
    if (!step.ok) {
      setError(step.reason);
      return;
    }
    setBusy(true);
    try {
      await onKeep(step.day);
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
      <p className="hint">
        A change here binds today alone. Your measure in Settings stays as it is.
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
