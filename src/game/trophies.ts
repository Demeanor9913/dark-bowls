// Trophies: one is taken from each boss beaten. All names and lore are
// original. Each has two or three sentences, in the app's voice.
//
// Ids are stored in backups, so never rename or reuse one. New trophies are
// added at the end.

import type { TrophyWon } from '../data/types';

export interface Trophy {
  id: string;
  name: string;
  lore: string;
}

export const TROPHIES: Trophy[] = [
  {
    id: 'carving-fork',
    name: 'Bent carving fork',
    lore: 'It served a table that would not end. You left before the last plate, and took this with you. The tines still point back the way you came.',
  },
  {
    id: 'empty-chair',
    name: 'Splinter of the empty chair',
    lore: 'Every feast keeps one seat for the guest who cannot stop. Tonight it stayed empty. You broke off a piece so you would remember that it can.',
  },
  {
    id: 'cold-ladle',
    name: 'Ladle gone cold',
    lore: 'It was offered to you three times, full each time. You have forgotten what was in it. You have not forgotten setting it down.',
  },
  {
    id: 'salt-crown',
    name: 'Crown of salt',
    lore: 'It crumbles a little whenever it is worn, so no one has worn it long. You keep it in a cloth. It was never the crown you wanted.',
  },
  {
    id: 'wax-seal',
    name: 'Seal of the shut larder',
    lore: 'Pressed in tallow while the house was still loud. The mark is your own thumb. Nothing behind it was touched until morning.',
  },
  {
    id: 'revellers-bell',
    name: 'Reveller’s cracked bell',
    lore: 'It rang for another round, and another. Somewhere in the ringing it split. You heard the crack and took it for leave to go.',
  },
  {
    id: 'ash-spoon',
    name: 'Spoon of grey ash wood',
    lore: 'Carved by someone who measured everything twice. The bowl of it is shallow, and that was the lesson. It has outlasted deeper spoons.',
  },
  {
    id: 'hosts-ring',
    name: 'The host’s loose ring',
    lore: 'A generous host is the hardest foe, for they mean you only well. This slipped from a hand that kept filling your plate. You said thank you, and meant it, and stopped.',
  },
  {
    id: 'ember-coin',
    name: 'Coin warm from the embers',
    lore: 'The fire pays those who bank it rather than feed it. It pays in small coin, and slowly. This one has never quite gone cold.',
  },
  {
    id: 'knotted-napkin',
    name: 'Knotted napkin',
    lore: 'You tied a knot in it each time you nearly reached again. There are five knots. There is no sixth, and you carry it for that.',
  },
  {
    id: 'pilgrim-crust',
    name: 'Pilgrim’s heel of bread',
    lore: 'Enough is a small thing, and it is easy to walk past. A pilgrim left this on the road as a marker. You are the first to have stopped at it.',
  },
  {
    id: 'tankard-handle',
    name: 'Handle of a lost tankard',
    lore: 'The rest of it stayed behind on the long table, among the singing. You came away holding only this. It was the better part.',
  },
  {
    id: 'brim-shard',
    name: 'Shard of an old brim',
    lore: 'Broken from a bowl that was always filled past its edge, until the edge gave way. Yours has held. Keep this beside it, where you can see both.',
  },
  {
    id: 'candle-snuffer',
    name: 'Kitchen snuffer',
    lore: 'A small brass cup on a long stem, for ending things gently. It put out the last light in a kitchen that begged to stay open. The smoke smelled of nothing at all.',
  },
  {
    id: 'winter-holly',
    name: 'Sprig of iron holly',
    lore: 'Midwinter lays the longest table of the year, and it expects you to fall. You sat at it and rose again as yourself. The berries on this never ripened, and never rotted.',
  },
  {
    id: 'sugar-tooth',
    name: 'The sweet tooth, drawn',
    lore: 'It is not yours. It belonged to the thing that whispered from the pudding dish. It is quiet now, and smaller than you feared.',
  },
  {
    id: 'bone-dice',
    name: 'Pair of bone dice',
    lore: 'The feast likes a wager: just one more, and see what happens. You did not throw. Both dice show a single pip, and always will.',
  },
  {
    id: 'vow-ribbon',
    name: 'Ribbon from a kept vow',
    lore: 'Most vows are made in the morning and are gone by dusk. This one was still tied at nightfall. The colour has faded and the knot has not.',
  },
  {
    id: 'last-slice',
    name: 'Stone of the last slice',
    lore: 'Something left alone on a plate long enough turns to stone, or so they say. It sat between you and the others all evening. No one took it, least of all you.',
  },
  {
    id: 'travellers-flask-stopper',
    name: 'Stopper of a spent flask',
    lore: 'The flask was raised before the meal, as flasks must be. It did its work and was emptied honestly. The stopper is what is left of a plan that held.',
  },
  {
    id: 'grease-lantern',
    name: 'Lantern of the late road',
    lore: 'There is a road that runs past every bright window after dark. Many set out on it meaning only to look. This lantern lit you the whole way home.',
  },
  {
    id: 'guest-token',
    name: 'Token of the wedding guest',
    lore: 'You danced, you raised a glass, you wished them joy. The table groaned and you did not groan with it. They pressed this into your hand at the door.',
  },
  {
    id: 'cook-thimble',
    name: 'The cook’s thimble',
    lore: 'She tasted everything and finished nothing, and lived to a great age. She measured with this when she had no spoon. It holds less than you would think, and it was enough.',
  },
  {
    id: 'harvest-knot',
    name: 'Harvest knot of straw',
    lore: 'Plaited from the last sheaf, when the barns were full and no one was counting. You counted. The straw is still gold where your fingers were.',
  },
  {
    id: 'quiet-horn',
    name: 'Horn that was not sounded',
    lore: 'It calls the hall to a second sitting. It hung by your hand the whole night. The silence you kept is held inside it still.',
  },
  {
    id: 'smoke-glass',
    name: 'Pane of smoked glass',
    lore: 'Through it the feast looks as it truly is: a few warm hours, and a table like any other. You looked for a long while. Then you ate what you had meant to eat.',
  },
  {
    id: 'tally-stick',
    name: 'Notched tally stick',
    lore: 'One notch for each thing set upon your plate. The notches stop where you said they would. Whoever cut them had a steady hand.',
  },
  {
    id: 'copper-lid',
    name: 'Dented copper lid',
    lore: 'It was lifted all evening by other hands, and the steam was a kind of song. When it came round to you, you set it back on the pot. The dent is where you pressed.',
  },
  {
    id: 'moth-mantle-pin',
    name: 'Moth-wing pin',
    lore: 'The moth circles the flame because it cannot do otherwise. You could, and you did, though it was close. The wings on this are shut.',
  },
  {
    id: 'birthday-wick',
    name: 'Wick of a wish candle',
    lore: 'Burned for someone you love, on a day that comes once a year. You shared their sweetness and kept your measure, and neither spoiled the other. The wish was theirs, and this is yours.',
  },
  {
    id: 'ferryman-plate',
    name: 'The ferryman’s tin plate',
    lore: 'He carries travellers between one ordinary day and the next, across the wide water of an evening out. He asks no fare of those who cross with a held bowl. He gave you his plate, having no more need of it.',
  },
  {
    id: 'gilded-wishbone',
    name: 'Gilded wishbone',
    lore: 'Unbroken. Two hands were meant to pull it and one never came. You gilded it yourself, later, when you understood what you had been spared.',
  },
  {
    id: 'hearthstone-chip',
    name: 'Chip of a far hearthstone',
    lore: 'Not every fire you sit at is your own. This one burned in another’s house, with another’s rules. You held your bowl there all the same.',
  },
  {
    id: 'stewards-key',
    name: 'Steward’s spare key',
    lore: 'It opens the pantry of a great house, at any hour. The steward gave it to you because you were the only guest who did not ask. You have never used it.',
  },
  {
    id: 'broth-stone',
    name: 'Stone from the bottom of the pot',
    lore: 'An old trick: a stone in the broth, so the pot is never scraped bare, and never needs to be. It has sat under a hundred suppers. It has no taste, and wants for nothing.',
  },
  {
    id: 'dawn-feather',
    name: 'Feather of the morning after',
    lore: 'The bird that sings after a feast sings clearest for those with nothing to regret. You woke and the day was simply a day. It left this on the sill.',
  },
];

const BY_ID = new Map(TROPHIES.map((t) => [t.id, t]));

export function trophyById(id: string): Trophy | null {
  return BY_ID.get(id) ?? null;
}

/**
 * Picks a trophy not yet owned. `roll` is a number from 0 up to (not
 * including) 1. Returns null once every trophy is owned.
 */
export function pickTrophy(ownedIds: readonly string[], roll: number): Trophy | null {
  const left = TROPHIES.filter((t) => !ownedIds.includes(t.id));
  if (left.length === 0) return null;
  const index = Math.min(left.length - 1, Math.max(0, Math.floor(roll * left.length)));
  return left[index]!;
}

export interface OwnedTrophy {
  trophy: Trophy;
  won: TrophyWon;
}

/** The trophies in an inventory that this version knows, oldest first. */
export function ownedTrophies(inventory: readonly unknown[]): OwnedTrophy[] {
  const out: OwnedTrophy[] = [];
  for (const raw of inventory) {
    const won = raw as Partial<TrophyWon> | null;
    if (!won || typeof won.id !== 'string' || typeof won.bossName !== 'string' || typeof won.date !== 'string') continue;
    const trophy = trophyById(won.id);
    if (trophy) out.push({ trophy, won: { id: won.id, bossName: won.bossName, date: won.date } });
  }
  return out;
}
