import { artUrl } from './art';

// Ealdred, crazed cleric of the Measure, pressed to the bars of the next cell.
// One picture is shown: public/art/ealdred.webp if it exists, otherwise the
// painting below. Original art. `talk` changes whenever he speaks, which
// restarts the jaw (painting) or stirs the candlelight (image).

export function Ealdred({ talk }: { talk: number }) {
  const url = artUrl('ealdred');
  const label = 'Ealdred, in the next cell, clutching the bars';
  if (url) {
    return (
      <div className="ealdred ealdred-image" role="img" aria-label={label}>
        <img src={url} alt="" decoding="async" />
        <span key={talk} className="ealdred-stir" aria-hidden="true" />
      </div>
    );
  }
  return (
    <svg className="ealdred" viewBox="0 0 640 520" role="img" aria-label={label}>
      <defs>
        <filter id="ea-blur1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2" /></filter>
        <filter id="ea-blur3" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3" /></filter>
        <filter id="ea-blur8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8" /></filter>
        <filter id="ea-blur24" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="24" /></filter>
        <filter id="ea-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="10" />
        </filter>
        <filter id="ea-wisp" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="2" />
          <feDisplacementMap in="SourceGraphic" scale="14" />
        </filter>
        <filter id="ea-stone" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04 0.07" numOctaves="4" seed="13" />
          <feColorMatrix values="0 0 0 0 0.62  0 0 0 0 0.55  0 0 0 0 0.46  1.5 1.5 1.5 0 -1.6" />
        </filter>
        <filter id="ea-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1" numOctaves="2" seed="5" />
          <feColorMatrix values="0 0 0 0 0.9  0 0 0 0 0.82  0 0 0 0 0.7  0 0 0 1.6 -0.85" />
        </filter>
        <filter id="ea-strokes" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.02 0.06" numOctaves="3" seed="9" />
          <feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.42  0 0 0 0 0.34  0.9 0.9 0.9 0 -0.95" />
        </filter>

        <radialGradient id="ea-wall" cx="80%" cy="86%" r="95%">
          <stop offset="0%" stopColor="#3e2c1c" />
          <stop offset="40%" stopColor="#1d1610" />
          <stop offset="100%" stopColor="#090706" />
        </radialGradient>
        <radialGradient id="ea-candle" cx="82%" cy="84%" r="60%">
          <stop offset="0%" stopColor="#d0702f" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#b4532a" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#b4532a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ea-vignette" cx="54%" cy="46%" r="75%">
          <stop offset="45%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.8" />
        </radialGradient>
        <linearGradient id="ea-iron" x1="0" x2="1">
          <stop offset="0%" stopColor="#0e0c0a" />
          <stop offset="30%" stopColor="#262220" />
          <stop offset="66%" stopColor="#5f574b" />
          <stop offset="82%" stopColor="#2b2622" />
          <stop offset="100%" stopColor="#12100d" />
        </linearGradient>
        <linearGradient id="ea-rail" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#484239" />
          <stop offset="45%" stopColor="#221f1b" />
          <stop offset="100%" stopColor="#0c0a09" />
        </linearGradient>
        <linearGradient id="ea-skin" x1="0" x2="1">
          <stop offset="0%" stopColor="#4a352a" />
          <stop offset="40%" stopColor="#a58468" />
          <stop offset="72%" stopColor="#d9b997" />
          <stop offset="100%" stopColor="#e4c6a2" />
        </linearGradient>
        <linearGradient id="ea-robe" x1="0" x2="1">
          <stop offset="0%" stopColor="#120e0b" />
          <stop offset="55%" stopColor="#3a2c20" />
          <stop offset="100%" stopColor="#5e4530" />
        </linearGradient>
        <linearGradient id="ea-hand" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#d6b592" />
          <stop offset="100%" stopColor="#8a6a52" />
        </linearGradient>
        <clipPath id="ea-head">
          <path d="M320 128c-40 0-58 32-57 70 1 30 8 54 22 74 12 16 24 22 35 22s23-6 35-22c14-20 21-44 22-74 1-38-17-70-57-70z" />
        </clipPath>
      </defs>

      {/* The next cell: damp stone, one candle low on the right */}
      <rect width="640" height="520" fill="url(#ea-wall)" />
      <rect width="640" height="520" filter="url(#ea-stone)" opacity="0.16" />
      <g stroke="#050403" strokeWidth="4" fill="none" opacity="0.8" filter="url(#ea-rough)">
        <path d="M0 84h640M0 176h640M0 268h640M0 360h640M0 448h640" />
        <path d="M120 0v84M330 0v84M540 0v84M40 84v92M250 84v92M470 84v92M160 176v92M400 176v92M600 176v92M80 268v92M300 268v92M520 268v92M200 360v88M440 360v88" />
      </g>
      <g stroke="#6b5238" strokeWidth="1.5" fill="none" opacity="0.22" filter="url(#ea-rough)">
        <path d="M0 88h640M0 180h640M0 272h640M0 364h640" />
      </g>
      <rect className="cell-light" width="640" height="520" fill="url(#ea-candle)" />
      <rect y="470" width="640" height="50" fill="#060504" />
      <ellipse cx="530" cy="474" rx="120" ry="10" fill="#6b4a2e" opacity="0.4" filter="url(#ea-blur8)" />

      <g className="candle" transform="translate(528 440)">
        <ellipse cx="0" cy="-24" rx="26" ry="30" fill="#e89a45" opacity="0.3" filter="url(#ea-blur8)" />
        <path d="M-8 0h16v34h-16z" fill="#cfc3a6" />
        <path d="M2 0h6v34h-6z" fill="#7a6f58" opacity="0.6" />
        <path d="M-8 0q-3 8 0 12" stroke="#e6dcc2" strokeWidth="2.5" fill="none" />
        <path d="M0 0v-6" stroke="#1a1410" strokeWidth="1.6" />
        <g className="candle-flame">
          <path d="M0 -34c7 10 9 16 9 20a9 9 0 0 1-18 0c0-4 2-10 9-20z" fill="#e08a36" />
          <path d="M0 -24c4 6 5 9 5 11a5 5 0 0 1-10 0c0-2 1-5 5-11z" fill="#f8e3a8" />
        </g>
      </g>

      {/* Ealdred */}
      <g className="ealdred-body">
        {/* Robe, coarse wool, lit from the candle side */}
        <g filter="url(#ea-rough)">
          <path d="M196 540c8-96 22-170 44-216 50-26 110-26 160 0 22 46 36 120 44 216z" fill="url(#ea-robe)" />
        </g>
        <g filter="url(#ea-blur8)" fill="none" strokeLinecap="round">
          <path d="M270 360c-10 50-16 100-18 160" stroke="#050403" strokeWidth="20" opacity="0.6" />
          <path d="M330 390c0 40 2 80 6 130" stroke="#0a0705" strokeWidth="14" opacity="0.55" />
          <path d="M392 340c18 50 28 110 34 180" stroke="#8a6444" strokeWidth="9" opacity="0.5" />
          <path d="M362 380c6 40 10 90 12 140" stroke="#6b4e35" strokeWidth="6" opacity="0.4" />
        </g>
        {/* Cowl at the throat, and the sigil of the Measure: a bowl in a ring */}
        <path d="M262 318q58 44 116 0l8 26q-66 46-132 0z" fill="#1a130e" />
        <path d="M262 318q58 44 116 0" stroke="#7a5a3e" strokeWidth="2.5" fill="none" opacity="0.6" filter="url(#ea-blur1)" />
        <path d="M304 346l16 44 16-44" stroke="#544a3e" strokeWidth="2" fill="none" />
        <circle cx="320" cy="408" r="20" fill="#0d0a08" opacity="0.6" filter="url(#ea-blur3)" />
        <circle cx="320" cy="406" r="18" fill="none" stroke="#8d877b" strokeWidth="4" />
        <path d="M307 402h26c0 10-6 15-13 15s-13-5-13-15z" fill="#8d877b" />
        <path d="M306 396q8-6 16-5" stroke="#d9d2c2" strokeWidth="1.2" fill="none" opacity="0.7" />
        {/* Rope belt */}
        <path d="M252 468q68 16 136 0" stroke="#8a7350" strokeWidth="7" fill="none" strokeLinecap="round" />
        <path d="M252 468q68 16 136 0" stroke="#3a2e1c" strokeWidth="7" fill="none" strokeDasharray="2 7" opacity="0.7" />

        {/* Sleeves, raised to the bars */}
        <g filter="url(#ea-rough)">
          <path d="M252 336c-22-18-34-50-30-82l40 4c2 24 10 44 26 60z" fill="#241b14" />
          <path d="M388 336c22-18 34-50 30-82l-40 4c-2 24-10 44-26 60z" fill="#4e3a29" />
        </g>
        <path d="M410 262c2 26-8 50-24 66" stroke="#9a7450" strokeWidth="5" fill="none" opacity="0.5" filter="url(#ea-blur3)" />

        {/* Head */}
        <g className="ealdred-head">
          {/* Wild white hair, in wisps */}
          <g filter="url(#ea-wisp)">
            <path d="M262 214c-34-10-44-44-26-66-14-22 0-52 26-52 4-24 34-34 52-18 14-14 42-12 52 6 26-6 48 16 40 40 22 12 24 44 2 58 8 22-8 42-30 40z" fill="#8f897d" />
          </g>
          <path d="M300 104c8-12 28-14 38-4 14-8 32-4 38 10 20 0 32 16 26 32 14 12 14 30 2 42-10-36-36-66-104-80z" fill="#e6dfce" opacity="0.75" filter="url(#ea-blur8)" />
          <path d="M240 150c-12 20-6 46 18 58-8-22-8-44 2-64z" fill="#2a2420" opacity="0.6" filter="url(#ea-blur8)" />
          <g stroke="#f1ebdc" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.75" filter="url(#ea-wisp)">
            <path d="M372 112q28 4 34 34M384 150q22 14 16 44M350 100q20-6 36 8M400 176q16 16 6 36" />
            <path d="M262 130q-22 10-20 38M248 172q-12 18-2 36M280 104q-18-2-28 14" stroke="#a9a294" />
          </g>

          {/* Ears */}
          <ellipse cx="262" cy="206" rx="9" ry="17" fill="#5a4234" />
          <ellipse cx="378" cy="206" rx="9" ry="17" fill="#c9a686" />
          <path d="M378 196q5 8 0 20" stroke="#8a6650" strokeWidth="2" fill="none" />

          <g clipPath="url(#ea-head)">
            <rect x="255" y="120" width="130" height="180" fill="url(#ea-skin)" />
            {/* Shadow on the side away from the candle, and under the brow */}
            <g filter="url(#ea-blur8)">
              <ellipse cx="266" cy="214" rx="24" ry="84" fill="#170e0a" opacity="0.85" />
              <ellipse cx="320" cy="282" rx="52" ry="18" fill="#1c120d" opacity="0.6" />
            </g>
            {/* Tonsure: the bald crown of his order, catching the light */}
            <ellipse cx="334" cy="140" rx="34" ry="14" fill="#f0d5b2" opacity="0.6" filter="url(#ea-blur8)" />
            <g filter="url(#ea-blur3)">
              {/* Deep sockets, gaunt cheeks, the creases of a long vigil */}
              <ellipse cx="297" cy="197" rx="19" ry="14" fill="#2a1710" opacity="0.8" />
              <ellipse cx="346" cy="195" rx="21" ry="16" fill="#553628" opacity="0.7" />
              <path d="M324 190c4 16 10 30 10 42-6 5-12 4-16 3z" fill="#6e4a38" opacity="0.6" />
              <path d="M278 226q4 26 20 40q-4-22-6-42z" fill="#1c100b" opacity="0.75" />
              <path d="M366 224q-2 28-18 42q2-22 4-44z" fill="#7a523d" opacity="0.6" />
              <ellipse cx="322" cy="240" rx="13" ry="4" fill="#2a1711" opacity="0.6" />
            </g>
            <g stroke="#5a3a2b" strokeWidth="1.4" fill="none" opacity="0.7" strokeLinecap="round">
              <path d="M292 160q28-8 58 0M288 170q32-9 66 0M300 150q20-5 42 0" />
              <path d="M372 190q5 6 3 14M370 186q8 6 8 14M274 192q-4 6-2 12" />
              <path d="M330 212q10 2 14 10M312 213q-8 3-10 10" />
            </g>
            <g filter="url(#ea-blur3)">
              <ellipse cx="356" cy="222" rx="10" ry="8" fill="#f5dab6" opacity="0.6" />
              <ellipse cx="350" cy="172" rx="16" ry="6" fill="#f5dab6" opacity="0.5" />
              <path d="M323 186c1 14 2 26 4 38" stroke="#f3d6b0" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.6" />
              <ellipse cx="326" cy="228" rx="6" ry="5" fill="#f7dfbd" opacity="0.7" />
            </g>
          </g>

          {/* Beard and moustache, wiry */}
          <g filter="url(#ea-wisp)">
            <path d="M274 238c0 48 20 86 46 92 26-6 46-44 46-92-10 16-26 24-46 24s-36-8-46-24z" fill="#8c867a" />

            <path d="M296 246c8-8 18-9 24-4 6-5 16-4 24 4-6 8-16 9-24 5-8 4-18 3-24-5z" fill="#b9b2a3" />
          </g>
          <path d="M326 266c16-2 30-10 38-22-2 40-16 70-38 80 6-18 6-38 0-58z" fill="#e6dfce" opacity="0.7" filter="url(#ea-blur8)" />
          <path d="M276 244c2 36 14 64 34 78-10-22-14-46-14-66z" fill="#2a2420" opacity="0.5" filter="url(#ea-blur8)" />
          <g stroke="#f1ebdc" strokeWidth="1.3" fill="none" strokeLinecap="round" opacity="0.7">
            <path d="M336 300q2 14-8 26M350 284q-2 18-14 32M360 262q0 16-8 30M316 276q0 26 6 50" />
            <path d="M330 268q4 30-6 58M344 264q4 28-10 54M356 254q2 26-14 50M322 252q10-6 20 0" />
            <path d="M304 266q-2 28 10 54M290 256q-2 24 12 48" stroke="#5c574e" />
          </g>

          {/* Brows, wild and white */}
          <g filter="url(#ea-wisp)" fill="none" strokeLinecap="round">
            <path d="M276 184l36 6" stroke="#b7b0a1" strokeWidth="7" />
            <path d="M328 186l44-18" stroke="#efe9da" strokeWidth="8" />
          </g>

          {/* Eyes: one wider than the other, the candle in both */}
          <g className="ealdred-eyes">
            <ellipse cx="297" cy="198" rx="12.5" ry="10.5" fill="#b3a593" />
            <ellipse cx="346" cy="195" rx="16" ry="14.5" fill="#ece2cf" />
            <path d="M284 196q13-12 26 0" stroke="#1c0f0a" strokeWidth="2.4" fill="none" />
            <path d="M329 191q17-15 34 0" stroke="#2a1710" strokeWidth="2.6" fill="none" />
            <path d="M286 204q11 7 22 0M332 204q14 9 28 0" stroke="#8a5a48" strokeWidth="1.4" fill="none" opacity="0.8" />
            <g className="pupil">
              <circle cx="298.5" cy="198.5" r="6" fill="#4d5a52" />
              <circle cx="298.5" cy="198.5" r="2.8" fill="#070403" />
              <circle cx="300.8" cy="196.2" r="1.5" fill="#f4c27a" />
            </g>
            <g className="pupil">
              <circle cx="348" cy="196" r="7" fill="#5e6d63" />
              <circle cx="348" cy="196" r="3.3" fill="#070403" />
              <circle cx="350.8" cy="193.2" r="1.9" fill="#f8cf8a" />
            </g>
            <g stroke="#a04a3a" strokeWidth="0.7" fill="none" opacity="0.7">
              <path d="M333 198q5 1 7-1M360 199q-4 2-6 0M287 200q3 1 5 0" />
            </g>
          </g>

          {/* Nostrils */}
          <g fill="#20100b" filter="url(#ea-blur1)">
            <ellipse cx="314" cy="234" rx="4" ry="2.3" transform="rotate(-10 314 234)" />
            <ellipse cx="331" cy="234.5" rx="4.2" ry="2.4" transform="rotate(12 331 234.5)" />
          </g>

          {/* Mouth, in the beard */}
          <g key={talk} className="ealdred-jaw">
            <ellipse cx="320" cy="258" rx="16" ry="9" fill="#1c0c09" />
            <path d="M307 254.5q13-5 26 0v3q-13 3-26 0z" fill="#d8cdb6" />
            <ellipse cx="320" cy="263" rx="9" ry="3.5" fill="#6e2f28" opacity="0.8" />
          </g>
        </g>
      </g>

      {/* The bars between your cell and his */}
      <g>
        {[48, 144, 240, 400, 496, 592].map((x) => (
          <g key={x}>
            <rect x={x - 6} y="0" width="26" height="520" fill="#000" opacity="0.35" filter="url(#ea-blur3)" />
            <rect x={x - 11} y="0" width="22" height="520" fill="url(#ea-iron)" />
          </g>
        ))}
        <rect x="0" y="54" width="640" height="20" fill="url(#ea-rail)" />
        <rect x="0" y="462" width="640" height="20" fill="url(#ea-rail)" />
        <rect width="640" height="520" filter="url(#ea-stone)" opacity="0.25" style={{ mixBlendMode: 'multiply' }} />
      </g>

      {/* His hands around the bars: knuckles to the light, fingers wrapped */}
      {[240, 400].map((x) => (
        <g key={x}>
          <rect x={x - 19} y="236" width="40" height="60" rx="12" fill="#000" opacity="0.55" filter="url(#ea-blur3)" />
          <path
            d={`M${x - 17} 244q0-10 10-11l14 0q10 1 10 11l0 40q0 10-9 11l-16 0q-9-1-9-11z`}
            fill={x === 240 ? '#7d5f4a' : 'url(#ea-hand)'}
          />
          <g filter="url(#ea-blur1)">
            {[0, 1, 2].map((i) => (
              <path key={i} d={`M${x - 17} ${248 + i * 13}q17 4 34 0`} stroke="#3a241a" strokeWidth="2.4" fill="none" opacity="0.75" />
            ))}
            {[0, 1, 2, 3].map((i) => (
              <ellipse key={i} cx={x + 3} cy={240.5 + i * 13} rx="9" ry="2.6" fill="#f1d6b2" opacity={x === 240 ? 0.18 : 0.45} />
            ))}
            <path d={`M${x - 17} 244v40`} stroke="#2a1911" strokeWidth="5" opacity="0.6" />
          </g>
          <g stroke="#4a3023" strokeWidth="0.9" fill="none" opacity="0.6">
            <path d={`M${x - 4} 237v5M${x + 6} 250v5M${x - 2} 263v5M${x + 5} 276v5`} />
          </g>
        </g>
      ))}

      <rect width="640" height="520" fill="url(#ea-vignette)" />
      <rect width="640" height="520" filter="url(#ea-strokes)" opacity="0.4" style={{ mixBlendMode: 'soft-light' }} />
      <rect width="640" height="520" filter="url(#ea-grain)" opacity="0.2" style={{ mixBlendMode: 'overlay' }} />
    </svg>
  );
}
