import { describe, expect, it } from 'vitest';
import { LINES, moodsFor, PARTING, pickLine, VIGIL_DONE, type Stakes } from './ealdred';

const calm: Stakes = { carried: 0, unbroken: 0, flaskOpen: false, floor: 1800, brim: 2100, eaten: null };
const high: Stakes = { carried: 125, unbroken: 6, flaskOpen: true, floor: 1800, brim: 2100, eaten: null };

/** Every line he could say, across a spread of stakes. */
function everything(): string[] {
  const out = [VIGIL_DONE, PARTING.held(25), PARTING.heldAgain, PARTING.heldAtRest, PARTING.flask(2500), PARTING.ate];
  for (const s of [calm, high, { ...high, eaten: 900 }, { ...high, eaten: 1900 }, { ...high, eaten: 2100 }, { ...high, eaten: 2600 }]) {
    for (const line of LINES) out.push(line.say(s));
  }
  return out;
}

describe('Ealdred', () => {
  it('has at least forty lines, none repeated', () => {
    expect(LINES.length).toBeGreaterThanOrEqual(40);
    const said = LINES.map((l) => l.say(high));
    expect(new Set(said).size).toBe(said.length);
  });

  it('never mentions the body, shames or insults', () => {
    const banned =
      /\b(body|bodies|weight|weigh|fat|thin|skinny|belly|stomach|waist|thigh|figure|pounds?|stone[ -]?weight|lbs|kg|ugly|disgust\w*|gross|greedy|greed|glutton\w*|pig|lazy|weak|pathetic|shame\w*|ashamed|guilt\w*|failure|loser|disappoint\w*)\b/i;
    for (const line of everything()) expect(line).not.toMatch(banned);
  });

  it('never urges skipping meals or eating less than the band', () => {
    const banned = /\b(skip|skipping|fast|fasting|starve|starving|go without|don't eat|do not eat|eat nothing|eat less|empty bowl)\b/i;
    for (const line of everything()) expect(line).not.toMatch(banned);
  });

  it('speaks only of what is at stake when it is', () => {
    expect(moodsFor(calm)).toEqual(['general']);
    expect(moodsFor(high)).toEqual(['general', 'carried', 'unbroken', 'flask']);
    for (let i = 0; i < 200; i++) {
      const text = pickLine(calm, [], () => (i + 0.5) / 200).text;
      expect(text).not.toMatch(/\d/);
    }
  });

  it('uses the stakes in his words', () => {
    const spoken = LINES.filter((l) => l.mood === 'carried' || l.mood === 'unbroken').map((l) => l.say(high));
    expect(spoken.filter((t) => t.includes('125 souls'))).toHaveLength(4);
    expect(spoken.filter((t) => t.includes('6 days'))).toHaveLength(3);
    const one = { ...high, carried: 1, unbroken: 1 };
    expect(LINES.find((l) => l.mood === 'unbroken')!.say(one)).toMatch(/^1 day unbroken/);
  });

  it('says how many calories remain, whenever he knows some do', () => {
    for (const eaten of [0, 900, 1799, 1800, 2000, 2099]) {
      const s = { ...high, eaten };
      for (let i = 0; i < 20; i++) {
        const text = pickLine(s, [], () => i / 20).text;
        expect(text).toContain(`${(2100 - eaten).toLocaleString('en-GB')} kcal`);
      }
    }
  });

  it('sends you to your meal below the floor, and forbids only the brim', () => {
    for (const line of LINES.filter((l) => l.mood === 'floor')) {
      expect(line.say({ ...high, eaten: 900 })).toMatch(/eat/i);
      expect(line.say({ ...high, eaten: 900 })).toMatch(/1,200 kcal/);
    }
    expect(moodsFor({ ...high, eaten: 2100 })).toEqual(['brim']);
    expect(moodsFor({ ...high, eaten: 2101 })).toEqual(['over']);
  });

  it('follows a raised brim', () => {
    expect(pickLine({ ...high, brim: 2500, eaten: 2200 }, [], () => 0).text).toContain('300 kcal');
  });

  it('does not repeat himself until he must', () => {
    const heard: number[] = [];
    for (let i = 0; i < 33; i++) heard.push(pickLine(calm, heard, () => 0.99).index);
    expect(new Set(heard).size).toBe(33);
    // Every general line heard: he starts again rather than fall silent.
    expect(pickLine(calm, heard, () => 0).text).toBeTruthy();
  });
});
