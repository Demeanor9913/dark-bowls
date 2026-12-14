import { useRef, useState, type FormEvent } from 'react';
import { backupFilename, buildBackup, parseBackup } from '../data/backup';
import { loadAll, replaceAll, requestPersistence, saveSettings } from '../data/db';
import { validateSettings, type SettingsErrors, type SettingsField } from '../data/settings';
import type { AppData, Settings } from '../data/types';
import { config } from '../game/config';
import { sound } from '../sound/engine';
import type { SoundPrefs } from '../sound/prefs';

interface Props {
  settings: Settings | null;
  onChanged: () => Promise<void>;
}

type Form = Record<SettingsField, string>;

const toForm = (s: Settings | null): Form => ({
  // No target is ever pre-filled for a new user; the rest start from config.
  calorieTarget: s ? String(s.calorieTarget) : '',
  proteinTarget: s ? String(s.proteinTarget) : '',
  bandLow: String(s?.bandLow ?? config.band.lowPercent),
  bandHigh: String(s?.bandHigh ?? config.band.highPercent),
  checkpointTime: s?.checkpointTime ?? config.checkpointTime,
  weekStart: String(s?.weekStart ?? config.weekStart),
});

const num = (text: string) => (text.trim() === '' ? NaN : Number(text));

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type Pending = { data: AppData; exportedAt: string | null };

export function SettingsScreen({ settings, onChanged }: Props) {
  const [form, setForm] = useState<Form>(() => toForm(settings));
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [saveNote, setSaveNote] = useState('');
  const [backupNote, setBackupNote] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [sounds, setSounds] = useState<SoundPrefs>(() => sound.getPrefs());

  const toggleSound = (key: keyof SoundPrefs) => (on: boolean) => {
    const next = { ...sounds, [key]: on };
    setSounds(next);
    sound.setPrefs(next);
  };

  const set = (field: SettingsField) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setSaveNote('');
  };

  async function onSave(e: FormEvent) {
    e.preventDefault();
    const result = validateSettings({
      calorieTarget: num(form.calorieTarget),
      proteinTarget: num(form.proteinTarget),
      bandLow: num(form.bandLow),
      bandHigh: num(form.bandHigh),
      checkpointTime: form.checkpointTime,
      weekStart: num(form.weekStart),
    });
    if (!result.ok) {
      setErrors(result.errors);
      setSaveNote('');
      return;
    }
    setErrors({});
    try {
      await saveSettings(result.value);
      requestPersistence();
      await onChanged();
      setSaveNote('Kept.');
    } catch {
      setSaveNote('It could not be kept. Try again.');
    }
  }

  async function onExport() {
    setBackupNote('');
    try {
      const now = new Date();
      const text = JSON.stringify(buildBackup(await loadAll(), now), null, 2);
      const name = backupFilename(now);
      const file = new File([text], name, { type: 'application/json' });

      // On a phone the share sheet (Save to Files) is the dependable route,
      // especially from the Home Screen. Elsewhere, a plain download.
      const touch = window.matchMedia('(pointer: coarse)').matches;
      if (touch && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          setBackupNote('Backup handed over.');
        } catch (err) {
          if ((err as DOMException).name !== 'AbortError') throw err;
        }
        return;
      }

      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setBackupNote(`Saved as ${name}.`);
    } catch {
      setBackupNote('The backup could not be made.');
    }
  }

  async function onFileChosen(file: File | undefined) {
    if (fileInput.current) fileInput.current.value = '';
    if (!file) return;
    setBackupNote('');
    setPending(null);
    let text: string;
    try {
      text = await file.text();
    } catch {
      setBackupNote('This file cannot be read.');
      return;
    }
    const parsed = parseBackup(text);
    if (!parsed.ok) {
      setBackupNote(parsed.error);
      return;
    }
    setPending({ data: parsed.data, exportedAt: parsed.exportedAt });
  }

  async function onConfirmImport() {
    if (!pending) return;
    try {
      await replaceAll(pending.data);
      requestPersistence();
      await onChanged();
      setForm(toForm(pending.data.settings));
      setErrors({});
      setSaveNote('');
      setBackupNote('Restored from backup.');
    } catch {
      setBackupNote('The backup could not be restored. Nothing was changed.');
    }
    setPending(null);
  }

  const field = (name: SettingsField, label: string, unit: string) => (
    <label className="field">
      <span className="label">{label}</span>
      <span className="input-row">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          value={form[name]}
          onChange={set(name)}
          aria-invalid={errors[name] ? true : undefined}
          aria-describedby={errors[name] ? `${name}-error` : undefined}
        />
        <span className="unit">{unit}</span>
      </span>
      {errors[name] && (
        <span className="error" id={`${name}-error`}>
          {errors[name]}
        </span>
      )}
    </label>
  );

  const days = pending?.data.days.length ?? 0;

  return (
    <div className="stack">
      <h1 className="title">Settings</h1>

      <form className="stack" onSubmit={onSave} noValidate>
        <section className="group">
          <h2>The measure</h2>
          <p className="hint">Yours to set, yours to change. Past days keep the measure they were judged by.</p>
          {field('calorieTarget', 'Calories each day', 'kcal')}
          {field('proteinTarget', 'Protein each day', 'g')}
        </section>

        <section className="group">
          <h2>The band</h2>
          <p className="hint">A day holds when it lands between the floor and the brim.</p>
          <div className="pair">
            {field('bandLow', 'Floor', '%')}
            {field('bandHigh', 'Brim', '%')}
          </div>
        </section>

        <section className="group">
          <h2>The hours</h2>
          <div className="pair">
            <label className="field">
              <span className="label">Kitchen closes</span>
              <input
                type="time"
                value={form.checkpointTime}
                onChange={set('checkpointTime')}
                aria-invalid={errors.checkpointTime ? true : undefined}
              />
              {errors.checkpointTime && <span className="error">{errors.checkpointTime}</span>}
            </label>
            <label className="field">
              <span className="label">Week begins</span>
              <select value={form.weekStart} onChange={set('weekStart')}>
                {WEEKDAYS.map((day, i) => (
                  <option key={day} value={i}>
                    {day}
                  </option>
                ))}
              </select>
              {errors.weekStart && <span className="error">{errors.weekStart}</span>}
            </label>
          </div>
        </section>

        <div className="dock">
          <button className="button primary" type="submit">
            Keep these
          </button>
        </div>
        <p className="note" role="status">
          {saveNote}
        </p>
      </form>

      <section className="group">
        <h2>Sound</h2>
        <p className="hint">
          Made by the app itself, softly. Both stay silent until you wake them, and the phone’s
          silent switch hushes them.
        </p>
        <Switch
          label="Stings"
          detail="At the pledge, the closed kitchen, each verdict, a felled boss, a level, and a temptation held."
          on={sounds.stings}
          onChange={toggleSound('stings')}
        />
        <Switch
          label="Drone"
          detail="A low hum while the app is open, closer in the cell. It stops when you leave."
          on={sounds.drone}
          onChange={toggleSound('drone')}
        />
      </section>

      <section className="group">
        <h2>Backup</h2>
        <p className="hint">
          Everything lives on this device alone. Carry a copy somewhere safe now and then.
        </p>
        <div className="pair">
          <button className="button" type="button" onClick={onExport}>
            Export
          </button>
          <button className="button" type="button" onClick={() => fileInput.current?.click()}>
            Import
          </button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => void onFileChosen(e.target.files?.[0])}
        />
        {pending && (
          <div className="confirm" role="alertdialog" aria-label="Restore from backup">
            <p>
              This backup holds {days} {days === 1 ? 'day' : 'days'}
              {pending.exportedAt &&
                `, made ${new Date(pending.exportedAt).toLocaleDateString('en-GB', { dateStyle: 'long' })}`}
              . Restoring it replaces everything kept here.
            </p>
            <div className="pair">
              <button className="button danger" type="button" onClick={onConfirmImport}>
                Replace all
              </button>
              <button className="button" type="button" onClick={() => setPending(null)}>
                Leave it
              </button>
            </div>
          </div>
        )}
        <p className="note" role="status">
          {backupNote}
        </p>
      </section>
    </div>
  );
}

function Switch({ label, detail, on, onChange }: { label: string; detail: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch-track" aria-hidden="true" />
      <span className="switch-text">
        <span>{label}</span>
        <span className="hint">{detail}</span>
      </span>
    </label>
  );
}
