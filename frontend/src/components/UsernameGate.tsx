import React, { useEffect, useRef, useState } from 'react';
import { PILOT } from '../constants/accessLock';
import { isPilotUser, saveUsername } from '../services/authApi';
import type { UserRecord } from '../types/domain';

const USERNAME_RE = /^[a-z][a-z0-9_]{2,23}$/;

/** "15 Dec 2026 – 31 Dec 2026" → "15–31 Dec" when both dates share a month. */
function shortPilotRange(): string {
  const start = new Date(`${PILOT.startsIso}T00:00:00`);
  const end = new Date(`${PILOT.endsIso}T00:00:00`);
  const startMonth = start.toLocaleString('en-GB', { month: 'short' });
  const endMonth = end.toLocaleString('en-GB', { month: 'short' });
  if (start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()) {
    return `${start.getDate()}–${end.getDate()} ${endMonth}`;
  }
  return `${start.getDate()} ${startMonth} – ${end.getDate()} ${endMonth}`;
}

const SPARKS: Array<{ dx: string; dy: string; color: string; delay: string; size: number }> = [
  { dx: '-78px', dy: '-34px', color: '#34d399', delay: '0.04s', size: 7 },
  { dx: '74px', dy: '-28px', color: '#6ee7b7', delay: '0.12s', size: 6 },
  { dx: '-42px', dy: '-64px', color: '#10b981', delay: '0.02s', size: 5 },
  { dx: '38px', dy: '-68px', color: '#34d399', delay: '0.18s', size: 8 },
  { dx: '-92px', dy: '6px', color: '#6ee7b7', delay: '0.08s', size: 5 },
  { dx: '88px', dy: '2px', color: '#38bdf8', delay: '0.16s', size: 6 },
  { dx: '-16px', dy: '-78px', color: '#10b981', delay: '0.22s', size: 4 },
  { dx: '12px', dy: '-76px', color: '#34d399', delay: '0.1s', size: 5 },
  { dx: '-58px', dy: '-12px', color: '#6ee7b7', delay: '0.26s', size: 4 },
  { dx: '54px', dy: '-14px', color: '#38bdf8', delay: '0.2s', size: 5 },
];

interface UsernameGateProps {
  user: UserRecord;
  onSaved: (user: UserRecord) => void;
  onLogout: () => void;
}

function WelcomeBurst(): JSX.Element {
  return (
    <div className="welcome-burst" aria-hidden="true">
      {SPARKS.map((spark) => (
        <span
          key={`${spark.dx}-${spark.dy}`}
          className="welcome-spark"
          style={{
            background: spark.color,
            width: spark.size,
            height: spark.size,
            ['--dx' as string]: spark.dx,
            ['--dy' as string]: spark.dy,
            ['--spark-delay' as string]: spark.delay,
          }}
        />
      ))}
      <div className="welcome-burst-mark">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none">
          <path
            d="M5 12.5 9.2 17 19 7"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}

export default function UsernameGate({ user, onSaved, onLogout }: UsernameGateProps): JSX.Element {
  const [step, setStep] = useState<'welcome' | 'username'>('welcome');
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);
  const valid = USERNAME_RE.test(username);
  const pilot = isPilotUser(user);

  useEffect(() => {
    if (step === 'username') usernameRef.current?.focus();
  }, [step]);

  async function onSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(await saveUsername(username));
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } }; message?: string };
      setError(err.response?.data?.error || err.message || 'Could not save that username');
      setSaving(false);
    }
  }

  if (step === 'welcome') {
    return (
      <div className="username-gate username-gate--welcome">
        <section className="welcome-card" aria-labelledby="welcome-title">
          <WelcomeBurst />
          <div className="welcome-copy">
            <h1 id="welcome-title">Thank you for signing up with Devsetu</h1>
            <p>Your account is ready. Next, choose the username that appears on your profile.</p>
          </div>
          {pilot ? (
            <div className="welcome-pilot" role="status">
              <span className="welcome-pilot-label">Eligible for Pilot access</span>
              <p className="welcome-pilot-line">
                <span>You can open labs during the pilot.</span>
                <span className="welcome-pilot-when">{shortPilotRange()}</span>
              </p>
            </div>
          ) : null}
          <div className="welcome-actions">
            <button type="button" className="welcome-arrow" aria-label="Next" onClick={() => setStep('username')}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
                <path
                  d="M5 12h14M13 6l6 6-6 6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="username-gate">
      <form className="login-card username-gate-card" onSubmit={(event) => void onSubmit(event)}>
        <div className="login-card-head">
          <h1>Choose a username</h1>
          <p className="login-card-sub">
            A username is required to continue. This is the name on your profile. It has to be unique.
            You can change it later.
          </p>
        </div>
        <label className="username-gate-field">
          <span>Username</span>
          <input
            ref={usernameRef}
            type="text"
            name="username"
            autoComplete="username"
            required
            spellCheck={false}
            maxLength={24}
            value={username}
            placeholder="Arjun"
            aria-invalid={Boolean(error)}
            onChange={(event) => {
              setError(null);
              setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24));
            }}
          />
          <span className="username-gate-hint">
            3–24 characters. Start with a letter, then letters, numbers, or underscores.
          </span>
        </label>
        {error ? (
          <p className="username-gate-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={!valid || saving}>
          {saving ? 'Saving…' : 'Continue'}
        </button>
        <button type="button" className="ghost username-gate-signout" onClick={onLogout}>
          Sign out
        </button>
      </form>
    </div>
  );
}
