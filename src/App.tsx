import { useCallback, useEffect, useState } from 'react';
import { Banner } from './components/Banner';
import { loadCharacter, loadDays, loadSettings, requestPersistence, saveProgress } from './data/db';
import type { Character, Day, Settings } from './data/types';
import { clockFrom, type Clock, type DateKey } from './game/dates';
import { passTime, type State, type Verdict } from './game/rules';
import { flasksLeft, newCharacter } from './game/souls';
import { CheckIn } from './screens/CheckIn';
import { Hearth } from './screens/Hearth';
import { Pledge } from './screens/Pledge';
import { SettingsScreen } from './screens/SettingsScreen';

type Route =
  | { name: 'hearth' }
  | { name: 'pledge' }
  | { name: 'rest'; date: DateKey | null }
  | { name: 'settings' };

function routeFromHash(): Route {
  const hash = window.location.hash;
  if (hash === '#/settings') return { name: 'settings' };
  if (hash === '#/pledge') return { name: 'pledge' };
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

  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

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
      setRoute({ name: 'hearth' });
      window.location.replace('#/');
    },
    [keepDay],
  );

  const ready = loaded.status === 'ready' ? loaded : null;
  const atHearth = route.name === 'hearth' || route.name === 'pledge' || route.name === 'rest';

  return (
    <div className="app">
      <main className="screen" key={routeKey(route)}>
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
        {ready && !ready.settings && (route.name === 'pledge' || route.name === 'rest') && (
          <Hearth settings={null} state={ready.state} clock={clock} lapsed={ready.lapsed} onKeep={keepDay} />
        )}
        {ready && route.name === 'settings' && (
          <SettingsScreen settings={ready.settings} onChanged={reload} />
        )}
      </main>
      <nav className="tabs" aria-label="Screens">
        <a href="#/" aria-current={atHearth ? 'page' : undefined}>
          Hearth
        </a>
        <a href="#/settings" aria-current={route.name === 'settings' ? 'page' : undefined}>
          Settings
        </a>
      </nav>
      {verdict && <Banner verdict={verdict} onClose={() => setVerdict(null)} />}
    </div>
  );
}
