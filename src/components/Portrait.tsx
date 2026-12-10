import type { GearId } from '../game/growth';
import { artUrl } from './art';

// The Bowl Bearer. One portrait is shown: public/art/bearer.webp if it exists,
// otherwise the painting below. Hollowing (0 to 5) is laid over that one
// portrait: filters drain its colour and light, and a veil of shadow, ash and
// cracks closes in. Original art.

interface Props {
  hollowing: number;
  gear: GearId[];
}

const step = (h: number, from: number) => Math.max(0, Math.min(1, (h - from + 1) / 2));

export function Portrait({ hollowing, gear }: Props) {
  const h = Math.max(0, Math.min(5, hollowing));
  const t = h / 5;
  const url = artUrl('bearer');
  const filter = `grayscale(${(0.9 * t).toFixed(2)}) brightness(${(1 - 0.3 * t).toFixed(2)}) contrast(${(1 + 0.15 * t).toFixed(2)})`;

  return (
    <div className="portrait" role="img" aria-label={`The Bowl Bearer, hollowing ${h} of 5`}>
      <div className="portrait-art" style={{ filter }}>
        {url ? <img src={url} alt="" decoding="async" /> : <BearerPainting gear={gear} />}
      </div>
      <HollowVeil h={h} face={!url} />
    </div>
  );
}

/**
 * Hollowing, laid over the portrait. Everything here works on any picture;
 * the sunken sockets and ember eyes are only drawn over the painting, where
 * the face is known to be (`face`).
 */
function HollowVeil({ h, face }: { h: number; face: boolean }) {
  const t = h / 5;
  if (h === 0) return null;
  return (
    <svg className="portrait-veil" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="hv-vignette" cx="50%" cy="44%" r="72%">
          <stop offset={`${Math.round(52 - 30 * t)}%`} stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#030303" stopOpacity={0.35 + 0.6 * t} />
        </radialGradient>
        <filter id="hv-ash" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11" />
          <feColorMatrix values="0 0 0 0 0.72  0 0 0 0 0.7  0 0 0 0 0.66  0 0 0 2.4 -1.25" />
        </filter>
        <filter id="hv-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="5" />
          <feDisplacementMap in="SourceGraphic" scale="3" />
        </filter>
      </defs>

      {/* A grey pall, then the dark closing in from the edges */}
      <rect width="400" height="500" fill="#5c5a55" opacity={0.16 * t} />
      <rect width="400" height="500" fill="url(#hv-vignette)" />
      <rect width="400" height="500" filter="url(#hv-ash)" opacity={0.06 + 0.2 * t} />

      {face && (
        <g transform="translate(200 205) scale(1.24) translate(-200 -205)">
          {/* Sockets and cheeks sink */}
          <g fill="#050303" filter="url(#bp-blur5)">
            <ellipse cx="177" cy="220" rx="17" ry="11" opacity={0.16 * h} />
            <ellipse cx="223" cy="220" rx="17" ry="11" opacity={0.16 * h} />
            <path d="M158 244q6 26 22 38q-4-22-6-40z" opacity={step(h, 2) * 0.6} />
            <path d="M242 244q-6 26-22 38q4-22 6-40z" opacity={step(h, 2) * 0.6} />
          </g>
          {h >= 5 && (
            <g className="portrait-embers">
              <circle cx="177.5" cy="220" r="7" fill="#b4532a" opacity="0.35" filter="url(#bp-blur2)" />
              <circle cx="223.5" cy="220" r="7" fill="#b4532a" opacity="0.35" filter="url(#bp-blur2)" />
              <circle cx="177.5" cy="220" r="2.4" fill="#e8843f" />
              <circle cx="223.5" cy="220" r="2.4" fill="#e8843f" />
            </g>
          )}
        </g>
      )}

      {/* Cracks, as in old paint: first at the edges, then across */}
      <g stroke="#060504" fill="none" strokeLinecap="round" strokeLinejoin="round" filter="url(#hv-rough)">
        <g strokeWidth="1.6" opacity={step(h, 2) * 0.85}>
          <path d="M0 96l34 22 12 34-8 30 22 26" />
          <path d="M400 372l-40-18-14-30 10-28-26-22" />
          <path d="M46 152l26-6M352 354l-20 12" strokeWidth="1" />
        </g>
        <g strokeWidth="1.8" opacity={step(h, 3) * 0.9}>
          <path d="M268 0l-14 40 18 30-10 36 20 28-6 30" />
          <path d="M0 402l42-14 24 18 36-10 18 22" />
          <path d="M272 70l26 10M66 406l8 30" strokeWidth="1" />
        </g>
        <g strokeWidth="2" opacity={step(h, 4) * 0.9}>
          <path d="M128 0l10 44-16 30 14 34-6 40 18 30" />
          <path d="M400 150l-36 16-10 32-30 12-8 34" />
          <path d="M148 178l-12 34 10 30M316 244l-22 30 6 28" strokeWidth="1.3" />
        </g>
        <g strokeWidth="2.2" opacity={step(h, 5) * 0.95}>
          <path d="M212 500l-8-46 16-28-12-40 10-34" />
          <path d="M60 208l40 20 14 36 34 16" />
          <path d="M208 352l-18-30M340 60l-30 34 4 40" strokeWidth="1.4" />
        </g>
      </g>
    </svg>
  );
}

/** The painted bust: a hooded bearer by firelight, lit warm from the left. */
function BearerPainting({ gear }: { gear: GearId[] }) {
  const has = (id: GearId) => gear.includes(id);
  return (
    <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <filter id="bp-blur1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1" /></filter>
        <filter id="bp-blur2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2" /></filter>
        <filter id="bp-blur5" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5" /></filter>
        <filter id="bp-blur12" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="12" /></filter>
        <filter id="bp-blur30" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="30" /></filter>
        {/* Rough, brushed edges for cloth */}
        <filter id="bp-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="9" />
        </filter>
        {/* Long brush strokes and canvas grain, laid over everything */}
        <filter id="bp-strokes" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.018 0.07" numOctaves="3" seed="8" />
          <feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.42  0 0 0 0 0.34  0.9 0.9 0.9 0 -0.95" />
        </filter>
        <filter id="bp-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="3" />
          <feColorMatrix values="0 0 0 0 0.9  0 0 0 0 0.82  0 0 0 0 0.7  0 0 0 1.6 -0.85" />
        </filter>
        <filter id="bp-weave" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.5 0.09" numOctaves="2" seed="21" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.3 1.3 1.3 0 -1.25" />
        </filter>

        <radialGradient id="bp-ground" cx="24%" cy="46%" r="90%">
          <stop offset="0%" stopColor="#46301f" />
          <stop offset="38%" stopColor="#21170f" />
          <stop offset="100%" stopColor="#070605" />
        </radialGradient>
        <linearGradient id="bp-hood" x1="0" x2="1">
          <stop offset="0%" stopColor="#5e4530" />
          <stop offset="30%" stopColor="#3e2e21" />
          <stop offset="62%" stopColor="#211912" />
          <stop offset="100%" stopColor="#120e0a" />
        </linearGradient>
        <linearGradient id="bp-cloak" x1="0" x2="1" y1="0" y2="0.3">
          <stop offset="0%" stopColor="#4b3726" />
          <stop offset="35%" stopColor="#2a2018" />
          <stop offset="100%" stopColor="#0f0c09" />
        </linearGradient>
        <linearGradient id="bp-skin" x1="0" x2="1">
          <stop offset="0%" stopColor="#d6a67e" />
          <stop offset="34%" stopColor="#c08f6b" />
          <stop offset="58%" stopColor="#94684e" />
          <stop offset="100%" stopColor="#3f2a20" />
        </linearGradient>
        <radialGradient id="bp-iris" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#7c6040" />
          <stop offset="70%" stopColor="#4b3826" />
          <stop offset="100%" stopColor="#1a120c" />
        </radialGradient>
        <linearGradient id="bp-iron" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#9c968a" />
          <stop offset="50%" stopColor="#56514a" />
          <stop offset="100%" stopColor="#1f1c19" />
        </linearGradient>
        <linearGradient id="bp-gold" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#e2c078" />
          <stop offset="55%" stopColor="#a88a4a" />
          <stop offset="100%" stopColor="#5a4520" />
        </linearGradient>
        <clipPath id="bp-head">
          <path d="M200 136c-35 0-51 31-50 69 1 36 9 64 26 84 10 12 18 17 24 17s14-5 24-17c17-20 25-48 26-84 1-38-15-69-50-69z" />
        </clipPath>
        <clipPath id="bp-eye-l"><path d="M164 220.5c6-8 20-8.5 27 0-7 6-21 6-27 0z" /></clipPath>
        <clipPath id="bp-eye-r"><path d="M209 220.5c7-8.5 21-8 27 0-6 6-20 6-27 0z" /></clipPath>
      </defs>

      {/* Ground: a dark room, a fire somewhere to the left */}
      <rect width="400" height="500" fill="url(#bp-ground)" />
      <ellipse className="portrait-glow" cx="40" cy="250" rx="130" ry="190" fill="#b4532a" opacity="0.16" filter="url(#bp-blur30)" />
      <g filter="url(#bp-blur30)" opacity="0.5">
        <ellipse cx="330" cy="110" rx="90" ry="70" fill="#000" />
        <ellipse cx="120" cy="90" rx="60" ry="40" fill="#3a2a1c" />
      </g>

      {/* Cloak and shoulders */}
      <g filter="url(#bp-rough)">
        <path d="M-20 520C-6 418 58 360 150 340l100 0c92 20 156 78 170 180z" fill="url(#bp-cloak)" />
      </g>
      <g filter="url(#bp-blur5)" fill="none" strokeLinecap="round">
        <path d="M18 470C34 408 78 368 142 350" stroke="#7a573a" strokeWidth="9" opacity="0.55" />
        <path d="M58 500c8-52 30-92 62-118" stroke="#0a0806" strokeWidth="14" opacity="0.6" />
        <path d="M100 500c4-40 18-74 40-100" stroke="#5a412c" strokeWidth="7" opacity="0.4" />
        <path d="M300 500c-2-44-14-80-34-106" stroke="#070504" strokeWidth="16" opacity="0.6" />
        <path d="M352 500c-8-50-28-86-58-112" stroke="#33271d" strokeWidth="6" opacity="0.5" />
        <path d="M200 400v100" stroke="#060504" strokeWidth="18" opacity="0.5" />
      </g>

      {/* Neck and the tunic at the throat */}
      <path d="M166 300l-4 50 78 0-6-50z" fill="#21150f" />
      <path d="M166 306l-4 44 22 0 2-40z" fill="#6e4a36" opacity="0.4" filter="url(#bp-blur5)" />
      <path d="M160 318q40 26 80 0l2 16q-42 22-84 0z" fill="#070504" opacity="0.9" filter="url(#bp-blur5)" />
      <path d="M150 340q50 30 100 0l14 40q-64 34-128 0z" fill="#2b2119" />

      {/* Hood */}
      <g filter="url(#bp-rough)">
        <path d="M200 46C122 48 88 122 92 214c3 62 18 110 40 142l136 0c22-32 37-80 40-142C312 122 278 48 200 46z" fill="url(#bp-hood)" />
      </g>
      <g filter="url(#bp-blur5)" fill="none" strokeLinecap="round">
        <path d="M150 74C112 106 100 160 104 222c2 44 12 84 28 116" stroke="#8a6444" strokeWidth="10" opacity="0.5" />
        <path d="M250 70c40 30 54 88 50 152-2 46-12 86-28 118" stroke="#050403" strokeWidth="22" opacity="0.55" />
        <path d="M200 50c-8 14-10 30-8 44" stroke="#6b4e35" strokeWidth="6" opacity="0.5" />
        <path d="M118 250c4 40 14 74 28 100" stroke="#1a130d" strokeWidth="10" opacity="0.6" />
      </g>
      {/* The dark inside the hood */}
      <path d="M200 84c-58 2-80 62-76 132 3 50 18 90 40 118l72 0c22-28 37-68 40-118 4-70-18-130-76-132z" fill="#080605" />
      <path d="M200 84c-58 2-80 62-76 132 3 50 18 90 40 118" fill="none" stroke="#7a5a3e" strokeWidth="3.5" opacity="0.7" filter="url(#bp-blur2)" />
      <path d="M200 84c58 2 80 62 76 132-3 50-18 90-40 118" fill="none" stroke="#2c2118" strokeWidth="3" opacity="0.7" filter="url(#bp-blur2)" />

      {/* The far wall of the hood catches a little of the fire */}
      <path d="M236 110c22 24 30 62 28 104-2 40-14 74-30 98 6-30 10-62 10-96 0-40-2-76-8-106z" fill="#4a3524" opacity="0.5" filter="url(#bp-blur5)" />
      <rect width="400" height="500" filter="url(#bp-weave)" opacity="0.14" />

      {/* Face */}
      <g transform="translate(200 205) scale(1.24) translate(-200 -205)">
      <g clipPath="url(#bp-head)">
        <rect x="140" y="130" width="120" height="180" fill="url(#bp-skin)" />

        {/* Planes of shadow: the far side, the hood's shade, the jaw */}
        <g filter="url(#bp-blur12)">
          <ellipse cx="244" cy="232" rx="28" ry="84" fill="#150c08" opacity="0.9" />
          <ellipse cx="200" cy="132" rx="78" ry="52" fill="#050302" opacity="1" />
          <ellipse cx="200" cy="150" rx="60" ry="30" fill="#050302" opacity="0.6" />
          <ellipse cx="226" cy="170" rx="30" ry="22" fill="#120b08" opacity="0.6" />
          <ellipse cx="204" cy="312" rx="50" ry="20" fill="#140c09" opacity="0.8" />
        </g>
        <g filter="url(#bp-blur5)">
          {/* Sockets */}
          <ellipse cx="177" cy="217" rx="17" ry="10" fill="#4a2c20" opacity="0.7" />
          <ellipse cx="223" cy="217" rx="17" ry="10" fill="#22130d" opacity="0.8" />
          {/* Side of the nose, and beneath it */}
          <path d="M205 212c4 16 9 30 9 42-5 5-10 5-14 4z" fill="#3a2119" opacity="0.75" />
          <ellipse cx="202" cy="261" rx="12" ry="4" fill="#2a1711" opacity="0.7" />
          {/* Cheek hollow and the fold from nose to mouth */}
          <path d="M160 246q6 22 20 32q-2-18-6-34z" fill="#6e4532" opacity="0.5" />
          <path d="M226 240q6 24-4 42q16-14 18-40z" fill="#1c100b" opacity="0.6" />
          <path d="M186 256q-6 8-5 18" stroke="#6a4131" strokeWidth="3" fill="none" opacity="0.6" />
          <path d="M214 256q6 8 5 18" stroke="#24140e" strokeWidth="3" fill="none" opacity="0.6" />
          {/* Beneath the lip, and stubble along the jaw */}
          <ellipse cx="200" cy="285" rx="11" ry="3.5" fill="#2e1a13" opacity="0.6" />
          <path d="M156 252c8 34 28 54 44 54s36-20 44-54c-10 24-26 38-44 38s-34-14-44-38z" fill="#2a1b14" opacity="0.5" />
          <ellipse cx="200" cy="265" rx="18" ry="4" fill="#2a1b14" opacity="0.3" />
        </g>

        {/* Light: brow, cheekbone, bridge and tip of the nose, chin */}
        <g filter="url(#bp-blur5)">
          <ellipse cx="170" cy="198" rx="15" ry="6" fill="#f0c9a0" opacity="0.42" />
          <ellipse cx="165" cy="238" rx="9" ry="13" fill="#f3cda4" opacity="0.5" />
          <ellipse cx="192" cy="296" rx="9" ry="5" fill="#e3b58e" opacity="0.4" />
          <ellipse cx="166" cy="278" rx="14" ry="16" fill="#d9753a" opacity="0.22" />
        </g>
        <g filter="url(#bp-blur2)">
          <path d="M197 208c-1 14-2 28-1 40" stroke="#f1cba4" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.5" />
          <ellipse cx="197" cy="248" rx="5.5" ry="4.5" fill="#f6d3ad" opacity="0.6" />
          <ellipse cx="190" cy="266" rx="6" ry="2" fill="#e9bd97" opacity="0.4" />
        </g>

        {/* Hair under the hood */}
        <g filter="url(#bp-blur1)" fill="#170f0a">
          <path d="M148 214c-2-34 12-62 44-74-16 14-26 34-28 56-4 8-10 14-16 18z" />
          <path d="M252 214c2-34-12-62-44-74 16 14 26 34 28 56 4 8 10 14 16 18z" />
          <path d="M176 150c10-8 28-10 44-2-14-2-30 0-44 2z" opacity="0.8" />
        </g>
        <g stroke="#5a4028" strokeWidth="0.9" fill="none" opacity="0.6">
          <path d="M158 196c2-20 10-36 24-48M154 204c0-22 8-42 24-54M163 186c4-14 10-24 20-32" />
        </g>

        {/* The hood's shade swallows the crown */}
        <g filter="url(#bp-blur12)">
          <ellipse cx="200" cy="140" rx="70" ry="42" fill="#040302" />
          <ellipse cx="226" cy="176" rx="30" ry="20" fill="#040302" opacity="0.7" />
        </g>

        {/* Eyes */}
        <g>
          <path d="M164 220.5c6-8 20-8.5 27 0-7 6-21 6-27 0z" fill="#bfae9a" />
          <g clipPath="url(#bp-eye-l)">
            <circle cx="178" cy="219.5" r="6.2" fill="url(#bp-iris)" />
            <circle cx="178" cy="219.5" r="2.6" fill="#070403" />
            <ellipse cx="177" cy="214.5" rx="14" ry="3.6" fill="#170c08" opacity="0.6" filter="url(#bp-blur1)" />
            <path d="M164 220.5q4 4 12 5" stroke="#8a5a48" strokeWidth="2" fill="none" opacity="0.5" />
          </g>
          <circle cx="175.8" cy="217.6" r="1.25" fill="#f4d7a8" />
          <path d="M163 221c6-9.5 21-10 28.5 0" stroke="#170c08" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M165 213.5c7-6 18-6.5 26 0" stroke="#5a3526" strokeWidth="1.3" fill="none" opacity="0.8" />
          <path d="M166 223.5c6 3.5 17 3.5 23 0" stroke="#7a4f3c" strokeWidth="1" fill="none" opacity="0.7" />
          <ellipse cx="177" cy="228" rx="11" ry="2.5" fill="#5a3526" opacity="0.35" filter="url(#bp-blur2)" />
        </g>
        <g>
          <path d="M209 220.5c7-8.5 21-8 27 0-6 6-20 6-27 0z" fill="#9c8c7a" />
          <g clipPath="url(#bp-eye-r)">
            <circle cx="222.5" cy="219.5" r="6.2" fill="url(#bp-iris)" />
            <circle cx="222.5" cy="219.5" r="2.6" fill="#070403" />
            <ellipse cx="223" cy="214.5" rx="14" ry="3.6" fill="#0d0705" opacity="0.7" filter="url(#bp-blur1)" />
            <rect x="226" y="210" width="12" height="20" fill="#0d0705" opacity="0.35" />
          </g>
          <circle cx="220.4" cy="217.6" r="1.1" fill="#e9c592" opacity="0.9" />
          <path d="M208.5 221c7.5-10 22.5-9.5 28.5 0" stroke="#0f0705" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M209 213.5c8-6.5 19-6 26 0" stroke="#2c1911" strokeWidth="1.3" fill="none" opacity="0.8" />
          <path d="M211 223.5c6 3.5 17 3.5 23 0" stroke="#3c261c" strokeWidth="1" fill="none" opacity="0.7" />
        </g>

        {/* Brows */}
        <g fill="none" strokeLinecap="round" filter="url(#bp-blur1)">
          <path d="M160 207c8-6.5 21-8 32-2.5" stroke="#22150e" strokeWidth="4.2" opacity="0.9" />
          <path d="M208 204.5c11-5.5 24-4 32 2.5" stroke="#130b07" strokeWidth="4.2" opacity="0.9" />
        </g>

        {/* Nostrils */}
        <g filter="url(#bp-blur1)" fill="#1c0e0a">
          <ellipse cx="192.5" cy="254.5" rx="3.6" ry="2" transform="rotate(-12 192.5 254.5)" opacity="0.85" />
          <ellipse cx="208" cy="255" rx="3.8" ry="2.1" transform="rotate(12 208 255)" opacity="0.9" />
        </g>
        <path d="M187 250q-2 5 3 7M213 250q3 5-2 8" stroke="#5a3527" strokeWidth="1.2" fill="none" opacity="0.6" />

        {/* Mouth */}
        <path d="M184 271c6-5 12-6 16-4 4-2 10-1 16 4-8 1.5-12 2-16 2s-8-.5-16-2z" fill="#7d4c3d" />
        <path d="M186 272c5 8 23 8 28 0-8 2-20 2-28 0z" fill="#9a6250" />
        <ellipse cx="196" cy="275.5" rx="6" ry="1.5" fill="#e0ac93" opacity="0.5" filter="url(#bp-blur1)" />
        <path d="M183 271c7-1.5 13-.5 17 .8 4-1.3 10-2.3 17-.8" stroke="#2a130e" strokeWidth="1.7" fill="none" strokeLinecap="round" />
        <path d="M181.5 270q1.5 1.5 1 3M218.5 270q-1.5 1.5-1 3" stroke="#2a130e" strokeWidth="1.2" fill="none" opacity="0.7" />
      </g>

      {has('circlet') && (
        <g>
          <path d="M153 190c26-12 68-12 94 0" stroke="#050403" strokeWidth="9" fill="none" opacity="0.5" filter="url(#bp-blur2)" />
          <path d="M152 187c27-12 69-12 96 0" stroke="url(#bp-iron)" strokeWidth="6.5" fill="none" strokeLinecap="round" />
          <path d="M156 184.5c20-8 44-10 62-8" stroke="#cfc8b8" strokeWidth="1" fill="none" opacity="0.6" />
          <circle cx="200" cy="178.5" r="4" fill="url(#bp-gold)" />
          <circle cx="198.8" cy="177.3" r="1.1" fill="#f6e3b0" />
        </g>
      )}
      </g>

      {/* The cowl, falling over the shoulders */}
      <g filter="url(#bp-rough)">
        <path d="M128 350c22 22 48 34 72 34s50-12 72-34l24 46c-56 36-136 36-192 0z" fill="#2c2119" />
      </g>
      <g filter="url(#bp-blur5)" fill="none" strokeLinecap="round">
        <path d="M122 372c24 20 50 30 76 30" stroke="#6e5037" strokeWidth="7" opacity="0.55" />
        <path d="M204 404c28-2 54-12 76-32" stroke="#050403" strokeWidth="10" opacity="0.6" />
        <path d="M112 394c26 18 58 26 88 26" stroke="#0a0705" strokeWidth="6" opacity="0.6" />
      </g>

      {has('mantle') && (
        <g fill="none" strokeLinecap="round">
          <path d="M6 478C24 410 74 368 136 354M264 354c62 14 112 56 130 124" stroke="#e0763a" strokeWidth="7" opacity="0.25" filter="url(#bp-blur5)" />
          <path d="M6 478C24 410 74 368 136 354M264 354c62 14 112 56 130 124" stroke="#c9642f" strokeWidth="2.6" strokeDasharray="9 6" />
        </g>
      )}

      {has('pauldron') && (
        <g>
          <path d="M14 462c4-56 42-96 102-108l30 44c-48 10-92 34-132 64z" fill="#050403" opacity="0.6" filter="url(#bp-blur5)" />
          <path d="M10 456c4-56 42-96 102-108l30 44c-48 10-92 34-132 64z" fill="url(#bp-iron)" />
          <path d="M22 440c10-40 40-68 84-80" stroke="#d8d1c2" strokeWidth="2" fill="none" opacity="0.5" filter="url(#bp-blur1)" />
          <path d="M22 448c34-26 72-44 114-54M30 426c26-22 58-38 94-46" stroke="url(#bp-gold)" strokeWidth="2.6" fill="none" />
          <circle cx="112" cy="364" r="3.4" fill="url(#bp-gold)" />
        </g>
      )}

      {has('cord') && (
        <g>
          <path d="M126 392c26 34 122 40 150 0" stroke="#050403" strokeWidth="6" fill="none" opacity="0.5" filter="url(#bp-blur2)" />
          <path d="M126 390c26 34 122 40 150 0" stroke="#a39780" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <g fill="#c2b69c" stroke="#5c5444" strokeWidth="0.8">
            <circle cx="150" cy="408.5" r="4" />
            <circle cx="176" cy="417" r="4" />
            <circle cx="204" cy="419.5" r="4" />
            <circle cx="232" cy="415.5" r="4" />
            <circle cx="256" cy="405" r="4" />
          </g>
        </g>
      )}

      {has('charm') && (
        <g>
          <path d="M180 372l20 54 20-54" stroke="#7b7163" strokeWidth="1.8" fill="none" />
          <rect x="194.5" y="426" width="13" height="24" rx="2" fill="#050403" opacity="0.5" filter="url(#bp-blur2)" />
          <rect x="193.5" y="424" width="13" height="24" rx="2" fill="#d9ceb4" />
          <rect x="201" y="424" width="6" height="24" rx="2" fill="#8c8068" opacity="0.7" />
          <path d="M200 424v-5" stroke="#2a221a" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}

      {has('sigil') && (
        <g transform="translate(200 474)">
          <circle r="19" fill="#0b0806" opacity="0.7" filter="url(#bp-blur2)" />
          <path d="M-13 -4h26c0 9-6 15-13 15s-13-6-13-15z" fill="none" stroke="url(#bp-gold)" strokeWidth="3" />
          <path d="M-17 -4h34" stroke="url(#bp-gold)" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {/* Brush strokes and grain over all */}
      <rect width="400" height="500" filter="url(#bp-strokes)" opacity="0.4" style={{ mixBlendMode: 'soft-light' }} />
      <rect width="400" height="500" filter="url(#bp-grain)" opacity="0.2" style={{ mixBlendMode: 'overlay' }} />
    </svg>
  );
}
