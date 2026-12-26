'use server';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUser, signIn, signOut } from '@/lib/updates/auth.js';
import { query } from '@/lib/updates/db.js';
import { parseContacts } from '@/lib/updates/csv.js';
import { normalizePhone } from '@/lib/updates/phone.js';
import { fromLocalInput, inSendingHours } from '@/lib/updates/time.js';
import { textWithFooter, tick } from '@/lib/updates/send.js';
import { live, sendText } from '@/lib/updates/telnyx.js';

export async function login(_state, form) {
  const error = await signIn(form.get('email'), form.get('password'));
  if (error) return { error, email: form.get('email') };
  redirect('/robocall');
}

export async function logout() {
  await signOut();
  redirect('/robocall/login');
}

export async function createMessage(_state, form) {
  await requireUser();
  const kind = form.get('kind') === 'text' ? 'text' : 'call';
  const later = form.get('when') === 'later';
  const sendAt = later ? fromLocalInput(form.get('sendAt')) : new Date();
  if (!sendAt) return { error: 'Choose a date and time.' };
  if (later && sendAt < new Date()) return { error: 'That time has already passed.' };
  if (!inSendingHours(sendAt)) return { error: 'Messages only go out between 9am and 8pm. Pick a time in that window.' };

  let body = null, audio = null, title;
  if (kind === 'text') {
    body = String(form.get('body') ?? '').trim();
    if (!body) return { error: 'Type the message first.' };
    if (textWithFooter(body).length > 1000) return { error: 'That text is too long.' };
    title = body.slice(0, 60);
  } else {
    const file = form.get('audio');
    if (!file?.size) return { error: 'Record or upload a message first.' };
    if (file.size > 3_500_000) return { error: 'Recording is too long. Keep it under 3 minutes.' };
    audio = Buffer.from(await file.arrayBuffer());
    if (audio.subarray(0, 4).toString() !== 'RIFF') return { error: 'That recording could not be read.' };
    title = String(form.get('title') ?? '').trim().slice(0, 60) || 'Phone message';
  }
  const [{ count }] = await query('select count(*)::int as count from contacts where not opted_out');
  if (!count) return { error: 'There are no contacts to send to yet.' };

  const [message] = await query(
    'insert into messages (kind, title, body, audio, send_at) values ($1,$2,$3,$4,$5) returning id',
    [kind, title, body, audio, sendAt]);
  if (!later) after(() => tick());
  redirect(`/robocall/history/${message.id}`);
}

export async function cancelMessage(form) {
  await requireUser();
  const id = Number(form.get('id'));
  await query(`update messages set status='canceled' where id=$1 and status in ('scheduled','sending')`, [id]);
  await query(`update deliveries set status='skipped', detail='Canceled' where message_id=$1 and status='queued'`, [id]);
  revalidatePath('/robocall/history', 'layout');
}

export async function addContact(_state, form) {
  await requireUser();
  const phone = normalizePhone(form.get('phone'));
  if (!phone) return { error: 'Enter a 10-digit phone number.' };
  const added = await query(
    'insert into contacts (name, phone) values ($1,$2) on conflict do nothing returning id',
    [String(form.get('name') ?? '').trim().slice(0, 100), phone]);
  revalidatePath('/robocall/contacts');
  return added.length ? { ok: 'Added.' } : { error: 'That number is already on the list.' };
}

export async function importContacts(_state, form) {
  await requireUser();
  const file = form.get('file');
  if (!file?.size) return { error: 'Choose a CSV file first.' };
  const { contacts, skipped } = parseContacts(await file.text());
  let added = 0;
  for (const c of contacts) {
    // Never turns texts back on for someone who said STOP.
    const rows = await query(
      `insert into contacts (name, phone, source) values ($1,$2,'import') on conflict do nothing returning id`,
      [c.name, c.phone]);
    added += rows.length;
  }
  revalidatePath('/robocall/contacts');
  return { ok: `Added ${added}. Already on the list: ${contacts.length - added}. Rows without a usable number: ${skipped}.` };
}

export async function removeContact(form) {
  await requireUser();
  // Opted-out people stay on file, so an import cannot add them back.
  await query('delete from contacts where id=$1 and not opted_out', [Number(form.get('id'))]);
  revalidatePath('/robocall/contacts');
}

export async function sendReply(_state, form) {
  await requireUser();
  const id = Number(form.get('id'));
  const body = String(form.get('body') ?? '').trim();
  if (!body) return { error: 'Type a reply first.' };
  const [row] = await query(
    `select i.phone, coalesce(c.opted_out,false) as opted_out from inbound i
     left join contacts c on c.phone=i.phone where i.id=$1`, [id]);
  if (!row) return { error: 'Message not found.' };
  if (row.opted_out) return { error: 'This person said STOP, so they cannot be texted.' };
  if (!live()) return { error: 'Test mode: replies are turned off.' };
  try {
    await sendText(row.phone, body);
  } catch (error) {
    return { error: `Not sent: ${error.message}` };
  }
  await query('update inbound set answered=true where id=$1', [id]);
  revalidatePath('/robocall/replies');
  return { ok: 'Sent.' };
}
