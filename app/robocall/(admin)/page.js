import Link from 'next/link';
import MessageForm from '@/components/updates/MessageForm.js';
import { requireUser } from '@/lib/updates/auth.js';
import { query } from '@/lib/updates/db.js';

export default async function Send() {
  await requireUser();
  const [{ count }] = await query('select count(*)::int as count from contacts where not opted_out');
  return (
    <>
      <h1>Send an <span>update</span></h1>
      {!count && <p className="notice">Start by <Link href="/robocall/contacts">adding your contacts</Link>.</p>}
      <MessageForm count={count} />
    </>
  );
}
