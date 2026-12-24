// The scheduler. Safe to run as often as you like, from several places at once:
// every delivery is claimed in the database before anything is sent.
import { randomBytes } from 'node:crypto';
import { query, tx } from './db.js';
import { clientState } from './call-flow.js';
import { dial, live, sendText, uploadRecording } from './telnyx.js';
import { inSendingHours, localDay } from './time.js';

export const textWithFooter = (body) => `${body.trim()}\nReply STOP to stop.`;

async function start(message) {
  let mediaName = null;
  if (message.kind === 'call' && live()) {
    mediaName = `msg-${message.id}-${randomBytes(6).toString('hex')}`;
    await uploadRecording(mediaName, message.audio); // loaded before any call goes out
  }
  await tx(async (q) => {
    const claimed = await q(
      `update messages set status='sending', media_name=$2 where id=$1 and status='scheduled' returning id`,
      [message.id, mediaName]);
    if (!claimed.length) return;
    await q(`insert into deliveries (message_id, contact_id, name, phone)
             select $1, id, name, phone from contacts where not opted_out
             on conflict do nothing`, [message.id]);
  });
}

async function deliver(row) {
  if (!live()) {
    return query(`update deliveries set status='simulated', detail='Test mode: nothing was sent', updated_at=now() where id=$1`, [row.id]);
  }
  try {
    if (row.kind === 'text') {
      const sent = await sendText(row.phone, textWithFooter(row.body));
      await query(`update deliveries set provider_id=$2, updated_at=now() where id=$1`, [row.id, sent.id]);
    } else {
      await dial(row.phone, {
        mediaName: row.media_name, state: clientState(row.id, 1), commandId: `d${row.id}-a${row.attempts}`,
      });
    }
  } catch (error) {
    // Too busy: put it back. Anything else is reported, never silently resent.
    const again = error.status === 429;
    await query(
      `update deliveries set status=$2, detail=$3, attempts=attempts-$4,
       next_attempt_at=now() + interval '20 seconds', updated_at=now() where id=$1 and status='sending'`,
      [row.id, again ? 'queued' : 'failed', error.message.slice(0, 200), again ? 1 : 0]);
  }
}

async function claim(kind, limit) {
  if (limit <= 0) return [];
  return query(
    `update deliveries d set status='sending', attempts=attempts+1, flow=null, updated_at=now()
     from messages m where m.id=d.message_id and d.id in (
       select d2.id from deliveries d2 join messages m2 on m2.id=d2.message_id
       where d2.status='queued' and d2.next_attempt_at <= now() and m2.status='sending' and m2.kind=$1
         and not exists (select 1 from contacts c where c.phone=d2.phone and c.opted_out)
       order by d2.id limit $2 for update of d2 skip locked)
     returning d.*, m.kind, m.body, m.media_name`, [kind, limit]);
}

export async function tick(now = new Date()) {
  // No result after 15 minutes: say so instead of guessing (a resend could double-call).
  await query(`update deliveries set status='failed', detail='No result came back', updated_at=now()
               where status='sending' and updated_at < now() - interval '15 minutes'`);
  await query(`update deliveries set status='skipped', detail='Opted out', updated_at=now()
               where status='queued' and phone in (select phone from contacts where opted_out)`);

  if (inSendingHours(now)) {
    const due = await query(`select * from messages where status='scheduled' and send_at <= $1 order by send_at`, [now]);
    for (const message of due) await start(message).catch((e) => console.error(`Message ${message.id}: ${e.message}`));

    const [{ count }] = await query(
      `select count(*)::int as count from deliveries d join messages m on m.id=d.message_id
       where d.status='sending' and m.kind='call'`);
    const calls = await claim('call', Number(process.env.MAX_ACTIVE_CALLS || 10) - count);
    for (const row of calls) await deliver(row);
    for (const row of await claim('text', 60)) await deliver(row);
  }

  // A retry never spills into another day: an old announcement is worse than none.
  const open = await query(`select id, send_at from messages where status='sending'`);
  for (const m of open) {
    if (localDay(new Date(m.send_at)) < localDay(now)) {
      await query(`update deliveries set status='failed', detail='Sending hours ended' where message_id=$1 and status='queued'`, [m.id]);
    }
  }
  await query(`update messages m set status='done' where status='sending' and not exists
               (select 1 from deliveries d where d.message_id=m.id and d.status in ('queued','sending'))`);
}
