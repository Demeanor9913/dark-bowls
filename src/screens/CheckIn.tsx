import { useState, type FormEvent } from 'react';
import { NumberField, parseWhole } from '../components/NumberField';
import type { Day, Settings } from '../data/types';
import { daysBetween, longDate, type Clock, type DateKey } from '../game/dates';
import { bandFor, checkIn, inCheckInWindow, type Verdict } from '../game/rules';

const kcal = (n: number) => n.toLocaleString('en-GB');

interface Props {
  settings: Settings;
  days: Day[];
  clock: Clock;
  date: DateKey;
  onJudged: (day: Day, verdict: Verdict) => Promise<void>;
}

export function CheckIn({ settings, days, clock, date, onJudged }: Props) {
  const day = days.find((d) => d.date === date);
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const late = daysBetween(date, clock.date);
  const heading = late === 0 ? 'Today' : late === 1 ? 'Yesterday' : longDate(date);

  if (day?.outcome || !inCheckInWindow(date, clock)) {
    return (
      <div className="stack">
        <h1 className="title">Rest at the fire</h1>
        <p className="lede">
          {day?.outcome ? 'This day is already at rest.' : 'This day has passed beyond the fire.'}
        </p>
        <a className="button" href="#/">
          Return
        </a>
      </div>
    );
  }

  const target = day?.calorieTarget ?? settings.calorieTarget;
  const band = bandFor(target, settings, day?.flaskUsed ?? false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const result = checkIn(day, date, settings, clock, {
      calories: parseWhole(calories),
      protein: parseWhole(protein),
    });
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    setBusy(true);
    try {
      await onJudged(result.day, result.verdict);
    } catch {
      setError('It could not be kept. Try again.');
      setBusy(false);
    }
  }

  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    setError('');
  };

  return (
    <form className="stack" onSubmit={onSubmit} noValidate>
      <h1 className="title">Rest at the fire</h1>
      <p className="dateline">
        {heading}
        {late === 1 && <span> · {longDate(date)}</span>}
      </p>
      <p className="lede">
        Bring the day’s totals.
        <br />
        <span className="hint">
          Held between {kcal(band.floor)} and {kcal(band.brim)} kcal.
        </span>
      </p>
      <div className="pair">
        <NumberField
          id="rest-calories"
          label="Calories"
          unit="kcal"
          value={calories}
          onChange={edit(setCalories)}
        />
        <NumberField
          id="rest-protein"
          label="Protein"
          unit="g"
          value={protein}
          onChange={edit(setProtein)}
        />
      </div>
      <p className="error" role="alert">
        {error}
      </p>
      <button className="button primary" type="submit" disabled={busy}>
        Rest
      </button>
      <a className="quiet-back" href="#/">
        Not yet
      </a>
    </form>
  );
}
