import { describe, expect, it } from 'vitest';
import { dueBells, isDone, KINDS, londonClock, markRung, markStopped, markTried, nextRings, type DayFlags, type Prefs } from './bells';
import { SOON_KINDS } from './tower';
import { isTopic } from './webpush';
import { messageFor, NOTE_KINDS, noteFor, topicFor } from './words';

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

describe('the Topic headers', () => {
  // The Worker's own rule: exactly 4 or 8 characters, only A-Z, a-z, 0-9, hyphen and underscore.
  const RULE = /^(?:[A-Za-z0-9_-]{4}|[A-Za-z0-9_-]{8})$/;

  it('cover every kind the Worker can send: the three bells, the test, and "Ring in 2 minutes"', () => {
    expect([...NOTE_KINDS].sort()).toEqual([...KINDS, 'test'].sort());
    for (const kind of SOON_KINDS) expect(NOTE_KINDS).toContain(kind);
  });

  it('are exactly 4 or 8 characters of A-Z, a-z, 0-9, hyphen and underscore, and differ from one another', () => {
    for (const kind of NOTE_KINDS) {
      const topic = messageFor(kind).topic;
      expect(topic, kind).toBe(topicFor(kind));
      expect(topic, kind).toMatch(RULE);
      expect([4, 8], kind).toContain(topic.length);
      expect(isTopic(topic), kind).toBe(true);
    }
    expect(new Set(NOTE_KINDS.map(topicFor)).size).toBe(NOTE_KINDS.length);
  });

  it('name the late bell "late"', () => {
    expect(topicFor('nudge')).toBe('late');
  });

  it('are checked before sending, a length Apple cannot decode included', () => {
    expect(isTopic('late')).toBe(true);
    expect(isTopic('A-z_0-9')).toBe(true);
    expect(isTopic('pledge')).toBe(true);
    expect(isTopic('x'.repeat(32))).toBe(true);
    for (const n of [1, 5, 9, 13, 29]) expect(isTopic('x'.repeat(n)), String(n)).toBe(false);
    expect(isTopic('nudge')).toBe(false);
    expect(isTopic('x'.repeat(33))).toBe(false);
    expect(isTopic('')).toBe(false);
    for (const bad of ['late nudge', 'late.nudge', 'late:nudge', 'late/nudge', 'late=', 'café', 'a+b']) {
      expect(isTopic(bad), bad).toBe(false);
    }
  });
});

describe('a refused bell', () => {
  it('is left out for the rest of the day, keeps the other bells’ retry times, and returns the next day', () => {
    const at = (time: string, date = '2026-12-17') => ({ date, minutes: Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) });
    let tried = markTried(null, at('20:00'), ['kitchen']);
    tried = markStopped(tried, at('21:30'), ['nudge']);
    tried = markTried(tried, at('21:31'), ['kitchen']);
    expect(tried).toEqual({ date: '2026-12-17', at: { kitchen: 21 * 60 + 31 }, stopped: ['nudge'] });
    expect(dueBells(at('21:40'), all, '20:00', null, null, tried)).toEqual([]);
    expect(nextRings(at('21:40'), all, '20:00', null, null, tried)[2]).toMatchObject({ kind: 'nudge', today: 'stopped' });
    expect(dueBells(at('21:30', '2026-12-18'), all, '20:00', null, null, tried)).toEqual(['nudge']);
  });
});
