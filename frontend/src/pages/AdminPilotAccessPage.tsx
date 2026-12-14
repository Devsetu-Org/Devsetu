import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAppState } from '../context/AppStateContext';
import { isAdminUser } from '../services/authApi';
import { MINORS } from '../constants/minors';
import { applyPilotAccess } from '../constants/pilotAccess';
import {
  addPilotMembers,
  fetchPilotAccess,
  fetchPilotMembers,
  removePilotMember,
  savePilotAccess,
  type PilotMember,
} from '../services/adminApi';

const LAB_OPTIONS: { id: string; label: string }[] = [
  { id: 'linux', label: 'Linux' },
  { id: 'docker', label: 'Docker' },
  { id: 'git', label: 'Git' },
  { id: 'http-apis', label: 'HTTP/API' },
  { id: 'databases', label: 'Databases' },
  { id: 'kubernetes', label: 'Kubernetes' },
  { id: 'kafka', label: 'Kafka' },
  { id: 'spark', label: 'Spark' },
  { id: 'k8s-platform', label: 'Kubernetes platform' },
  { id: 'sql', label: 'SQL' },
];

function errorMessage(e: unknown, fallback: string): string {
  const err = e as { response?: { data?: { error?: string } }; message?: string };
  return err.response?.data?.error || err.message || fallback;
}

function optionsWithCurrent(
  known: { id: string; label: string }[],
  selected: string[],
): { id: string; label: string }[] {
  const ids = new Set(known.map((option) => option.id));
  const extra = selected.filter((id) => !ids.has(id)).map((id) => ({ id, label: id }));
  return [...known, ...extra];
}

function memberState(member: PilotMember): string {
  if (!member.userId) return 'Not signed up yet';
  if (member.role === 'admin') return 'Admin';
  if (member.status === 'rejected') return 'Rejected';
  if (member.role === 'pilot') return 'Pilot';
  return member.status === 'pending' ? 'Waiting for approval' : 'Signed up';
}

function addSummary(result: {
  added: string[];
  already: string[];
  invalid: string[];
  promoted: string[];
}): string {
  const parts: string[] = [];
  if (result.added.length > 0) {
    const waiting = result.added.length - result.promoted.filter((email) => result.added.includes(email)).length;
    parts.push(
      waiting > 0
        ? `Added ${result.added.length}. ${waiting} will become pilots when they sign up.`
        : `Added ${result.added.length}.`,
    );
  }
  if (result.promoted.length > 0) {
    parts.push(`${result.promoted.length} existing account${result.promoted.length === 1 ? '' : 's'} set to pilot.`);
  }
  if (result.already.length > 0) {
    parts.push(`${result.already.length} already on the list.`);
  }
  if (result.invalid.length > 0) {
    parts.push(`${result.invalid.length} not an email: ${result.invalid.join(', ')}`);
  }
  return parts.join(' ');
}

function PickList({
  title,
  options,
  selected,
  disabled,
  onToggle,
}: {
  title: string;
  options: { id: string; label: string }[];
  selected: string[];
  disabled: boolean;
  onToggle: (id: string) => void;
}): JSX.Element {
  return (
    <section className="admin-home-card admin-pilot-block">
      <h2 className="admin-home-setting-title">{title}</h2>
      <ul className="admin-pilot-picks">
        {options.map((option) => (
          <li key={option.id}>
            <label>
              <input
                type="checkbox"
                checked={selected.includes(option.id)}
                disabled={disabled}
                onChange={() => onToggle(option.id)}
              />
              {option.label}
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AdminPilotAccessPage(): JSX.Element {
  const { currentUser } = useAppState();
  const isAdmin = Boolean(currentUser?.admin) || isAdminUser(currentUser);

  const [labs, setLabs] = useState<string[]>([]);
  const [minors, setMinors] = useState<string[]>([]);
  const [members, setMembers] = useState<PilotMember[]>([]);
  const [emails, setEmails] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [peopleNote, setPeopleNote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchPilotAccess(), fetchPilotMembers()])
      .then(([access, people]) => {
        if (cancelled) return;
        setLabs(access.labCategories);
        setMinors(access.minorIds);
        setMembers(people);
        applyPilotAccess(access);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e, 'Could not load pilot access'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!isAdmin) {
    return <Navigate to="/profile" replace />;
  }

  function toggle(list: string[], id: string, setList: (next: string[]) => void): void {
    setSaved(false);
    setList(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  async function onSave(): Promise<void> {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const access = await savePilotAccess({ labCategories: labs, minorIds: minors });
      setLabs(access.labCategories);
      setMinors(access.minorIds);
      applyPilotAccess(access);
      setSaved(true);
    } catch (e: unknown) {
      setError(errorMessage(e, 'Could not save pilot access'));
    } finally {
      setSaving(false);
    }
  }

  async function onAddPeople(): Promise<void> {
    setAdding(true);
    setError(null);
    setPeopleNote(null);
    try {
      const result = await addPilotMembers(emails);
      setMembers(result.members);
      setPeopleNote(addSummary(result));
      if (result.invalid.length === 0) setEmails('');
    } catch (e: unknown) {
      setError(errorMessage(e, 'Could not add those emails'));
    } finally {
      setAdding(false);
    }
  }

  async function onRemovePerson(email: string): Promise<void> {
    setError(null);
    setPeopleNote(null);
    try {
      setMembers(await removePilotMember(email));
    } catch (e: unknown) {
      setError(errorMessage(e, 'Could not remove that email'));
    }
  }

  const labOptions = optionsWithCurrent(LAB_OPTIONS, labs);
  const minorOptions = optionsWithCurrent(
    MINORS.map((minor) => ({ id: minor.id, label: minor.name })),
    minors,
  );

  return (
    <div className="app-page feedback-dash admin-pilot-page">
      <header className="feedback-dash-header">
        <p className="spark-primer-crumb">
          <Link to="/admin">Admin</Link>
          <span aria-hidden> / </span>
          Pilot access
        </p>
        <h1 className="feedback-dash-title">Pilot access</h1>
        <p className="feedback-dash-lead">
          Which tracks and projects a pilot can open, and who is on the pilot list.
        </p>
      </header>

      {error ? (
        <p className="profile-setting-status profile-setting-status--error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="admin-pilot-access-grid">
        <PickList
          title="Track access"
          options={labOptions}
          selected={labs}
          disabled={loading || saving}
          onToggle={(id) => toggle(labs, id, setLabs)}
        />
        <PickList
          title="Project access"
          options={minorOptions}
          selected={minors}
          disabled={loading || saving}
          onToggle={(id) => toggle(minors, id, setMinors)}
        />
      </div>
      <div className="admin-pilot-actions">
        <button type="button" className="admin-btn" disabled={loading || saving} onClick={() => void onSave()}>
          {saving ? 'Saving…' : 'Save access'}
        </button>
        {saved ? <span className="profile-setting-status">Saved</span> : null}
      </div>

      <section className="admin-home-card admin-pilot-block admin-pilot-people-block">
        <h2 className="admin-home-setting-title">People</h2>
        <p>
          Paste emails separated by commas. Accounts that already exist become pilots.
          The others become pilots when they sign up.
        </p>
        <textarea
          className="admin-pilot-emails"
          value={emails}
          placeholder="ada@college.edu, grace@college.edu"
          disabled={loading || adding}
          onChange={(event) => setEmails(event.target.value)}
        />
        <div className="admin-pilot-actions">
          <button
            type="button"
            className="admin-btn"
            disabled={loading || adding || emails.trim() === ''}
            onClick={() => void onAddPeople()}
          >
            {adding ? 'Adding…' : 'Add people'}
          </button>
          <span className="profile-setting-status">
            {members.length === 1 ? '1 person on the pilot' : `${members.length} people on the pilot`}
          </span>
        </div>
        {peopleNote ? <p className="profile-setting-status">{peopleNote}</p> : null}
        {members.length > 0 ? (
          <ul className="admin-pilot-member-list">
            {members.map((member) => (
              <li key={member.email} className="admin-pilot-member">
                <span>
                  <strong>{member.name || member.email}</strong>
                  {member.name ? <span className="admin-pilot-member-email">{member.email}</span> : null}
                  <span className="admin-pilot-member-state">{memberState(member)}</span>
                </span>
                <button
                  type="button"
                  className="admin-btn admin-btn--reject"
                  onClick={() => void onRemovePerson(member.email)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="profile-setting-status">No one is on the pilot yet.</p>
        )}
      </section>
    </div>
  );
}
