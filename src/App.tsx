import { useCallback, useEffect, useState } from 'react';
import { loadSettings } from './data/db';
import type { Settings } from './data/types';
import { Hearth } from './screens/Hearth';
import { SettingsScreen } from './screens/SettingsScreen';

type Route = 'hearth' | 'settings';

const routeFromHash = (): Route => (window.location.hash === '#/settings' ? 'settings' : 'hearth');

type Loaded =
  | { status: 'loading' }
  | { status: 'ready'; settings: Settings | null }
  | { status: 'failed' };

export function App() {
  const [route, setRoute] = useState<Route>(routeFromHash);
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const reload = useCallback(async () => {
    try {
      setLoaded({ status: 'ready', settings: await loadSettings() });
    } catch {
      setLoaded({ status: 'failed' });
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return (
    <div className="app">
      <main className="screen" key={route}>
        {loaded.status === 'loading' && null}
        {loaded.status === 'failed' && (
          <div className="stack">
            <h1 className="title">Dark Bowls</h1>
            <p className="notice">
              This browser will not let the app keep anything. Leave private browsing, or open it
              from the Home Screen, and return.
            </p>
          </div>
        )}
        {loaded.status === 'ready' && route === 'hearth' && <Hearth settings={loaded.settings} />}
        {loaded.status === 'ready' && route === 'settings' && (
          <SettingsScreen settings={loaded.settings} onChanged={reload} />
        )}
      </main>
      <nav className="tabs" aria-label="Screens">
        <a href="#/" aria-current={route === 'hearth' ? 'page' : undefined}>
          Hearth
        </a>
        <a href="#/settings" aria-current={route === 'settings' ? 'page' : undefined}>
          Settings
        </a>
      </nav>
    </div>
  );
}
