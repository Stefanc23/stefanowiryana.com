import { useState } from 'react';
import { Secret } from 'otpauth';
import { Modal } from './Fields';

export type SecurityMode = 'local' | 'unconfigured' | 'ready';

export function SecuritySettings({
  mode,
  onClose,
}: {
  mode: SecurityMode;
  onClose: () => void;
}) {
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  async function activate(form: HTMLFormElement) {
    setBusy(true);
    setError('');
    try {
      const result = await fetch('/api/studio/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(form)),
          next,
        }),
      });
      if (!result.ok) {
        setError((await result.json()).error);
        return;
      }
      setDone(true);
      setNext('');
    } catch {
      setError(
        'Could not confirm the change. Keep both accounts until you verify which one works.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Security"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="security-settings">
        {mode === 'local' ? (
          <p>
            This local preview uses a test password. Sign in with an
            authenticator on your hosted site to manage enrollment keys.
          </p>
        ) : mode === 'unconfigured' ? (
          <p>
            Authenticator sign-in is active. Set STUDIO_ENCRYPTION_KEY on your
            server to enable key changes.
          </p>
        ) : done ? (
          <p role="status">
            Your new authenticator is active. Other sessions have been signed
            out. You can remove the old account now.
          </p>
        ) : !next ? (
          <>
            <p>
              Authenticator sign-in is active. Keep your current account until
              you verify the replacement. Changing keys signs out all other
              sessions.
            </p>
            <button
              className="action primary"
              onClick={() => setNext(new Secret({ size: 20 }).base32)}
            >
              Generate enrollment key
            </button>
          </>
        ) : (
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              void activate(e.currentTarget);
            }}
          >
            <p>
              Add a separate time-based account using this key. Save a private
              backup before continuing.
            </p>
            <code>{next}</code>
            <small>SHA-1 · 6 digits · 30 seconds</small>
            <p>
              Use fresh codes from both accounts. Wait for the code you used to
              sign in to change.
            </p>
            <label>
              Current authenticator code
              <input
                name="currentCode"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
              />
            </label>
            <label>
              New authenticator code
              <input
                name="newCode"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="action primary">
              {busy ? 'Verifying…' : 'Activate new key'}
            </button>
          </form>
        )}
      </div>
    </Modal>
  );
}
