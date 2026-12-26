'use client';
import { useActionState } from 'react';
import { addContact, importContacts, login, sendReply } from '@/app/robocall/actions.js';

const Result = ({ state }) => state?.error
  ? <p className="notice error" role="alert">{state.error}</p>
  : state?.ok ? <p className="notice" role="status">{state.ok}</p> : null;

export function LoginForm() {
  const [state, action, busy] = useActionState(login, null);
  return (
    <form action={action} className="card">
      <Result state={state} />
      <div className="field"><label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" defaultValue={state?.email ?? ''} required /></div>
      <div className="field"><label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}

export function AddContactForm() {
  const [state, action, busy] = useActionState(addContact, null);
  return (
    <form action={action}>
      <Result state={state} />
      <div className="row">
        <input style={{ flex: 1, minWidth: 180 }} type="text" name="name" placeholder="Name" aria-label="Name" />
        <input style={{ flex: 1, minWidth: 180 }} type="tel" name="phone" placeholder="Phone number" aria-label="Phone number" required />
        <button disabled={busy}>Add</button>
      </div>
    </form>
  );
}

export function ImportForm() {
  const [state, action, busy] = useActionState(importContacts, null);
  return (
    <form action={action}>
      <Result state={state} />
      <div className="row">
        <input type="file" name="file" accept=".csv,text/csv" aria-label="CSV file" required />
        <button disabled={busy}>{busy ? 'Importing…' : 'Import'}</button>
      </div>
    </form>
  );
}

export function ReplyForm({ id }) {
  const [state, action, busy] = useActionState(sendReply, null);
  return (
    <form action={action}>
      <Result state={state} />
      <input type="hidden" name="id" value={id} />
      <div className="row">
        <input style={{ flex: 1, minWidth: 180 }} type="text" name="body" aria-label="Reply" placeholder="Write a reply" />
        <button disabled={busy}>Send</button>
      </div>
    </form>
  );
}
