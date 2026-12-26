import { notFound } from 'next/navigation';
import AutoRefresh from '@/components/updates/AutoRefresh.js';
import { cancelMessage } from '@/app/robocall/actions.js';
import { requireUser } from '@/lib/updates/auth.js';
import { query } from '@/lib/updates/db.js';
import { prettyPhone } from '@/lib/updates/phone.js';
import { show } from '@/lib/updates/time.js';

const LABELS = { queued: 'Waiting', sending: 'In progress', delivered: 'Delivered', voicemail: 'Left on voicemail',
  failed: 'Not reached', skipped: 'Skipped', simulated: 'Simulated', unconfirmed: 'Sent, not confirmed' };

export default async function Detail({ params }) {
  await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [message] = await query('select id, kind, title, body, status, send_at from messages where id=$1', [id]);
  if (!message) notFound();
  const rows = await query(
    `select * from deliveries where message_id=$1 order by (status='failed') desc, name, phone`, [id]);
  const totals = rows.reduce((t, r) => ({ ...t, [r.status]: (t[r.status] ?? 0) + 1 }), {});
  const open = message.status === 'scheduled' || message.status === 'sending';
  // eslint-disable-next-line react-hooks/purity -- server component: rendered once per request
  const late = message.status === 'scheduled' && Date.now() - new Date(message.send_at) > 3 * 60000;
  return (
    <>
      {open && <AutoRefresh />}
      <h1>{message.title}</h1>
      <div className="card">
        <p><strong>{message.status}</strong> · {message.kind === 'call' ? 'Phone call' : 'Text'} · {show(message.send_at)}</p>
        {message.body && <p style={{ whiteSpace: 'pre-wrap' }}>{message.body}</p>}
        {late && <p className="notice error" role="alert">This should have started already. Check that the scheduler is running.</p>}
        <p>{Object.entries(totals).map(([s, n]) => `${LABELS[s]}: ${n}`).join(' · ')}</p>
        {open && <form action={cancelMessage}><input type="hidden" name="id" value={id} /><button className="secondary">Cancel what has not gone out</button></form>}
      </div>
      {rows.length > 0 && (
        <div className="card table"><table><thead><tr><th>Person</th><th>Result</th></tr></thead><tbody>
          {rows.map((r) => (
            <tr key={r.id}><td>{r.name || 'No name'}<div className="muted">{prettyPhone(r.phone)}</div></td>
              <td>{LABELS[r.status]}{r.detail && <div className="muted">{r.detail}</div>}</td></tr>))}
        </tbody></table></div>
      )}
    </>
  );
}
