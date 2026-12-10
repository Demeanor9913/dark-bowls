import { describe, expect, it } from 'vitest';
import { ownedTrophies, pickTrophy, TROPHIES, trophyById } from './trophies';

describe('the trophy pool', () => {
  it('holds at least thirty', () => {
    expect(TROPHIES.length).toBeGreaterThanOrEqual(30);
  });

  it('gives each a unique id and name', () => {
    expect(new Set(TROPHIES.map((t) => t.id)).size).toBe(TROPHIES.length);
    expect(new Set(TROPHIES.map((t) => t.name)).size).toBe(TROPHIES.length);
  });

  it.each(TROPHIES.map((t) => [t.id, t] as const))('%s has two or three sentences of lore', (_id, t) => {
    const sentences = t.lore.split(/(?<=[.?!])\s+/).filter(Boolean);
    expect(sentences.length).toBeGreaterThanOrEqual(2);
    expect(sentences.length).toBeLessThanOrEqual(3);
    expect(t.lore.endsWith('.')).toBe(true);
    expect(t.name.trim()).toBe(t.name);
  });

  it('never shames, and never speaks of the body or of eating less', () => {
    const banned = /\b(fat|thin|slim|weight|weigh|diet|greed|greedy|glutton|gluttony|lazy|weak|shame|guilt|guilty|starve|fast|skip|waist|belly|body)\b/i;
    for (const t of TROPHIES) expect(`${t.name} ${t.lore}`).not.toMatch(banned);
  });

  it('looks a trophy up by id', () => {
    expect(trophyById(TROPHIES[4]!.id)).toBe(TROPHIES[4]);
    expect(trophyById('no-such-thing')).toBeNull();
  });
});

describe('picking a trophy', () => {
  it('spreads the roll across those not owned', () => {
    expect(pickTrophy([], 0)).toBe(TROPHIES[0]);
    expect(pickTrophy([], 0.999999)).toBe(TROPHIES.at(-1));
    expect(pickTrophy([TROPHIES[0]!.id], 0)).toBe(TROPHIES[1]);
  });

  it('never picks one already owned', () => {
    const owned = TROPHIES.filter((_, i) => i % 2 === 0).map((t) => t.id);
    for (let roll = 0; roll < 1; roll += 0.01) {
      expect(owned).not.toContain(pickTrophy(owned, roll)!.id);
    }
  });

  it('copes with a roll out of range', () => {
    expect(pickTrophy([], 1)).toBe(TROPHIES.at(-1));
    expect(pickTrophy([], -0.5)).toBe(TROPHIES[0]);
  });

  it('gives nothing once all are owned', () => {
    expect(pickTrophy(TROPHIES.map((t) => t.id), 0.3)).toBeNull();
  });
});

describe('reading an inventory', () => {
  it('pairs each record with its trophy, oldest first', () => {
    const won = [
      { id: TROPHIES[2]!.id, bossName: 'The Long Table', date: '2026-12-01' },
      { id: TROPHIES[0]!.id, bossName: 'Midwinter', date: '2026-12-25' },
    ];
    expect(ownedTrophies(won)).toEqual([
      { trophy: TROPHIES[2], won: won[0] },
      { trophy: TROPHIES[0], won: won[1] },
    ]);
  });

  it('passes over anything it does not know', () => {
    expect(ownedTrophies([null, 'x', { id: 'gone' , bossName: 'a', date: '2026-12-01' }, { id: TROPHIES[0]!.id }])).toEqual([]);
    expect(ownedTrophies([])).toEqual([]);
  });
});
