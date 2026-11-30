interface Props {
  id: string;
  label: string;
  unit: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoFocus?: boolean;
}

/** A whole-number field that brings up the phone's number pad. */
export function NumberField({ id, label, unit, value, onChange, error, autoFocus }: Props) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      <span className="input-row">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          enterKeyHint="done"
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <span className="unit">{unit}</span>
      </span>
      {error && (
        <span className="error" id={`${id}-error`}>
          {error}
        </span>
      )}
    </label>
  );
}

/** Reads a typed whole number; anything else is NaN so the rules refuse it. */
export const parseWhole = (text: string) => (/^\s*\d+\s*$/.test(text) ? Number(text) : NaN);
