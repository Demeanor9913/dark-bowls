import { useEffect, useRef, useState } from 'react';
import type { Verdict } from '../game/rules';
import { bannerFor } from '../game/words';
import { playBanner } from '../sound/engine';
import { BANNER_OUT_MS, reducedMotion } from '../ui/motion';

/** The full-screen verdict. Fades in slowly; a tap anywhere fades it away to the hearth. */
export function Banner({ verdict, onClose }: { verdict: Verdict; onClose: () => void }) {
  const text = bannerFor(verdict);
  const ref = useRef<HTMLButtonElement>(null);
  const played = useRef(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    ref.current?.focus();
    // Once, even when React runs effects twice in development.
    if (played.current) return;
    played.current = true;
    playBanner(verdict);
  }, [verdict]);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(onClose, reducedMotion() ? 0 : BANNER_OUT_MS);
    return () => window.clearTimeout(timer);
  }, [leaving, onClose]);

  return (
    <button
      ref={ref}
      type="button"
      className={`banner banner-${verdict.outcome}${verdict.boss?.beaten ? ' banner-boss' : ''}${leaving ? ' leaving' : ''}`}
      onClick={() => setLeaving(true)}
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
