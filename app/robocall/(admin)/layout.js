import Link from 'next/link';
import { requireUser } from '@/lib/updates/auth.js';
import { live } from '@/lib/updates/telnyx.js';
import { logout } from '@/app/robocall/actions.js';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }) {
  await requireUser();
  return (
    <>
      <header>
        <div className="bar">
          <img className="logo" src="/images/logo-header.png" alt="Faith Baptist Church" />
          <nav>
            <Link href="/robocall">Send</Link>
            <Link href="/robocall/history">History</Link>
            <Link href="/robocall/contacts">Contacts</Link>
            <Link href="/robocall/replies">Replies</Link>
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
