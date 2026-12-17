import { useCallback, useEffect, useRef, useState } from 'react';
import { Banner } from './components/Banner';
import { InstallNote } from './components/InstallNote';
import { loadCharacter, loadDays, loadSettings, requestPersistence, saveProgress } from './data/db';
import type { Character, Day, Settings } from './data/types';
import { clockFrom, type Clock, type DateKey } from './game/dates';
import { grow } from './game/growth';
import { passTime, type State, type Verdict } from './game/rules';
import { flasksLeft, newCharacter } from './game/souls';
import { Bearer } from './screens/Bearer';
import { Cell } from './screens/Cell';
import { CheckIn } from './screens/CheckIn';
import { Chronicle } from './screens/Chronicle';
import { Hearth } from './screens/Hearth';
import { Pledge } from './screens/Pledge';
import { flagsFor, safePath } from './push/bells';
import * as bells from './push/client';
import { SettingsScreen } from './screens/SettingsScreen';
import { sound } from './sound/engine';
import { FADE_OUT_MS, reducedMotion } from './ui/motion';

type Route =
  | { name: 'hearth' }
  | { name: 'pledge' }
  | { name: 'rest'; date: DateKey | null }
  | { name: 'cell' }
  | { name: 'bearer' }
  | { name: 'chronicle' }
  | { name: 'settings' };

function routeFromHash(): Route {
  const hash = window.location.hash;
  if (hash === '#/settings') return { name: 'settings' };
  if (hash === '#/pledge') return { name: 'pledge' };
  if (hash === '#/cell') return { name: 'cell' };
  if (hash === '#/bearer') return { name: 'bearer' };
  if (hash === '#/chronicle') return { name: 'chronicle' };
  const rest = /^#\/rest(?:\/(\d{4}-\d{2}-\d{2}))?$/.exec(hash);
  if (rest) return { name: 'rest', date: rest[1] ?? null };
  return { name: 'hearth' };
}

const routeKey = (r: Route) => (r.name === 'rest' ? `rest-${r.date ?? ''}` : r.name);

type Loaded =
  | { status: 'loading' }
  | {
      status: 'ready';
      settings: Settings | null;
      state: State;
      /** Days just written down as unlogged, and dropped souls lost with them. */
      lapsed: { days: number; lost: number };
    }
  | { status: 'failed' };

const sameClock = (a: Clock, b: Clock) => a.date === b.date && a.minutes === b.minutes;

export function App() {
  const [route, setRoute] = useState<Route>(routeFromHash);
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [clock, setClock] = useState<Clock>(() => clockFrom(new Date()));
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [leaving, setLeaving] = useState(false);
  const fadeTimer = useRef<number | undefined>(undefined);
  const shown = useRef(routeKey(route));
  shown.current = routeKey(route);

  // Screens fade out slowly before the next fades in, unless the phone asks for less motion.
  useEffect(() => {
    const show = () => {
      setRoute(routeFromHash());
      setLeaving(false);
      window.scrollTo(0, 0);
    };
    const onHash = () => {
      window.clearTimeout(fadeTimer.current);
      if (reducedMotion() || routeKey(routeFromHash()) === shown.current) {
        show();
        return;
      }
      setLeaving(true);
      fadeTimer.current = window.setTimeout(show, FADE_OUT_MS);
    };
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.clearTimeout(fadeTimer.current);
    };
  }, []);

  // The drone takes a closer tone inside the cell.
  useEffect(() => {
    sound.setScene(route.name === 'cell' ? 'cell' : 'hearth');
  }, [route.name]);

  // The phone keeps the app asleep in the background, so re-read the clock
  // whenever it comes back, and every so often while it is open.
  useEffect(() => {
    const tick = () => {
      const now = clockFrom(new Date());
      setClock((c) => (sameClock(c, now) ? c : now));
    };
    const timer = window.setInterval(tick, 20_000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, []);

  const reload = useCallback(async () => {
    try {
      const [settings, days, stored] = await Promise.all([
        loadSettings(),
        loadDays(),
        loadCharacter(),
      ]);
      let character = stored ?? newCharacter();
      let lapsed = { days: 0, lost: 0 };
      const merged = new Map(days.map((d) => [d.date, d]));
      // Days that slipped past the late window are written down as unlogged.
      if (settings) {
        const passage = passTime({ days, character }, settings, clockFrom(new Date()));
        if (passage.days.length > 0) {
          await saveProgress(passage.days, passage.character);
          character = passage.character;
          lapsed = { days: passage.days.length, lost: passage.lost };
          for (const d of passage.days) merged.set(d.date, d);
        }
        // Flasks are counted from the days; the character keeps a copy for backups.
        const left = flasksLeft([...merged.values()], clockFrom(new Date()).date, settings.weekStart);
        character = { ...character, flasksLeft: left };
      }
      // Level, stats and hollowing are worked out from the days and banked souls.
      // Keep the stored copy in step, so a backup carries them too.
      character = grow(character, [...merged.values()]);
      if (stored && JSON.stringify(character) !== JSON.stringify(stored)) {
        await saveProgress([], character);
      }
      setLoaded({
        status: 'ready',
        settings,
        state: { days: [...merged.values()], character },
        lapsed,
      });
    } catch {
      setLoaded({ status: 'failed' });
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload, clock.date]);

  // Tell the bell-tower the day's done flags (only those), so a bell for a task
  // already done stays silent. Best effort: nothing here waits on it.
  const readySettings = loaded.status === 'ready' ? loaded.settings : null;
  const readyDays = loaded.status === 'ready' ? loaded.state.days : null;
  useEffect(() => {
    if (!readySettings || !readyDays) return;
    bells.update(flagsFor(readyDays, clock.date), readySettings.checkpointTime);
  }, [readySettings, readyDays, clock.date]);

  useEffect(() => {
    const onBack = () => {
      if (document.visibilityState === 'visible') bells.retry();
    };
    window.addEventListener('online', bells.retry);
    document.addEventListener('visibilitychange', onBack);
    return () => {
      window.removeEventListener('online', bells.retry);
      document.removeEventListener('visibilitychange', onBack);
    };
  }, []);

  // A tapped notification, when the app is already open, asks the page to go
  // to its screen (see sw/sw.js).
  useEffect(() => {
    const sw = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
    if (!sw) return;
    const onMessage = (e: MessageEvent) => {
      const data = e.data as { type?: unknown; path?: unknown } | null;
      if (data?.type === 'dark-bowls-open') window.location.hash = safePath(data.path);
    };
    sw.addEventListener('message', onMessage);
    return () => sw.removeEventListener('message', onMessage);
  }, []);

  // The splash in index.html covers the wait for the first read. Fade it once
  // there is something to show.
  useEffect(() => {
    if (loaded.status === 'loading') return;
    const splash = document.getElementById('splash');
    if (!splash) return;
    splash.classList.add('gone');
    const timer = window.setTimeout(() => splash.remove(), 700);
    return () => window.clearTimeout(timer);
  }, [loaded.status]);

  /** Keeps a changed day and the character, then shows the world as it now stands. */
  const keepDay = useCallback(
    async (day: Day, character: Character) => {
      await saveProgress([day], character);
      requestPersistence();
      await reload();
    },
    [reload],
  );

  const onJudged = useCallback(
    async (day: Day, character: Character, v: Verdict) => {
      await keepDay(day, character);
      setVerdict(v);
      window.clearTimeout(fadeTimer.current);
      setLeaving(false);
      setRoute({ name: 'hearth' });
      window.location.replace('#/');
    },
    [keepDay],
  );

  const ready = loaded.status === 'ready' ? loaded : null;
  const atHearth = route.name === 'hearth' || route.name === 'pledge' || route.name === 'rest';
  const needsMeasure = route.name === 'pledge' || route.name === 'rest' || route.name === 'cell';

  const tabs = route.name !== 'cell';

  return (
    <div className={`app${tabs ? '' : ' no-tabs'}`}>
      {route.name === 'hearth' && <InstallNote />}
      <main className={`screen${leaving ? ' leaving' : ''}`} key={routeKey(route)}>
        {loaded.status === 'failed' && (
          <div className="stack">
            <h1 className="title">Dark Bowls</h1>
            <p className="notice">
              This browser will not let the app keep anything. Leave private browsing, or open it
              from the Home Screen, and return.
            </p>
          </div>
        )}
        {ready && route.name === 'hearth' && (
          <Hearth
            settings={ready.settings}
            state={ready.state}
            clock={clock}
            lapsed={ready.lapsed}
            onKeep={keepDay}
          />
        )}
        {ready?.settings && route.name === 'pledge' && (
          <Pledge settings={ready.settings} state={ready.state} clock={clock} onKeep={keepDay} />
        )}
        {ready?.settings && route.name === 'rest' && (
          <CheckIn
            settings={ready.settings}
            state={ready.state}
            clock={clock}
            date={route.date ?? clock.date}
            onJudged={onJudged}
          />
        )}
        {ready?.settings && route.name === 'cell' && (
          <Cell settings={ready.settings} state={ready.state} clock={clock} onKeep={keepDay} />
        )}
        {ready && route.name === 'bearer' && (
          <Bearer character={ready.state.character} days={ready.state.days} />
        )}
        {ready && route.name === 'chronicle' && (
          <Chronicle settings={ready.settings} state={ready.state} clock={clock} />
        )}
        {ready && !ready.settings && needsMeasure && (
          <Hearth settings={null} state={ready.state} clock={clock} lapsed={ready.lapsed} onKeep={keepDay} />
        )}
        {ready && route.name === 'settings' && (
          <SettingsScreen settings={ready.settings} onChanged={reload} />
        )}
      </main>
      {tabs && (
        <nav className="tabs" aria-label="Screens">
          <a href="#/" aria-current={atHearth ? 'page' : undefined}>
            Hearth
          </a>
          <a href="#/bearer" aria-current={route.name === 'bearer' ? 'page' : undefined}>
            Bearer
          </a>
          <a href="#/chronicle" aria-current={route.name === 'chronicle' ? 'page' : undefined}>
            Chronicle
          </a>
          <a href="#/settings" aria-current={route.name === 'settings' ? 'page' : undefined}>
            Settings
          </a>
        </nav>
      )}
      {verdict && <Banner verdict={verdict} onClose={() => setVerdict(null)} />}
    </div>
  );
}
