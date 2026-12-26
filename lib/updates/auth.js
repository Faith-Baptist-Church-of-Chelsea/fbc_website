import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { query } from './db.js';
import { checkPassword, hashPassword } from './password.js';

const DAYS = 90; // stay signed in, so nobody has to fight the login every week
const digest = (token) => createHash('sha256').update(token).digest('hex');
const DUMMY = hashPassword(randomBytes(8).toString('hex'));

export async function signIn(email, password) {
  email = String(email).trim().toLowerCase();
  const [{ count }] = await query(
    `select count(*)::int as count from login_attempts where email=$1 and at > now() - interval '15 minutes'`, [email]);
  if (count >= 8) return 'Too many tries. Wait 15 minutes and try again.';
  const [user] = await query('select * from users where email=$1', [email]);
  if (!checkPassword(String(password), user?.password_hash ?? DUMMY) || !user) {
    await query('insert into login_attempts (email) values ($1)', [email]);
    return 'That email or password is not right.';
  }
  const token = randomBytes(32).toString('base64url');
  await query(`insert into sessions values ($1,$2, now() + interval '${DAYS} days')`, [digest(token), user.id]);
  await query('delete from login_attempts where email=$1', [email]);
  (await cookies()).set('updates_session', token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    path: '/robocall', maxAge: DAYS * 86400,
  });
  return null;
}

export async function requireUser() {
  const token = (await cookies()).get('updates_session')?.value;
  if (token) {
    const [user] = await query(
      `select u.id, u.email from sessions s join users u on u.id = s.user_id
       where s.token_hash=$1 and s.expires_at > now()`, [digest(token)]);
    if (user) return user;
  }
  redirect('/robocall/login');
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get('updates_session')?.value;
  if (token) await query('delete from sessions where token_hash=$1', [digest(token)]);
  jar.delete({ name: 'updates_session', path: '/robocall' });
}
