'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState, type FormEvent } from 'react';

export function Login({
  mode,
  persistent,
}: {
  mode: 'otp' | 'password' | null;
  persistent: boolean;
}) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mode) return;
    const value = new FormData(event.currentTarget).get(mode);
    setBusy(true);
    try {
      const result = await fetch('/api/studio/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [mode]: value }),
      });
      if (result.ok) {
        window.location.reload();
        return;
      }
      setMessage((await result.json()).error);
    } catch {
      setMessage('Could not reach Studio. Try again.');
    }
    setBusy(false);
  }
  return (
    <main className="studio login">
      <div className="login-box">
        <Image src="/logo.png" width={74} height={74} alt="SW" />
        <h1>Portfolio Studio</h1>
        {mode ? (
          <form onSubmit={login}>
            {mode === 'otp' ? (
              <>
                <p>Enter the six-digit code from your authenticator app.</p>
                <label>
                  Authenticator code
                  <input
                    className="otp-input"
                    name="otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="000000"
                    required
                  />
                </label>
              </>
            ) : (
              <>
                <small>Local test access</small>
                <label>
                  Editor password
                  <input
                    type="password"
                    autoComplete="current-password"
                    name="password"
                    required
                  />
                </label>
              </>
            )}
            {message && (
              <p className="form-error" role="alert">
                {message}
              </p>
            )}
            <button className="action primary" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
              <ArrowRight />
            </button>
          </form>
        ) : (
          <p>
            {persistent
              ? 'Sign-in is unavailable. Configure an authenticator for Studio on the server.'
              : 'Connect a persistent libSQL database to enable Studio on this host.'}
          </p>
        )}
        <Link href="/">
          <ArrowLeft /> Back to the portfolio
        </Link>
      </div>
    </main>
  );
}
