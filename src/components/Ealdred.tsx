// Ealdred, crazed cleric of the Measure, pressed to the bars of the next cell.
// Original art: SVG shapes, animated with CSS. `talk` changes whenever he
// speaks, which restarts the jaw.

export function Ealdred({ talk }: { talk: number }) {
  return (
    <svg className="ealdred" viewBox="0 0 320 260" role="img" aria-label="Ealdred, in the next cell, clutching the bars">
      <defs>
        <radialGradient id="cell-candle" cx="78%" cy="88%" r="70%">
          <stop offset="0%" stopColor="#b4532a" stopOpacity="0.32" />
          <stop offset="60%" stopColor="#b4532a" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cell-iron" x1="0" x2="1">
          <stop offset="0%" stopColor="#1c1916" />
          <stop offset="45%" stopColor="#5d5952" />
          <stop offset="100%" stopColor="#24201c" />
        </linearGradient>
        <radialGradient id="ealdred-face" cx="45%" cy="40%" r="70%">
          <stop offset="0%" stopColor="#c7b49c" />
          <stop offset="100%" stopColor="#8a755f" />
        </radialGradient>
      </defs>

      {/* The next cell: stone, damp, one candle */}
      <rect width="320" height="260" fill="#12100e" />
      <g stroke="#1e1b18" strokeWidth="2" fill="none">
        <path d="M0 40h320M0 85h320M0 130h320M0 175h320M0 220h320" />
        <path d="M60 0v40M170 0v40M270 0v40M20 40v45M120 40v45M230 40v45M80 85v45M200 85v45M300 85v45M40 130v45M150 130v45M260 130v45M100 175v45M220 175v45M30 220v40M180 220v40M290 220v40" />
      </g>
      <rect className="cell-light" width="320" height="260" fill="url(#cell-candle)" />
      <rect y="238" width="320" height="22" fill="#0c0a09" />

      <g className="candle" transform="translate(262 222)">
        <rect x="-4" y="0" width="8" height="18" rx="1" fill="#b7ad97" />
        <path className="candle-flame" d="M0 -14c4 6 5 9 5 11a5 5 0 0 1-10 0c0-2 1-5 5-11z" fill="#d08a3a" />
      </g>

      {/* Ealdred */}
      <g className="ealdred-body">
        {/* Robe */}
        <path d="M104 262l16-108q40-18 80 0l16 108z" fill="#3a2f25" stroke="#2a221b" strokeWidth="2" />
        <path d="M128 156q32 20 64 0" stroke="#2a221b" strokeWidth="6" fill="none" />
        <path d="M138 226h44" stroke="#6b5a40" strokeWidth="4" strokeLinecap="round" />
        <path d="M150 226l-6 24M170 226l5 22" stroke="#6b5a40" strokeWidth="3" strokeLinecap="round" />
        {/* The sigil of the Measure: a bowl in a ring */}
        <path d="M152 160l8 22 8-22" stroke="#4a443d" strokeWidth="1.5" fill="none" />
        <circle cx="160" cy="192" r="10" fill="none" stroke="#7d786f" strokeWidth="2.5" />
        <path d="M153 190h14c0 5-3 8-7 8s-7-3-7-8z" fill="#7d786f" />

        {/* Arms up to the bars */}
        <path d="M128 160l-8-36" stroke="#3a2f25" strokeWidth="16" strokeLinecap="round" />
        <path d="M192 160l8-36" stroke="#3a2f25" strokeWidth="16" strokeLinecap="round" />

        {/* Head */}
        <g className="ealdred-head">
          {/* Wild hair */}
          <path
            d="M126 96c-10-8-8-20-2-26-8-4-4-16 4-18-2-10 8-18 16-14 2-10 14-14 20-6 6-8 20-6 22 4 10-2 18 8 14 16 10 2 12 14 4 20 8 6 6 18-4 22 2 8-4 14-10 12"
            fill="#c9c3b6"
            stroke="#8f8a80"
            strokeWidth="1.5"
          />
          <ellipse cx="133" cy="104" rx="5" ry="8" fill="#8a755f" />
          <ellipse cx="187" cy="104" rx="5" ry="8" fill="#8a755f" />
          <ellipse cx="160" cy="102" rx="26" ry="32" fill="url(#ealdred-face)" />
          {/* Bald crown, the tonsure of his order */}
          <path d="M140 80q20-14 40 0q-20-6-40 0z" fill="#d3c2ab" />
          {/* Beard */}
          <path
            d="M137 112c2 22 12 34 23 36 11-2 21-14 23-36-6 10-14 14-23 14s-17-4-23-14z"
            fill="#b5afa3"
            stroke="#8f8a80"
            strokeWidth="1"
          />
          {/* Brows, wild */}
          <path d="M140 84l16 4" stroke="#e2ddd2" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M164 86l20-8" stroke="#e2ddd2" strokeWidth="3.5" strokeLinecap="round" />
          {/* Eyes: one wider than the other */}
          <g className="ealdred-eyes">
            <circle cx="149" cy="96" r="6.5" fill="#e9e3d6" />
            <circle cx="172" cy="94" r="9" fill="#e9e3d6" />
            <circle className="pupil" cx="150" cy="96.5" r="2.6" fill="#1a1512" />
            <circle className="pupil" cx="173.5" cy="95" r="3.2" fill="#1a1512" />
            <circle cx="151" cy="95.5" r="0.9" fill="#d08a3a" />
            <circle cx="174.6" cy="93.8" r="1.1" fill="#d08a3a" />
          </g>
          <path d="M160 98l-3 12h6" stroke="#7a6552" strokeWidth="1.6" fill="none" strokeLinejoin="round" />
          {/* Mouth */}
          <g key={talk} className="ealdred-jaw">
            <ellipse cx="160" cy="121" rx="9" ry="5" fill="#2a1712" />
            <rect x="154" y="116.5" width="12" height="2.6" rx="1" fill="#e2ddd2" />
          </g>
        </g>
      </g>

      {/* The bars between your cell and his */}
      <g fill="url(#cell-iron)">
        {[24, 72, 120, 192, 240, 288].map((x) => (
          <rect key={x} x={x - 5} y="0" width="10" height="260" />
        ))}
        <rect x="0" y="28" width="320" height="9" />
        <rect x="0" y="232" width="320" height="9" />
      </g>

      {/* His hands around the bars */}
      <g fill="#b39e86" stroke="#7a6552" strokeWidth="1">
        <path d="M108 118q12-6 24 0v16q-12 6-24 0z" />
        <path d="M180 118q12-6 24 0v16q-12 6-24 0z" />
      </g>
      <g stroke="#7a6552" strokeWidth="1" fill="none">
        <path d="M110 123h20M110 128h20M182 123h20M182 128h20" />
      </g>
    </svg>
  );
}
