import { useState } from 'react';
import { dismissInstall, readInstallContext, shouldOfferInstall } from '../ui/install';
import { reducedMotion } from '../ui/motion';

/** Offered in a Safari tab: how to keep the app on the Home Screen, and what that means for the records. */
export function InstallNote() {
  const [open, setOpen] = useState(() => shouldOfferInstall(readInstallContext()));
  const [leaving, setLeaving] = useState(false);
  if (!open) return null;

  const close = () => {
    dismissInstall();
    setLeaving(true);
    window.setTimeout(() => setOpen(false), reducedMotion() ? 0 : 500);
  };

  return (
    <aside className={`install-note${leaving ? ' leaving' : ''}`} aria-label="Keep Dark Bowls on your Home Screen">
      <p>
        <span className="label">Keep it on your Home Screen.</span> Touch{' '}
        <ShareMark /> <b>Share</b> (behind <b>···</b> in newer Safari), then{' '}
        <b>Add to Home Screen</b>. It opens full screen and works
        without a signal.
      </p>
      <p className="hint">
        The Home Screen app keeps its own records, apart from this Safari tab. To carry days across,
        export a backup in Settings here and import it there.
      </p>
      <button type="button" className="button" onClick={close}>
        Understood
      </button>
    </aside>
  );
}

function ShareMark() {
  return (
    <svg className="share-mark" viewBox="0 0 20 24" aria-hidden="true">
      <path d="M10 2v13M5.5 6.5 10 2l4.5 4.5M6 10H3.5v11.5h13V10H14" />
    </svg>
  );
}
