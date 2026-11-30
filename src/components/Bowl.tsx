export function Bowl({ lit }: { lit: boolean }) {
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
