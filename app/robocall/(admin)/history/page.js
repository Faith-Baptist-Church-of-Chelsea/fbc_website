import Link from 'next/link';
import { requireUser } from '@/lib/updates/auth.js';
import { query } from '@/lib/updates/db.js';
import { show } from '@/lib/updates/time.js';

export default async function History() {
  await requireUser();
  const rows = await query(
    `select m.id, m.kind, m.title, m.status, m.send_at,
       count(d.id) filter (where d.status='failed')::int as failed
     from messages m left join deliveries d on d.message_id=m.id
     group by m.id order by m.send_at desc limit 100`);
  return (
    <>
      <h1>History</h1>
      <div className="card table">
        {rows.length ? (
          <table><thead><tr><th>Message</th><th>When</th><th>Status</th></tr></thead><tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td><Link href={`/robocall/history/${m.id}`}>{m.title}</Link><div className="muted">{m.kind === 'call' ? 'Phone call' : 'Text'}</div></td>
                <td>{show(m.send_at)}</td>
                <td>{m.status}{m.failed > 0 && <div className="muted">{m.failed} not reached</div>}</td>
              </tr>))}
          </tbody></table>
        ) : <p className="muted">Nothing sent yet.</p>}
      </div>
    </>
  );
}
