import { describe, expect, it } from 'vitest';
import { dueBells, isDone, londonClock, markRung, type DayFlags, type Prefs } from './bells';
import { noteFor } from './words';

const all: Prefs = { pledge: true, kitchen: true, nudge: true };
const at = (iso: string) => londonClock(new Date(iso));
const hhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

describe('the London clock', () => {
  it('is GMT in winter and BST in summer', () => {
    expect(at('2026-12-17T06:30:00Z')).toEqual({ date: '2026-12-17', minutes: 6 * 60 + 30 });
    expect(at('2026-07-01T05:30:00Z')).toEqual({ date: '2026-07-01', minutes: 6 * 60 + 30 });
  });

  it('keeps 06:30, 20:00 and 21:30 across the spring change (29 March 2026)', () => {
    // Saturday, still GMT.
    expect(hhmm(at('2026-03-28T06:30:00Z').minutes)).toBe('06:30');
    expect(hhmm(at('2026-03-28T20:00:00Z').minutes)).toBe('20:00');
    // Sunday, clocks went forward at 01:00 UTC.
    expect(at('2026-03-29T05:30:00Z')).toEqual({ date: '2026-03-29', minutes: 6 * 60 + 30 });
    expect(hhmm(at('2026-03-29T19:00:00Z').minutes)).toBe('20:00');
    expect(hhmm(at('2026-03-29T20:30:00Z').minutes)).toBe('21:30');
  });

  it('keeps them across the autumn change (25 October 2026)', () => {
    expect(at('2026-10-24T05:30:00Z')).toEqual({ date: '2026-10-24', minutes: 6 * 60 + 30 });
    expect(at('2026-10-25T06:30:00Z')).toEqual({ date: '2026-10-25', minutes: 6 * 60 + 30 });
    expect(hhmm(at('2026-10-25T20:00:00Z').minutes)).toBe('20:00');
    expect(hhmm(at('2026-10-25T21:30:00Z').minutes)).toBe('21:30');
  });

  it('turns the date at London midnight, not UTC midnight', () => {
    expect(at('2026-06-30T23:30:00Z')).toEqual({ date: '2026-07-01', minutes: 30 });
  });
});

describe('which bells ring', () => {
  const day = (over: Partial<DayFlags> = {}): DayFlags => ({
    date: '2026-12-17',
    pledged: false,
    closed: false,
    rested: false,
    ...over,
  });
  const clock = (time: string) => ({
    date: '2026-12-17',
    minutes: Number(time.slice(0, 2)) * 60 + Number(time.slice(3)),
  });

  it('rings each at its own time', () => {
    expect(dueBells(clock('06:29'), all, '20:00', null, null)).toEqual([]);
    expect(dueBells(clock('06:30'), all, '20:00', null, null)).toEqual(['pledge']);
    expect(dueBells(clock('20:00'), all, '20:00', null, null)).toEqual(['kitchen']);
    expect(dueBells(clock('21:30'), all, '20:00', null, null)).toEqual(['nudge']);
  });

  it('follows the app’s own kitchen time', () => {
    expect(dueBells(clock('20:00'), all, '19:15', null, null)).toEqual([]);
    expect(dueBells(clock('19:15'), all, '19:15', null, null)).toEqual(['kitchen']);
  });

  it('still rings a little late if a minute was missed, but not long after', () => {
    expect(dueBells(clock('06:41'), all, '20:00', null, null)).toEqual(['pledge']);
    expect(dueBells(clock('07:15'), all, '20:00', null, null)).toEqual([]);
  });

  it('rings once a day', () => {
    const rung = markRung(null, '2026-12-17', ['pledge']);
    expect(dueBells(clock('06:31'), all, '20:00', null, rung)).toEqual([]);
    const yesterday = markRung(null, '2026-12-16', ['pledge']);
    expect(dueBells(clock('06:31'), all, '20:00', null, yesterday)).toEqual(['pledge']);
  });

  it('is silent when switched off', () => {
    expect(dueBells(clock('06:30'), { ...all, pledge: false }, '20:00', null, null)).toEqual([]);
  });

  it('skips a task already done', () => {
    expect(dueBells(clock('06:30'), all, '20:00', day({ pledged: true }), null)).toEqual([]);
    expect(dueBells(clock('20:00'), all, '20:00', day({ pledged: true }), null)).toEqual(['kitchen']);
    expect(dueBells(clock('20:00'), all, '20:00', day({ closed: true }), null)).toEqual([]);
    expect(dueBells(clock('21:30'), all, '20:00', day({ closed: true }), null)).toEqual(['nudge']);
    expect(dueBells(clock('21:30'), all, '20:00', day({ rested: true }), null)).toEqual([]);
  });

  it('pays no heed to flags from another day', () => {
    expect(isDone('pledge', '2026-12-17', day({ date: '2026-12-16', pledged: true }))).toBe(false);
    expect(dueBells(clock('06:30'), all, '20:00', day({ date: '2026-12-16', rested: true }), null)).toEqual([
      'pledge',
    ]);
  });
});

describe('the words', () => {
  it('are short, and open the right screen', () => {
    expect(noteFor('pledge').path).toBe('#/pledge');
    expect(noteFor('kitchen').path).toBe('#/');
    expect(noteFor('nudge').path).toBe('#/rest');
    expect(noteFor('test').path).toBe('#/settings');
    for (const kind of ['pledge', 'kitchen', 'nudge', 'test'] as const) {
      const note = noteFor(kind);
      expect(note.title.length).toBeLessThanOrEqual(30);
      expect(note.body.length).toBeLessThanOrEqual(90);
      expect(`${note.title} ${note.body}`).not.toMatch(/fail|lazy|weak|shame|guilt|fat|weight|again\?|!/i);
    }
  });
});
