import { ReplyForm } from '@/components/updates/Forms.js';
import { requireUser } from '@/lib/updates/auth.js';
import { query } from '@/lib/updates/db.js';
import { prettyPhone } from '@/lib/updates/phone.js';
import { show } from '@/lib/updates/time.js';

export default async function Replies() {
  await requireUser();
  const rows = await query(
    `select i.*, c.name from inbound i left join contacts c on c.phone=i.phone order by i.at desc limit 100`);
  return (
    <>
      <h1>Replies</h1>
      {!rows.length && <div className="card"><p className="muted">No texts have come in.</p></div>}
      {rows.map((r) => (
        <div className="card" key={r.id}>
          <strong>{r.name || prettyPhone(r.phone)}</strong> <span className="muted">{show(r.at)}</span>
          <p style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>
          {r.answered ? <span className="muted">Handled</span> : <ReplyForm id={r.id} />}
        </div>))}
    </>
  );
}
