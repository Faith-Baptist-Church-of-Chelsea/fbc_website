// Creates a sign-in, or resets a forgotten password:
//   UPDATES_DATABASE_URL='<production url>' node scripts/add-user.mjs
// Without UPDATES_DATABASE_URL it writes to the local test database (.data) instead.
import { createInterface } from 'node:readline';
import { query, close } from '../lib/updates/db.js';
import { hashPassword } from '../lib/updates/password.js';

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
const ask = (q, hide) => new Promise((resolve) => {
  rl.question(q, (a) => { if (hide) { rl._writeToOutput = (s) => rl.output.write(s); rl.output.write('\n'); } resolve(a); });
  if (hide) rl._writeToOutput = () => {};
});

const email = (await ask('Email: ')).trim().toLowerCase();
const password = await ask('New password (at least 10 characters, hidden): ', true);
rl.close();
if (!email.includes('@') || password.length < 10) {
  console.error('Need a real email and a password of 10 or more characters.');
  process.exit(1);
}
await query(`insert into users (email, password_hash) values ($1,$2)
             on conflict (email) do update set password_hash=excluded.password_hash`, [email, hashPassword(password)]);
await query('delete from sessions where user_id=(select id from users where email=$1)', [email]);
await query('delete from login_attempts where email=$1', [email]);
await close();
console.log(`Saved sign-in for ${email}`);
