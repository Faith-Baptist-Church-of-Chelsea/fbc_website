import { query, tx } from './db.js';
import { initialState, outcome, readClientState, step } from './call-flow.js';
import { sendText, telnyx } from './telnyx.js';
import { normalizePhone } from './phone.js';

export async function handleVoice(event) {
  const { id: eventId, event_type: type = '', payload = {} } = event.data ?? {};
  const { deliveryId } = readClientState(payload.client_state);
  if (!deliveryId) return false;

  const result = await tx(async (q) => {
    const [row] = await q(
      `select d.*, m.media_name from deliveries d join messages m on m.id=d.message_id
       where d.id=$1 for update of d`, [deliveryId]);
    if (!row || row.status !== 'sending') return null;
    if (type === 'call.hangup') {
      const end = outcome(row.flow ?? initialState(), payload.hangup_cause, row.attempts);
      await q(`update deliveries set status=$2, detail=$3, next_attempt_at=now() + interval '10 minutes', updated_at=now() where id=$1`,
        [row.id, end.status, end.detail]);
      return { actions: [], ended: true };
    }
    const next = step(row.flow, type, payload, { deliveryId, mediaName: row.media_name, eventId });
    await q(`update deliveries set flow=$2, updated_at=now() where id=$1`, [row.id, JSON.stringify(next.state)]);
    return { actions: next.actions };
  });

  for (const action of result?.actions ?? []) {
    await telnyx(`/calls/${payload.call_control_id}/actions/${action.name}`, action.body)
      .catch((e) => console.error(`Call ${deliveryId} ${action.name}: ${e.message}`));
  }
  return Boolean(result?.ended);
}

const STOP = ['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'REVOKE', 'OPTOUT'];

export async function handleSms(event, reply = sendText) {
  const { event_type: type, payload = {} } = event.data ?? {};

  if (type === 'message.finalized') {
    const status = payload.to?.[0]?.status;
    const failed = ['sending_failed', 'delivery_failed'].includes(status);
    if (status === 'delivered' || failed) {
      await query(`update deliveries set status=$2, detail=$3, updated_at=now() where provider_id=$1`,
        [payload.id, failed ? 'failed' : 'delivered', failed ? payload.errors?.[0]?.title ?? 'Text not delivered' : null]);
    } else if (status) {
      await query(`update deliveries set status='unconfirmed', detail='Carrier did not confirm' where provider_id=$1 and status='sending'`, [payload.id]);
    }
    return;
  }
  if (type !== 'message.received') return;

  const phone = normalizePhone(payload.from?.phone_number);
  if (!phone) return;
  const text = String(payload.text ?? '').trim();
  const fresh = await query(
    `insert into inbound (provider_id, phone, body) values ($1,$2,$3) on conflict do nothing returning id`,
    [payload.id, phone, text.slice(0, 1600)]);
  if (!fresh.length) return; // delivered twice

  const [first = '', ...rest] = text.split(/\s+/);
  const word = first.toUpperCase().replace(/[^A-Z]/g, '');
  const keyword = (process.env.SIGNUP_KEYWORD || 'JOIN').toUpperCase();
  const handled = () => query('update inbound set answered=true where id=$1', [fresh[0].id]);

  if (STOP.includes(word) && !rest.length) {
    await query(`insert into contacts (phone, opted_out, source) values ($1, true, 'text')
                 on conflict (phone) do update set opted_out=true`, [phone]);
    await handled(); // the carrier sends the STOP confirmation
  } else if (word === keyword || ((word === 'START' || word === 'UNSTOP') && !rest.length)) {
    const name = word === keyword ? rest.join(' ').slice(0, 100) : '';
    await query(`insert into contacts (phone, name, source) values ($1,$2,'text')
                 on conflict (phone) do update set opted_out=false,
                 name=case when contacts.name='' then excluded.name else contacts.name end`, [phone, name]);
    await handled();
    await reply(phone, 'Faith Baptist Church of Chelsea: you are signed up for church updates by text and phone. Msg frequency varies. Msg and data rates may apply. Reply STOP to stop, HELP for help.');
  } else if (word === 'HELP' && !rest.length) {
    await handled();
    await reply(phone, 'Faith Baptist Church of Chelsea updates. For help call (734) 433-1356. Reply STOP to stop.');
  }
}
