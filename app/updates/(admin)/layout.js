import Link from 'next/link';
import { requireUser } from '@/lib/updates/auth.js';
import { live } from '@/lib/updates/telnyx.js';
import { logout } from '@/app/updates/actions.js';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }) {
  await requireUser();
  return (
    <>
      <header>
        <div className="bar">
          <img className="logo" src="/images/logo-header.png" alt="Faith Baptist Church" />
          <nav>
            <Link href="/updates">Send</Link>
            <Link href="/updates/history">History</Link>
            <Link href="/updates/contacts">Contacts</Link>
            <Link href="/updates/replies">Replies</Link>
          </nav>
          <form action={logout}><button className="link">Sign out</button></form>
        </div>
      </header>
      <main>
        {!live() && <p className="notice warn"><strong>Test mode.</strong> Nothing is really called or texted.</p>}
        {children}
      </main>
    </>
  );
}
