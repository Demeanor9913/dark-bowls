import { describe, expect, it } from 'vitest';
import { keepable, renderWorker, versionOf } from './plugin';

const file = (path: string, text: string) => ({ path, bytes: Buffer.from(text) });

describe('the service worker build', () => {
  it('keeps the app but not itself or the launch images', () => {
    expect(keepable('index.html')).toBe(true);
    expect(keepable('assets/index-abc.js')).toBe(true);
    expect(keepable('manifest.webmanifest')).toBe(true);
    expect(keepable('sw.js')).toBe(false);
    expect(keepable('splash/iphone-402x874.png')).toBe(false);
  });

  it('has a new version whenever any file changes, so a deploy is always noticed', () => {
    const a = versionOf([file('index.html', 'one'), file('icon.svg', 'x')]);
    expect(versionOf([file('icon.svg', 'x'), file('index.html', 'one')])).toBe(a);
    expect(versionOf([file('index.html', 'two'), file('icon.svg', 'x')])).not.toBe(a);
    expect(versionOf([file('index.html', 'one'), file('icon.svg', 'y')])).not.toBe(a);
    expect(versionOf([file('index.html', 'one')])).not.toBe(a);
  });

  it('writes the version and files into the worker', () => {
    const out = renderWorker("const V = '__VERSION__'; const F = __FILES__;", 'abc123', ['index.html']);
    expect(out).toBe('const V = \'abc123\'; const F = ["index.html"];');
  });
});
