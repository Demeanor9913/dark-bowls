import type { Settings } from '../data/types';

const kcal = (n: number) => n.toLocaleString('en-GB');

function Bowl({ lit }: { lit: boolean }) {
  return (
    <svg className="bowl" viewBox="0 0 240 180" role="img" aria-label="The Bowl">
      {lit && (
        <g className="ember">
          <path d="M120 22c13 18 20 30 20 42a20 20 0 0 1-40 0c0-12 7-24 20-42z" fill="var(--ember)" />
          <path d="M120 46c6 8 9 14 9 19a9 9 0 0 1-18 0c0-5 3-11 9-19z" fill="var(--gold)" />
        </g>
      )}
      <path
        d="M40 82h160c0 44-32 74-80 74s-80-30-80-74z"
        fill="var(--surface)"
        stroke="var(--ash)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M32 82h176" stroke={lit ? 'var(--gold)' : 'var(--ash-dim)'} strokeWidth="4" strokeLinecap="round" />
      <path
        d="M96 156h48l7 12H89z"
        fill="var(--surface)"
        stroke="var(--ash)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Hearth({ settings }: { settings: Settings | null }) {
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

  const floor = Math.round((settings.calorieTarget * settings.bandLow) / 100);
  const brim = Math.round((settings.calorieTarget * settings.bandHigh) / 100);

  return (
    <div className="stack hearth">
      <h1 className="title">Dark Bowls</h1>
      <Bowl lit />
      <dl className="measure">
        <div>
          <dt>The measure</dt>
          <dd>
            {kcal(settings.calorieTarget)} <small>kcal</small>
          </dd>
        </div>
        <div>
          <dt>Held between</dt>
          <dd>
            {kcal(floor)} – {kcal(brim)}
          </dd>
        </div>
        <div>
          <dt>Protein</dt>
          <dd>
            {kcal(settings.proteinTarget)} <small>g</small>
          </dd>
        </div>
        <div>
          <dt>Kitchen closes</dt>
          <dd>{settings.checkpointTime}</dd>
        </div>
      </dl>
      <button className="button primary" disabled>
        The hearth waits
      </button>
      <p className="hint">The measure is set. The pledge arrives with the next build.</p>
    </div>
  );
}
