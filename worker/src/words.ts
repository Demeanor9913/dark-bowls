// What each bell says, and where a tap on it leads in the app. Original lines
// in the app's voice: terse, sombre, second person, never shaming.

import type { Kind } from './bells';
import type { PushMessage } from './webpush';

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

/** Every kind of note the Worker can send: the three bells and "Send a test". */
export const NOTE_KINDS = Object.keys(NOTES) as NoteKind[];

/**
 * The Web Push Topic header for each kind, written out rather than worked out,
 * so it is plain what goes on the wire. A waiting message is replaced by a
 * newer one with the same topic.
 *
 * Each is exactly 4 or 8 characters of A-Z, a-z, 0-9, hyphen and underscore.
 * Apple reads the topic as base64url and refused "nudge" (5 characters: one
 * more than a multiple of 4, which no base64 decodes) with BadWebPushTopic,
 * while 4, 6 and 7 went through. Whole groups of 4 leave no doubt.
 * bells.test.ts checks every one.
 */
const TOPICS: Record<NoteKind, string> = {
  pledge: 'dawn',
  kitchen: 'shut',
  nudge: 'late',
  test: 'test',
};

export function topicFor(kind: NoteKind): string {
  return TOPICS[kind];
}

/** The whole message for one kind: what the Worker hands to sendPush. */
export function messageFor(kind: NoteKind): PushMessage {
  return { topic: topicFor(kind), ttl: ttlFor(kind), payload: noteFor(kind) };
}
