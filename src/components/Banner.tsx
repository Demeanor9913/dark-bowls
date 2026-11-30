import { useEffect, useRef } from 'react';
import type { Verdict } from '../game/rules';
import { bannerFor } from '../game/words';

/** The full-screen verdict. Fades in slowly; a tap anywhere returns to the hearth. */
export function Banner({ verdict, onClose }: { verdict: Verdict; onClose: () => void }) {
  const text = bannerFor(verdict);
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      className={`banner banner-${verdict.outcome}`}
      onClick={onClose}
      aria-label={`${text.title}. ${[...text.lines, ...text.soulLines].join(' ')} Tap to return.`}
    >
      <span className="banner-rule" aria-hidden="true" />
      <span className="banner-title">{text.title}</span>
      <span className="banner-rule" aria-hidden="true" />
      <span className="banner-lines">
        {text.lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
      <span className="banner-souls">
        {text.soulLines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
      <span className="banner-hint">Touch to rise</span>
    </button>
  );
}
