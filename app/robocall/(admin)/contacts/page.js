import { AddContactForm, ImportForm } from '@/components/updates/Forms.js';
import { removeContact } from '@/app/robocall/actions.js';
import { requireUser } from '@/lib/updates/auth.js';
import { query } from '@/lib/updates/db.js';
import { prettyPhone } from '@/lib/updates/phone.js';

export default async function Contacts() {
  await requireUser();
  const rows = await query('select * from contacts order by name, phone');
  return (
    <>
      <h1>Contacts <span>({rows.filter((r) => !r.opted_out).length})</span></h1>
      <div className="card"><h2>Add one person</h2><AddContactForm /></div>
      <div className="card"><h2>Import a list</h2>
        <p className="muted">A CSV file with phone numbers, such as your Dial My Calls export. Import only people who signed up.</p>
        <ImportForm /></div>
      <div className="card table">
        {rows.length ? (
          <table><tbody>{rows.map((r) => (
            <tr key={r.id}><td>{r.name || 'No name'}<div className="muted">{prettyPhone(r.phone)}</div></td>
              <td style={{ textAlign: 'right' }}>{r.opted_out ? <span className="muted">Said STOP</span> : (
                <form action={removeContact}><input type="hidden" name="id" value={r.id} />
                  <button className="link" aria-label={`Remove ${r.name || r.phone}`}>Remove</button></form>)}</td></tr>))}
          </tbody></table>
        ) : <p className="muted">No contacts yet.</p>}
      </div>
    </>
  );
}
