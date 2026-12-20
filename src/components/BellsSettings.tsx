import { useEffect, useState } from 'react';
import { NUDGE_TIME, PLEDGE_TIME, type BellKind, type BellPrefs } from '../push/bells';
import * as bells from '../push/client';
import { Switch } from './Switch';
import { TowerStatus } from './TowerStatus';

interface Props {
  /** The kitchen bell rings at the checkpoint time; null until the measure is set. */
  kitchenTime: string | null;
}

type View = bells.Status | 'loading';

const UNREACHABLE = 'The bell-tower cannot be reached just now. The app is unchanged; try again later.';

export function BellsSettings({ kitchenTime }: Props) {
  const support = bells.support();
  const [view, setView] = useState<View>('loading');
  const [prefs, setPrefs] = useState<BellPrefs>(() => bells.prefs());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (support !== 'ready') return;
    let live = true;
    void bells.status().then((s) => live && setView(s));
    // Fetch the Worker's key now, so the permission tap can subscribe without waiting.
    void bells.prepare();
    return () => {
      live = false;
    };
  }, [support]);

  async function onAllow() {
    setBusy(true);
    setNote('');
    const result = await bells.enable();
    setBusy(false);
    if (result === 'on') {
      setView('on');
      setNote('The bells will ring.');
    } else if (result === 'unreachable') {
      setView(await bells.status());
      setNote(UNREACHABLE);
    } else if (result === 'denied') {
      setView('denied');
    } else if (result === 'dismissed') {
      setNote('Nothing was allowed. Tap again when you wish.');
    } else {
      setNote('The bells could not be hung on this device.');
    }
  }

  const toggle = (kind: BellKind) => async (on: boolean) => {
    const next = { ...prefs, [kind]: on };
    setPrefs(next);
    const reply = await bells.setPrefs(next);
    setNote(reply === 'unreachable' ? 'Kept here. The bell-tower will hear of it when it can be reached.' : '');
  };

  async function onTest() {
    setBusy(true);
    setNote('');
    const result = await bells.test();
    setBusy(false);
    if (result === 'gone') {
      setView('off');
      setNote('The bell was lost on its way. Allow notifications again.');
      return;
    }
    setNote(
      result === 'sent'
        ? 'A bell is on its way.'
        : result === 'wait'
          ? 'The last bell is still ringing. Wait a moment.'
          : result === 'unreachable'
            ? UNREACHABLE
            : 'The bell did not ring. Try allowing notifications again.',
    );
  }

  async function onStop() {
    setBusy(true);
    await bells.disable();
    setBusy(false);
    setView('off');
    setNote('The bells are silent on this device.');
  }

  return (
    <section className="group">
      <h2>Bells</h2>
      {support === 'unconfigured' && (
        <p className="hint">No bell-tower stands for this build, so the app keeps its own silence.</p>
      )}
      {support === 'homeScreen' && (
        <p className="hint">
          Bells ring only for the app on the Home Screen. Add it there, open it from its icon, and
          return to this page.
        </p>
      )}
      {support === 'unsupported' && <p className="hint">This browser cannot ring the bells.</p>}
      {support === 'ready' && !kitchenTime && (
        <p className="hint">Set your measure above first, and the bells can be hung.</p>
      )}
      {support === 'ready' && kitchenTime && (
        <>
          <p className="hint">
            A few quiet calls in the day, by London time. Each stays silent if its task is already
            done. Only that it is done is sent, never what you ate.
          </p>
          {view === 'denied' && (
            <p className="hint">
              Notifications are refused for Dark Bowls. Allow them in the iPhone’s Settings, under
              Notifications, then return here.
            </p>
          )}
          {view === 'off' && (
            <button className="button primary" type="button" onClick={() => void onAllow()} disabled={busy}>
              Allow notifications
            </button>
          )}
          {view === 'on' && (
            <>
              <Switch
                label={`Dawn, ${PLEDGE_TIME}`}
                detail="The hearth is cold: a call to pledge. Silent once pledged."
                on={prefs.pledge}
                onChange={(on) => void toggle('pledge')(on)}
              />
              <Switch
                label={`The kitchen, ${kitchenTime}`}
                detail="The kitchen closes, at the time set above. Silent once it is closed."
                on={prefs.kitchen}
                onChange={(on) => void toggle('kitchen')(on)}
              />
              <Switch
                label={`Late, ${NUDGE_TIME}`}
                detail="The fire still waits. Silent once the day is at rest."
                on={prefs.nudge}
                onChange={(on) => void toggle('nudge')(on)}
              />
              <div className="pair">
                <button className="button" type="button" onClick={() => void onTest()} disabled={busy}>
                  Send a test
                </button>
                <button className="button" type="button" onClick={() => void onStop()} disabled={busy}>
                  Silence them
                </button>
              </div>
              <TowerStatus key={note} />
            </>
          )}
        </>
      )}
      <p className="note" role="status">
        {note}
      </p>
    </section>
  );
}
