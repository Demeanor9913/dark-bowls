// Ealdred, the cleric in the next cell. Everything he says lives here.
//
// He is unhinged, fervent and oddly fond of you. He rants; he never insults,
// shames or mentions your body. He argues only against going over the Bowl:
// he never urges skipping a meal or eating under the band, and whenever he
// knows calories remain in the Bowl, he says how many.

const n = (v: number) => v.toLocaleString('en-GB');
const souls = (v: number) => `${n(v)} ${v === 1 ? 'soul' : 'souls'}`;
const days = (v: number) => `${n(v)} ${v === 1 ? 'day' : 'days'}`;

/** What is at stake right now, as Ealdred can see it through the wall. */
export interface Stakes {
  /** Souls carried, not yet banked. */
  carried: number;
  /** The unbroken run before today. */
  unbroken: number;
  /** Whether a flask could still be raised today. */
  flaskOpen: boolean;
  /** Today's band, with any flasks raised. */
  floor: number;
  brim: number;
  /** kcal eaten so far today, if you told him. Never stored. */
  eaten: number | null;
}

export type Mood = 'general' | 'carried' | 'unbroken' | 'flask' | 'floor' | 'room' | 'brim' | 'over';

interface Line {
  mood: Mood;
  say: (s: Stakes) => string;
}

const fixed = (mood: Mood, text: string): Line => ({ mood, say: () => text });

const left = (s: Stakes) => s.brim - (s.eaten ?? 0);

export const LINES: Line[] = [
  // General: no stakes needed.
  fixed('general', 'Friend! FRIEND. Put it down. I have heard the pantry whispering and it does not love you as I do.'),
  fixed('general', 'They locked me in here for preaching the Measure too loudly. For you I would preach it louder.'),
  fixed('general', 'The craving is a tide. It comes in howling and it goes out whimpering. Wait with me for the whimper.'),
  fixed('general', 'I have counted the stones in this cell. Four hundred and twelve. Count them with me until the wanting passes.'),
  fixed('general', 'Every kitchen has a door, and every door has a hand on it. Yours. Take it off, gently, finger by finger.'),
  fixed('general', 'The want is loud, but knock on it. Hear that? Hollow! Hollow as a bell. Ha. HA.'),
  fixed('general', 'Ten breaths. The old saints took ten. I take eleven, to be safe. Breathe with me.'),
  fixed('general', 'Water first! A cup of water is a small prayer. Drink it, and ask the question again in ten minutes.'),
  fixed('general', 'Mint is a holy ward. Clean your teeth, pilgrim. No craving has ever survived the mint.'),
  fixed('general', 'Go to another room. Cravings cannot climb stairs. I have studied them for years, from in here.'),
  fixed('general', 'I once held a biscuit for an hour and did not eat it. Then I gave it to a beetle. We are friends still.'),
  fixed('general', 'The Measure is not a cage. THIS is a cage. I know the difference. Trust the man in the cage.'),
  fixed('general', 'Is it the evening that tempts you? The evening is a trickster in a velvet hat. Do not shake its hand.'),
  fixed('general', 'You came to me. You came to ME. Oh, I knew there was faith in you. I said so to the wall.'),
  fixed('general', 'Say it aloud: not tonight. The walls are thick. No one will hear but me, and I already agree.'),
  fixed('general', 'The tin with the lid. Yes, that one. Leave the lid where it is. Lids are holy. Lids are doors to nowhere.'),
  fixed('general', 'Bored, is it? Then be bored here with me. I have been bored for nine winters and I am thriving.'),
  fixed('general', 'The craving always says just one. It has said just one for a thousand years and it has never once meant it.'),
  fixed('general', 'Give it twenty minutes. The want has a short memory. It will forget your name before I do.'),
  fixed('general', 'The cupboard hums a hymn tonight. A false hymn. I wrote the true one. It goes: no. All the verses are no.'),
  fixed('general', 'You are doing the hard part right now, simply by standing here. The rest is only waiting.'),
  fixed('general', 'I would give my last candle to see you walk out of here with clean hands. I have two. Take both.'),
  fixed('general', 'Tomorrow will thank tonight. I have seen it in the smoke. Very clearly. Mostly clearly.'),
  fixed('general', 'Put something warm in your hands. Tea. Something with no sins in it. Hold it like a relic.'),
  fixed('general', 'The kitchen at night is a cathedral of lies, all those shining doors. Do not kneel there.'),
  fixed('general', 'You are stronger than a cupboard. I say this as the foremost scholar of cupboards.'),
  fixed('general', 'The bowl was made to be held, and you were made to hold it. I am nearly certain of it. Nearly is plenty.'),
  fixed('general', 'Listen to the drip in the corner. Drip. Drip. Each drop is a moment you did not open the fridge. Glorious.'),
  fixed('general', 'Brush the crumbs from the table. Put the plate in the sink. Close the shrine. Walk away like a saint.'),
  fixed('general', 'I named my candle Brother Patience. Brother Patience says wait. Brother Patience has never once been wrong.'),
  fixed('general', 'I am so proud of you I could chew through these bars. I will not. Restraint, you see. I am leading by example.'),
  fixed('general', 'Seconds are a liar’s word. There is the meal, and there is the meal again. Only one of them was promised.'),
  fixed('general', 'Sit on your hands! An old trick of the order. Hard to open a packet while seated upon your own hands.'),

  // What is at stake today.
  {
    mood: 'carried',
    say: (s) => `${souls(s.carried)} ride on your back tonight. I hear them whispering your name. Fondly! Do not spill them over a second helping.`,
  },
  {
    mood: 'carried',
    say: (s) => `You carry ${souls(s.carried)}. Carry them to the fire, friend. Do not drop them on the kitchen floor.`,
  },
  {
    mood: 'carried',
    say: (s) => `${souls(s.carried)}, and every one of them trusts you. I trust you too. We are a congregation.`,
  },
  {
    mood: 'carried',
    say: (s) => `Overfill the bowl and ${souls(s.carried)} fall with it. Hold, and they are yours forever. Forever is my favourite length of time.`,
  },
  {
    mood: 'unbroken',
    say: (s) => `${days(s.unbroken)} unbroken! I scratched every one on my wall. Do not make me scratch them out.`,
  },
  {
    mood: 'unbroken',
    say: (s) => `A chain of ${days(s.unbroken)}. Chains are my area of expertise, and that is a good chain. Keep it whole.`,
  },
  {
    mood: 'unbroken',
    say: (s) => `The run is a candle, ${days(s.unbroken)} tall. Do not blow on it. Do not even breathe near it.`,
  },
  {
    mood: 'flask',
    say: () => 'If a feast is truly coming, raise a flask before it, not after. The flask is honest. The midnight cupboard is not.',
  },
  {
    mood: 'flask',
    say: () => 'A flask still hangs at your belt. Raise it for a meal you mean, at a table, in the light. Never for a raid in the dark.',
  },

  // When you have told him what is eaten so far.
  {
    mood: 'floor',
    say: (s) => `WAIT. ${n(left(s))} kcal still sit in your bowl and you have not reached its floor. Eat your meal, friend, a proper one. Only not past the brim.`,
  },
  {
    mood: 'floor',
    say: (s) => `There are ${n(left(s))} kcal left, and the floor is not met. The Measure wants feeding too. Go and eat, sat down, plate and all.`,
  },
  {
    mood: 'room',
    say: (s) => `${n(left(s))} kcal remain before the brim. If you are hungry, eat within them, at a table, like a saint. Just not past the brim.`,
  },
  {
    mood: 'room',
    say: (s) => `The bowl still has ${n(left(s))} kcal of room. Room is a gift. Spend it on something you chose, not a raid on the tin.`,
  },
  {
    mood: 'room',
    say: (s) => `${n(left(s))} kcal left to the brim. Use them well, if you use them. What lies past the brim is the only thing I forbid.`,
  },
  fixed('brim', 'The bowl is full to the brim. Full! That is the whole point of a bowl. Not a crumb more, and you keep everything.'),
  fixed('brim', 'No room left, and still you stand at the edge, holding. The bravest thing I have seen since they bricked up the window.'),
  fixed('over', 'Run over already? Then stop pouring, friend. A smaller spill is still a smaller spill. Sit with me a while.'),
  fixed('over', 'The bowl has spilled a little. A little is not a flood. Close the cupboard now, and tomorrow’s bowl is yours entire.'),
];

/** Which moods may speak, given the stakes. */
export function moodsFor(s: Stakes): Mood[] {
  if (s.eaten !== null) {
    if (s.eaten < s.floor) return ['floor'];
    if (s.eaten < s.brim) return ['room'];
    if (s.eaten === s.brim) return ['brim'];
    return ['over'];
  }
  const moods: Mood[] = ['general'];
  if (s.carried > 0) moods.push('carried');
  if (s.unbroken > 0) moods.push('unbroken');
  if (s.flaskOpen) moods.push('flask');
  return moods;
}

export interface Spoken {
  index: number;
  text: string;
}

/**
 * One line, at random from those that fit the stakes, avoiding any already
 * heard where possible. `random` returns a number in [0, 1).
 */
export function pickLine(s: Stakes, heard: readonly number[] = [], random: () => number = Math.random): Spoken {
  const moods = moodsFor(s);
  const fits = LINES.map((line, index) => ({ line, index })).filter((x) => moods.includes(x.line.mood));
  const fresh = fits.filter((x) => !heard.includes(x.index));
  const pool = fresh.length > 0 ? fresh : fits;
  const chosen = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]!;
  return { index: chosen.index, text: chosen.line.say(s) };
}

/** When the two-minute vigil ends. */
export const VIGIL_DONE = 'The bell! Two minutes, and you are still here, and still whole. I knew it. I KNEW it.';

/** His parting words, by the way out you chose. */
export const PARTING = {
  held: (souls: number) =>
    `Held! HELD! I will sing of it until the guards bang on the door. ${n(souls)} souls go with you, carried to the fire.`,
  heldAgain: 'Held again. My favourite pilgrim. No more souls today, but my whole heart, such as it is.',
  heldAtRest: 'Held, after the fire has spoken. Nothing more is owed you but my admiration, which is vast.',
  flask: (brim: number) =>
    `A flask, raised honestly and before the meal. The brim stands at ${n(brim)} kcal now. Eat in the light, friend.`,
  ate: 'Then it is eaten, and that is that. Nothing is broken until the fire says so. Go gently. I will be here. They took the key.',
} as const;
