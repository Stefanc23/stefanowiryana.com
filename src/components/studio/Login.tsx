'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState, type FormEvent } from 'react';

export function Login({
  configured,
  persistent,
}: {
  configured: boolean;
  persistent: boolean;
}) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    setBusy(true);
    try {
      const result = await fetch('/api/studio/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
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
        {configured ? (
          <form onSubmit={login}>
            <label>
              Editor password
              <input
                type="password"
                autoComplete="current-password"
                name="password"
                required
              />
            </label>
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
              ? 'Set STUDIO_PASSWORD to a private value of at least 20 characters. On your computer, run yarn studio:setup and restart Next.js.'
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
