import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Ealdred } from '../components/Ealdred';
import { NumberField, parseWhole } from '../components/NumberField';
import type { Character, Day, Settings } from '../data/types';
import { config } from '../game/config';
import { sound } from '../sound/engine';
import type { Clock } from '../game/dates';
import { PARTING, pickLine, VIGIL_DONE, type Stakes } from '../game/ealdred';
import {
  bandFor,
  canRaiseFlask,
  entryLimits,
  holdTemptation,
  holdWouldPay,
  raiseFlask,
  type State,
} from '../game/rules';

const n = (v: number) => v.toLocaleString('en-GB');

interface Props {
  settings: Settings;
  state: State;
  clock: Clock;
  onKeep: (day: Day, character: Character) => Promise<void>;
}

type Exit = { line: string; note: string };

const clockText = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** The temptation cell. Ealdred talks you down; every way out is honourable. */
export function Cell({ settings, state, clock, onKeep }: Props) {
  const today = state.days.find((d) => d.date === clock.date);
  const atRest = today?.outcome != null;
  const flasksUsed = today?.flasksUsed ?? 0;
  const target = today?.calorieTarget ?? settings.calorieTarget;
  const band = bandFor(target, settings, flasksUsed);
  const flaskOpen = canRaiseFlask(state, settings, clock);

  const [eaten, setEaten] = useState<number | null>(null);
  const stakes: Stakes = {
    carried: state.character.carriedSouls,
    unbroken: state.character.unbrokenDays,
    flaskOpen,
    floor: band.floor,
    brim: band.brim,
    eaten,
  };

  const [heard, setHeard] = useState<number[]>([]);
  const [line, setLine] = useState(() => pickLine(stakes));
  const [talk, setTalk] = useState(0);
  const say = (s: Stakes) => {
    const next = pickLine(s, [...heard, line.index]);
    setHeard((h) => [...h, line.index]);
    setLine(next);
    setTalk((t) => t + 1);
  };

  // Telling him what is eaten so far. Never stored.
  const [telling, setTelling] = useState(false);
  const [eatenText, setEatenText] = useState('');
  const [eatenError, setEatenError] = useState('');
  function onTell(e: FormEvent) {
    e.preventDefault();
    const value = parseWhole(eatenText);
    if (!Number.isInteger(value) || value < entryLimits.calories.min || value > entryLimits.calories.max) {
      setEatenError('A whole number of kcal.');
      return;
    }
    setEaten(value);
    setTelling(false);
    say({ ...stakes, eaten: value });
  }

  // The vigil: two minutes, a new line every twenty seconds.
  const [vigilFrom, setVigilFrom] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [vigilKept, setVigilKept] = useState(false);
  useEffect(() => {
    if (vigilFrom === null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [vigilFrom]);
  const elapsed = vigilFrom === null ? 0 : Math.floor((now - vigilFrom) / 1000);
  const slot = Math.floor(elapsed / config.temptation.lineEverySeconds);
  const lastSlot = useRef(0);
  const stakesRef = useRef(stakes);
  stakesRef.current = stakes;
  const sayRef = useRef(say);
  sayRef.current = say;
  useEffect(() => {
    if (vigilFrom === null) return;
    if (elapsed >= config.temptation.vigilSeconds) {
      setVigilFrom(null);
      setVigilKept(true);
      setLine({ index: -1, text: VIGIL_DONE });
      setTalk((t) => t + 1);
      return;
    }
    if (slot > lastSlot.current) {
      lastSlot.current = slot;
      sayRef.current(stakesRef.current);
    }
  }, [vigilFrom, elapsed, slot]);

  function startVigil() {
    lastSlot.current = 0;
    setVigilKept(false);
    setNow(Date.now());
    setVigilFrom(Date.now());
  }

  // The ways out.
  const [exit, setExit] = useState<Exit | null>(null);
  const [confirmFlask, setConfirmFlask] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function leave(next: Exit, keep?: { day: Day; character: Character }) {
    setBusy(true);
    try {
      if (keep) await onKeep(keep.day, keep.character);
      setVigilFrom(null);
      setExit(next);
      setTalk((t) => t + 1);
    } catch {
      setError('It could not be kept. Try again.');
    }
    setBusy(false);
  }

  function onHeld() {
    sound.play('resisted');
    const held = holdTemptation(state, settings, clock);
    if (held.day) {
      void leave(
        { line: PARTING.held(held.earned), note: `${n(held.earned)} souls carried. Faith grows.` },
        { day: held.day, character: held.character },
      );
    } else {
      void leave({
        line: atRest ? PARTING.heldAtRest : PARTING.heldAgain,
        note: atRest ? 'The day is already at rest.' : 'Only the first hold of a day carries souls.',
      });
    }
  }

  function onFlask() {
    const step = raiseFlask(state, settings, clock);
    if (!step.ok) {
      setConfirmFlask(false);
      setError(step.reason);
      return;
    }
    const brim = bandFor(step.day.calorieTarget, settings, step.day.flasksUsed).brim;
    void leave({ line: PARTING.flask(brim), note: 'A flask is raised.' }, step);
  }

  const onAte = () => void leave({ line: PARTING.ate, note: 'Nothing is lost here. Bring the day to the fire as ever.' });

  const remaining = vigilFrom === null ? 0 : Math.max(0, config.temptation.vigilSeconds - elapsed);
  const pays = holdWouldPay(state, clock);

  return (
    <div className="stack cell">
      <h1 className="title">The cell</h1>
      <p className="dateline">Ealdred, in the next cell, presses his face to the bars.</p>

      <Ealdred talk={talk} />

      <blockquote className="speech" aria-live="polite" key={talk}>
        <p>{exit ? exit.line : line.text}</p>
      </blockquote>

      {exit ? (
        <>
          <p className="note">{exit.note}</p>
          <div className="dock">
            <a className="button primary" href="#/">
              Leave the cell
            </a>
          </div>
        </>
      ) : (
        <>
          {vigilFrom !== null ? (
            <p className="vigil" role="timer" aria-label="Vigil time left">
              Vigil · {clockText(remaining)}
            </p>
          ) : (
            <button className="button" type="button" onClick={startVigil}>
              {vigilKept ? 'Keep another vigil' : 'Keep vigil with him · 2:00'}
            </button>
          )}

          {telling ? (
            <form className="tell" onSubmit={onTell} noValidate>
              <NumberField
                id="cell-eaten"
                label="Eaten so far today"
                unit="kcal"
                value={eatenText}
                autoFocus
                onChange={(v) => {
                  setEatenText(v);
                  setEatenError('');
                }}
                error={eatenError}
              />
              <button className="button" type="submit">
                Tell him
              </button>
            </form>
          ) : (
            !atRest && (
              <button type="button" className="link quiet-tell" onClick={() => setTelling(true)}>
                {eaten === null ? 'Tell him what you have eaten so far' : `You told him ${n(eaten)} kcal. Tell him again`}
              </button>
            )
          )}

          <div className="dock">
            <button className="button primary" type="button" onClick={onHeld} disabled={busy}>
              I held
            </button>
          </div>
          <div className="ways-out">
            {flaskOpen && !confirmFlask && (
              <button className="button" type="button" onClick={() => setConfirmFlask(true)} disabled={busy}>
                Raise a flask
              </button>
            )}
            {confirmFlask && (
              <div className="confirm calm" role="alertdialog" aria-label="Raise a flask">
                <p>
                  The brim rises to {n(bandFor(target, settings, flasksUsed + 1).brim)} kcal. Raise it
                  before the meal, never after.
                </p>
                <div className="pair">
                  <button className="button" type="button" onClick={onFlask} disabled={busy}>
                    Raise it
                  </button>
                  <button className="button" type="button" onClick={() => setConfirmFlask(false)}>
                    Leave it
                  </button>
                </div>
              </div>
            )}
            <button className="button quiet" type="button" onClick={onAte} disabled={busy}>
              I ate
            </button>
          </div>
          <p className="hint cell-hint">
            {pays
              ? `The first hold today carries ${config.temptation.heldSouls} souls and grows your Faith. No way out is punished.`
              : 'No way out is punished.'}
          </p>
          <p className="error" role="alert">
            {error}
          </p>
        </>
      )}
    </div>
  );
}
