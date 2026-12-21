// Settings > Bells > Bell-tower status: what the Worker itself holds for this
// phone, asked fresh each time. For finding out why a bell did not ring.

import { useCallback, useEffect, useState } from 'react';
import type { BellKind } from '../push/bells';
import * as bells from '../push/client';

const NAMES: Record<string, string> = {
  pledge: 'Dawn',
  kitchen: 'The kitchen',
  nudge: 'Late',
  test: 'Test',
};

const TODAY: Record<string, string> = {
  waiting: 'later today',
  ringing: 'ringing now',
  rung: 'rang today',
  done: 'silent today: done',
  stopped: 'stopped today: the push service refused it',
  passed: 'missed today',
  off: 'switched off',
};

const WHY: Record<string, string> = { scheduled: 'at its hour', soon: 'ring in 2 minutes', test: 'test' };

const RESULT: Record<string, string> = { sent: 'sent', failed: 'failed', refused: 'refused', gone: 'withdrawn' };

const yesNo = (v: boolean | undefined) => (v ? 'yes' : 'no');

function when(ms: number): string {
  return new Date(ms).toLocaleString('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function dayName(date: string | null, today: string): string {
  if (!date) return '';
  if (date === today) return 'today';
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

export function TowerStatus() {
  const [reply, setReply] = useState<bells.StatusReply | 'loading'>('loading');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const ask = useCallback(async () => {
    setReply('loading');
    setReply(await bells.towerStatus());
  }, []);

  useEffect(() => {
    void ask();
  }, [ask]);

  async function onSoon(kind: bells.SoonKind) {
    setBusy(true);
    setNote('');
    const r = await bells.ringSoon(kind);
    setBusy(false);
    if (r === 'unreachable') setNote('The bell-tower cannot be reached just now.');
    else if (r === 'failed') setNote('The bell-tower would not take the request. Ask for its status below.');
    else {
      setNote(
        `${kind === 'nudge' ? 'The late bell' : 'The kitchen bell'} will ring at about ${new Date(r.at).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' })}, from the bell-tower’s own minute run. Close the app now.`,
      );
      void ask();
    }
  }

  const s = reply !== 'loading' && reply.kind === 'ok' ? reply.status : null;

  return (
    <div className="tower">
      <h3>Bell-tower status</h3>
      <div className="pair">
        <button className="button" type="button" onClick={() => void onSoon('kitchen')} disabled={busy}>
          Ring in 2 minutes
        </button>
        <button className="button" type="button" onClick={() => void onSoon('nudge')} disabled={busy}>
          Ring late nudge in 2 minutes
        </button>
      </div>
      <div className="pair">
        <button className="button" type="button" onClick={() => void ask()} disabled={reply === 'loading'}>
          Ask again
        </button>
      </div>
      <p className="note" role="status">
        {note}
      </p>

      {reply === 'loading' && <p className="hint">Asking the bell-tower…</p>}
      {reply !== 'loading' && reply.kind === 'unreachable' && (
        <p className="hint">The bell-tower cannot be reached just now.</p>
      )}
      {reply !== 'loading' && reply.kind === 'off' && <p className="hint">This device is not hung with bells.</p>}

      {reply !== 'loading' && reply.kind === 'ok' && s && (
        <>
          <dl className="facts">
            <dt>Its clock</dt>
            <dd>
              {s.now.time}, {s.now.date} (London)
            </dd>
            <dt>This phone subscribed</dt>
            <dd>{yesNo(reply.subscribed)}</dd>
            <dt>The tower knows it</dt>
            <dd>{s.known ? 'yes' : 'no: it will not ring this phone'}</dd>
            {s.known && (
              <>
                <dt>Kitchen time</dt>
                <dd>{s.kitchen}</dd>
                <dt>Toggles</dt>
                <dd>
                  {(['pledge', 'kitchen', 'nudge'] as BellKind[])
                    .map((k) => `${NAMES[k]} ${s.prefs?.[k] ? 'on' : 'off'}`)
                    .join(', ')}
                </dd>
                <dt>Day flags</dt>
                <dd>
                  {s.today
                    ? `${s.today.date === s.now.date ? 'today' : s.today.date}: pledged ${yesNo(s.today.pledged)}, kitchen closed ${yesNo(s.today.closed)}, at rest ${yesNo(s.today.rested)}`
                    : 'none heard'}
                  {s.today && s.today.date !== s.now.date && ' (not today, so no bell is silenced)'}
                </dd>
              </>
            )}
          </dl>

          {s.known && s.next && (
            <>
              <h4>Next to ring</h4>
              <ul className="facts-list">
                {s.next.map((n) => (
                  <li key={n.kind}>
                    <span>
                      {NAMES[n.kind]}, {n.time}
                    </span>
                    <span className="hint">
                      {n.date ? dayName(n.date, s.now.date) : '—'} · {TODAY[n.today] ?? n.today}
                    </span>
                  </li>
                ))}
                {s.soon && (
                  <li>
                    <span>Ring in 2 minutes: {NAMES[s.soonKind ?? 'kitchen']}</span>
                    <span className="hint">{when(s.soon)}</span>
                  </li>
                )}
              </ul>
            </>
          )}

          <h4>Last {Math.min(10, s.log.length) || ''} attempts</h4>
          {s.log.length === 0 ? (
            <p className="hint">None yet.</p>
          ) : (
            <ul className="facts-list">
              {s.log.map((a, i) => (
                <li key={`${a.at}-${i}`}>
                  <span>
                    {NAMES[a.kind] ?? a.kind}, {WHY[a.why] ?? a.why}: {RESULT[a.result] ?? a.result}
                    {a.status !== undefined && ` (${a.status})`}
                  </span>
                  <span className="hint">
                    {when(a.at)}
                    {a.topic && ` · Topic ${a.topic}`}
                    {a.reason && ` · ${a.reason}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
