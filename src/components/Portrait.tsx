import type { GearId } from '../game/growth';

// The Bowl Bearer, as a hooded bust. Hollowing (0 to 5) drains the colour from
// the face, sinks the eyes and cheeks, cracks the skin, and at 5 leaves only an
// ember where the eyes were. Gear is drawn on as it is earned. Original art.

const mix = (from: string, to: string, t: number) => {
  const a = parseInt(from.slice(1), 16);
  const b = parseInt(to.slice(1), 16);
  const ch = (shift: number) =>
    Math.round(((a >> shift) & 255) + (((b >> shift) & 255) - ((a >> shift) & 255)) * t);
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
};

const step = (h: number, from: number) => Math.max(0, Math.min(1, (h - from + 1) / 2));

interface Props {
  hollowing: number;
  gear: GearId[];
}

export function Portrait({ hollowing, gear }: Props) {
  const h = Math.max(0, Math.min(5, hollowing));
  const t = h / 5;
  const skin = mix('#a88a70', '#57524b', t);
  const skinShade = mix('#7d6350', '#3a3632', t);
  const hair = mix('#3b2c22', '#7a756c', t);
  const has = (id: GearId) => gear.includes(id);
  const husk = h >= 5;

  return (
    <svg
      className="portrait"
      viewBox="0 0 200 240"
      role="img"
      aria-label={`The Bowl Bearer, hollowing ${h} of 5`}
    >
      <defs>
        <radialGradient id="portrait-glow" cx="50%" cy="45%" r="50%">
          <stop offset="0%" stopColor="#b4532a" stopOpacity={0.3 * (1 - t) + 0.06} />
          <stop offset="100%" stopColor="#b4532a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="portrait-face" cx="50%" cy="40%" r="65%">
          <stop offset="0%" stopColor={skin} />
          <stop offset="100%" stopColor={skinShade} />
        </radialGradient>
      </defs>

      <circle className="portrait-glow" cx="100" cy="110" r="96" fill="url(#portrait-glow)" />

      {/* Cloak and shoulders */}
      <path d="M8 240C18 192 50 176 100 172s82 20 92 68z" fill="#211d19" stroke="#2b2722" strokeWidth="2" />
      {has('mantle') && (
        <path
          d="M14 236C26 196 54 182 100 179s74 17 86 57"
          fill="none"
          stroke="#b4532a"
          strokeWidth="2.5"
          strokeDasharray="6 4"
          opacity="0.85"
        />
      )}

      {/* Hood */}
      <path d="M38 200C36 124 54 52 100 40c46 12 64 84 62 160z" fill="#2a2520" stroke="#3a352f" strokeWidth="2" />
      <ellipse cx="100" cy="110" rx="39" ry="52" fill="#0d0b0a" />

      {/* Neck and face */}
      <path d="M89 142h22l3 18q-14 6-28 0z" fill={skinShade} />
      <path d="M62 170q38 18 76 0l8 14q-46 22-92 0z" fill="#2a2520" stroke="#3a352f" strokeWidth="2" />
      <ellipse cx="100" cy="108" rx="29" ry="40" fill="url(#portrait-face)" />

      {/* Hair beneath the hood */}
      <path d="M71 92c4-18 16-28 29-28s25 10 29 28c-8-10-18-14-29-14s-21 4-29 14z" fill={hair} />

      {has('circlet') && (
        <g>
          <path d="M72 86c18-7 38-7 56 0" stroke="#5d5952" strokeWidth="4" fill="none" strokeLinecap="round" />
          <circle cx="100" cy="82" r="2.6" fill="#a88a4a" />
        </g>
      )}

      {/* Sunken sockets, deepening */}
      <ellipse cx="88" cy="101" rx="10" ry="6.5" fill="#000" opacity={0.12 + 0.14 * h} />
      <ellipse cx="112" cy="101" rx="10" ry="6.5" fill="#000" opacity={0.12 + 0.14 * h} />

      {/* Eyes: clear, then dimming, then gone to embers */}
      {!husk ? (
        <g opacity={1 - step(h, 4) * 0.5}>
          <ellipse cx="88" cy="101" rx="6" ry="3" fill={mix('#d6d0c2', '#6b665e', t)} />
          <ellipse cx="112" cy="101" rx="6" ry="3" fill={mix('#d6d0c2', '#6b665e', t)} />
          <circle cx="88" cy="101" r="2.4" fill="#1a1512" />
          <circle cx="112" cy="101" r="2.4" fill="#1a1512" />
          <circle cx="88.8" cy="100.2" r="0.8" fill="#a88a4a" opacity={1 - t} />
          <circle cx="112.8" cy="100.2" r="0.8" fill="#a88a4a" opacity={1 - t} />
        </g>
      ) : (
        <g className="portrait-embers">
          <circle cx="88" cy="101" r="1.6" fill="#b4532a" />
          <circle cx="112" cy="101" r="1.6" fill="#b4532a" />
        </g>
      )}

      {/* Brows, nose, mouth */}
      <path d="M80 92q8-4 15 0M105 92q7-4 15 0" stroke={skinShade} strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M100 104l-3 14 5 1" stroke={skinShade} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d={h >= 3 ? 'M92 130h16' : 'M92 129q8 3 16 0'}
        stroke={mix('#5a3f33', '#2b2722', t)}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />

      {/* Hollow cheeks */}
      <g stroke="#000" strokeWidth="3" fill="none" strokeLinecap="round" opacity={step(h, 2) * 0.45}>
        <path d="M78 110q3 12 9 17" />
        <path d="M122 110q-3 12-9 17" />
      </g>

      {/* Cracks in the skin */}
      <g stroke="#1a1714" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M84 76l4 7-3 6 4 6" opacity={step(h, 3)} />
        <path d="M117 115l-4 6 3 5-2 6" opacity={step(h, 3)} />
        <path d="M112 74l-2 6 3 4" opacity={step(h, 4)} />
        <path d="M76 120l5 4-1 6" opacity={step(h, 4)} />
        <path d="M96 138l2 5-3 4" opacity={step(h, 5)} />
      </g>

      {has('pauldron') && (
        <g>
          <path d="M18 222c2-26 18-42 44-46l14 26c-22 4-40 12-58 20z" fill="#3d3832" stroke="#8f8a80" strokeWidth="2" />
          <path d="M26 212c14-8 30-14 44-16M30 200c10-6 22-10 34-12" stroke="#a88a4a" strokeWidth="1.8" fill="none" />
        </g>
      )}

      {/* Chest gear */}
      {has('cord') && (
        <path
          d="M64 182c12 14 24 22 36 26s24 2 36-6"
          stroke="#8f8a80"
          strokeWidth="2"
          fill="none"
          strokeDasharray="1 5"
          strokeLinecap="round"
        />
      )}
      {has('charm') && (
        <g>
          <path d="M88 172l12 22 12-22" stroke="#5d5952" strokeWidth="1.5" fill="none" />
          <rect x="96" y="194" width="8" height="14" rx="1.5" fill="#d6d0c2" opacity="0.85" />
          <path d="M100 194v-4" stroke="#5d5952" strokeWidth="1.5" />
        </g>
      )}
      {has('sigil') && (
        <g transform="translate(100 222)">
          <path d="M-14 -4h28c0 9-6 15-14 15s-14-6-14-15z" fill="none" stroke="#a88a4a" strokeWidth="2.5" />
          <path d="M-17 -4h34" stroke="#a88a4a" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
