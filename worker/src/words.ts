// What each bell says, and where a tap on it leads in the app. Original lines
// in the app's voice: terse, sombre, second person, never shaming.

import type { Kind } from './bells';

export interface Note {
  title: string;
  body: string;
  /** The app's own route, opened when the notification is tapped. */
  path: string;
  /** One of a kind replaces the last on the lock screen. */
  tag: string;
}

export type NoteKind = Kind | 'test';

const NOTES: Record<NoteKind, Omit<Note, 'tag'>> = {
  pledge: {
    title: 'The hearth is cold',
    body: 'Dawn is grey at the window. Kindle the fire and name the day’s measure.',
    path: '#/pledge',
  },
  kitchen: {
    title: 'The kitchen closes',
    body: 'Night gathers at the door. Bar it now, and what you carry is sealed.',
    path: '#/',
  },
  nudge: {
    title: 'The fire still waits',
    body: 'Sit with it when you are ready. The day may be told tonight, or at first light.',
    path: '#/rest',
  },
  test: {
    title: 'A bell in the dark',
    body: 'So the hearth will call you. Nothing more is asked tonight.',
    path: '#/settings',
  },
};

export function noteFor(kind: NoteKind): Note {
  return { ...NOTES[kind], tag: `dark-bowls-${kind}` };
}

/** How long, in seconds, a bell is still worth delivering if the phone is out of reach. */
export function ttlFor(kind: NoteKind): number {
  if (kind === 'pledge') return 4 * 3600;
  if (kind === 'test') return 600;
  return 3600;
}
