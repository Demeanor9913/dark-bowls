// Plays the stings and the drone. Nothing is made until the first tap: the
// AudioContext is created inside that tap, as the phone requires, and only if
// a sound toggle is on. Everything fades; nothing is cut.

import { bannerCues, type Cue, type StingName } from './plan';
import { loadSoundPrefs, saveSoundPrefs, type SoundPrefs } from './prefs';
import { makeDrone, STINGS, type Drone, type Scene } from './synth';

/** How loud the drone sits under everything. Quiet. */
const DRONE_LEVEL = { hearth: 0.06, cell: 0.075 } as const;
const STING_LEVEL = 0.8;
const FADE_IN = 3;
const FADE_OUT = 1.5;
const CROSSFADE = 2.5;

type Playing = { scene: Scene; drone: Drone };

class SoundEngine {
  private prefs: SoundPrefs = { stings: false, drone: false };
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private droneBus: GainNode | null = null;
  private playing: Playing | null = null;
  private scene: Scene = 'hearth';
  private started = false;

  /** Reads the stored toggles and waits for the first tap. Call once. */
  start(): void {
    if (this.started || typeof window === 'undefined') return;
    this.started = true;
    this.prefs = loadSoundPrefs();
    const wake = () => this.wake();
    for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) {
      window.addEventListener(type, wake, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => this.onVisibility());
    window.addEventListener('pagehide', () => this.hush());
  }

  getPrefs(): SoundPrefs {
    return this.prefs;
  }

  /** Called from a tap in Settings, so the context may be made there and then. */
  setPrefs(prefs: SoundPrefs): void {
    this.prefs = prefs;
    saveSoundPrefs(prefs);
    this.wake();
    this.settleDrone();
  }

  /** The drone takes a closer tone inside Ealdred's cell. */
  setScene(scene: Scene): void {
    if (scene === this.scene) return;
    this.scene = scene;
    this.settleDrone();
  }

  /** Plays a sting now, if stings are on and sound has been woken. */
  play(sting: StingName, delay = 0): void {
    const ctx = this.ready();
    if (!ctx || !this.prefs.stings || !this.master) return;
    STINGS[sting](ctx, this.master, ctx.currentTime + 0.03 + delay);
  }

  /** Plays a run of stings, each at its own moment. */
  cues(cues: Cue[]): void {
    for (const cue of cues) this.play(cue.sting, cue.at);
  }

  private ready(): AudioContext | null {
    return this.ctx && this.ctx.state === 'running' && document.visibilityState === 'visible' ? this.ctx : null;
  }

  /** Each tap: make or resume the context if any sound is wanted. */
  private wake(): void {
    if (!this.prefs.stings && !this.prefs.drone) return;
    if (document.visibilityState !== 'visible') return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      // Play alongside the phone's own music and obey its silent switch.
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) {
        try {
          session.type = 'ambient';
        } catch {
          // Older phones ignore it.
        }
      }
      try {
        this.ctx = new Ctor();
      } catch {
        return;
      }
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 8;
      limiter.connect(this.ctx.destination);
      this.master = this.ctx.createGain();
      this.master.gain.value = STING_LEVEL;
      this.master.connect(limiter);
      this.droneBus = this.ctx.createGain();
      this.droneBus.gain.value = 0;
      this.droneBus.connect(limiter);
      this.ctx.addEventListener('statechange', () => this.settleDrone());
    }
    if (this.ctx.state !== 'running') {
      void this.ctx.resume().then(() => this.settleDrone(), () => undefined);
    }
    this.settleDrone();
  }

  /** Brings the drone in line with the toggle, the scene and whether the app is in front. */
  private settleDrone(): void {
    const ctx = this.ready();
    const bus = this.droneBus;
    if (!this.ctx || !bus) return;
    const want = ctx !== null && this.prefs.drone;
    const now = this.ctx.currentTime;

    if (!want) {
      if (this.playing) this.fadeOutDrone(this.playing, FADE_OUT);
      this.playing = null;
      return;
    }
    // The bus itself is only lowered by going to the background; restore it.
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(1, now + 0.4);

    if (this.playing?.scene === this.scene) return;
    const fade = this.playing ? CROSSFADE : FADE_IN;
    if (this.playing) this.fadeOutDrone(this.playing, CROSSFADE);
    const drone = makeDrone(this.ctx, bus, this.scene);
    drone.output.gain.setValueAtTime(0, now);
    drone.output.gain.linearRampToValueAtTime(DRONE_LEVEL[this.scene], now + fade);
    this.playing = { scene: this.scene, drone };
  }

  private fadeOutDrone(playing: Playing, seconds: number): void {
    if (!this.ctx) return;
    const g = playing.drone.output.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + seconds);
    window.setTimeout(() => playing.drone.stop(), (seconds + 0.3) * 1000);
  }

  /** Going to the background: fade everything down, then let the context sleep. */
  private hush(): void {
    const ctx = this.ctx;
    if (!ctx || !this.droneBus || !this.master) return;
    const now = ctx.currentTime;
    for (const g of [this.droneBus.gain, this.master.gain]) {
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + 0.4);
    }
    window.setTimeout(() => {
      if (document.visibilityState === 'hidden' && this.playing) {
        this.playing.drone.stop();
        this.playing = null;
      }
      if (document.visibilityState === 'hidden') void ctx.suspend().catch(() => undefined);
    }, 500);
  }

  private onVisibility(): void {
    if (document.visibilityState === 'hidden') {
      this.hush();
      return;
    }
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(STING_LEVEL, now + 0.4);
    // The phone may refuse until the next tap; wake() tries again then.
    if (ctx.state !== 'running') void ctx.resume().then(() => this.settleDrone(), () => undefined);
    else this.settleDrone();
  }
}

export const sound = new SoundEngine();

/** The stings for a result banner. */
export const playBanner = (v: Parameters<typeof bannerCues>[0]) => sound.cues(bannerCues(v));
