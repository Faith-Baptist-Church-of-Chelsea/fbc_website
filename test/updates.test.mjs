import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

process.env.PGLITE_DIR = mkdtempSync(`${tmpdir()}/church-test-`);
delete process.env.UPDATES_DATABASE_URL;
process.env.SENDING_ENABLED = 'false';
const { query, close } = await import('../lib/updates/db.js');
const { tick } = await import('../lib/updates/send.js');
const { handleSms, handleVoice } = await import('../lib/updates/webhooks.js');
const { step, outcome, clientState } = await import('../lib/updates/call-flow.js');
const { parseContacts } = await import('../lib/updates/csv.js');
const { fromLocalInput, inSendingHours } = await import('../lib/updates/time.js');
after(() => close());

const noon = () => fromLocalInput('2027-01-10T12:00');
const sms = (id, phone, text) => ({ data: { event_type: 'message.received', payload: { id, text, from: { phone_number: phone } } } });
const replies = [];
const reply = async (phone, text) => replies.push({ phone, text });

test('reads a contact export', () => {
  const { contacts, skipped } = parseContacts('First Name,Last Name,Phone\n"Ann",Lee,(734) 555-0100\nBob,Ray,123\nAnn,Lee,7345550100\n');
  assert.deepEqual(contacts, [{ phone: '+17345550100', name: 'Ann Lee' }]);
  assert.equal(skipped, 1);
});

test('sending hours follow Michigan time, summer and winter', () => {
  assert.equal(fromLocalInput('2027-01-10T09:00').toISOString(), '2027-01-10T14:00:00.000Z');
  assert.equal(fromLocalInput('2027-07-10T09:00').toISOString(), '2027-07-10T13:00:00.000Z');
  assert.equal(inSendingHours(fromLocalInput('2027-01-10T19:59')), true);
  assert.equal(inSendingHours(fromLocalInput('2027-01-10T20:00')), false);
});

test('join, STOP and a normal reply by text', async () => {
  await handleSms(sms('a', '+17345550101', 'join Test Person'), reply);
  await handleSms(sms('a', '+17345550101', 'join Test Person'), reply);
  assert.equal(replies.length, 1);
  await handleSms(sms('b', '+17345550102', 'JOIN'), reply);
  await handleSms(sms('c', '+17345550102', 'Stop'), reply);
  await handleSms(sms('d', '+17345550101', 'Stop by at 5?'), reply);
  const rows = await query('select phone, name, opted_out from contacts order by phone');
  assert.deepEqual(rows.map((r) => r.opted_out), [false, true]);
  assert.equal(rows[0].name, 'Test Person');
});

test('a scheduled message waits for its time, skips opted-out people, and sends once', async () => {
  const [m] = await query(`insert into messages (kind,title,body,send_at) values ('text','t','Hi',$1) returning id`, [noon()]);
  await tick(fromLocalInput('2027-01-10T11:00'));
  assert.equal((await query('select * from deliveries')).length, 0);
  await Promise.all([tick(noon()), tick(noon())]);
  const rows = await query('select status from deliveries where message_id=$1', [m.id]);
  assert.deepEqual(rows.map((r) => r.status), ['simulated']);
  assert.equal((await query('select status from messages where id=$1', [m.id]))[0].status, 'done');
});

test('call rules: live answer, voicemail, and retry once', () => {
  const ids = { deliveryId: 5, mediaName: 'm' };
  let s = step(null, 'call.answered', {}, ids).state;
  s = step(s, 'call.machine.premium.detection.ended', { result: 'human_residence' }, ids).state;
  const end = step(s, 'call.playback.ended', { status: 'completed', client_state: clientState(5, 1) }, ids);
  assert.equal(end.actions[0].name, 'hangup');
  assert.equal(outcome(end.state, 'normal_clearing', 1).status, 'delivered');

  let v = step(null, 'call.answered', {}, ids).state;
  v = step(v, 'call.machine.premium.detection.ended', { result: 'machine' }, ids).state;
  v = step(v, 'call.playback.ended', { status: 'cancelled_amd', client_state: clientState(5, 1) }, ids).state;
  const beep = step(v, 'call.machine.premium.greeting.ended', { result: 'beep_detected' }, ids);
  assert.deepEqual(beep.actions.map((a) => a.name), ['playback_stop', 'playback_start']);
  v = step(beep.state, 'call.playback.ended', { status: 'completed', client_state: clientState(5, 2) }, ids).state;
  assert.equal(outcome(v, 'normal_clearing', 1).status, 'voicemail');

  assert.equal(outcome(null, 'timeout', 1).status, 'queued');
  assert.equal(outcome(null, 'timeout', 2).status, 'failed');
});

test('a hang-up event records the result for that person', async () => {
  const [m] = await query(`insert into messages (kind,title,send_at,status) values ('call','c',now(),'sending') returning id`);
  const [d] = await query(`insert into deliveries (message_id,name,phone,status,attempts) values ($1,'x','+17345550109','sending',2) returning id`, [m.id]);
  const ended = await handleVoice({ data: { id: 'h', event_type: 'call.hangup', payload: { client_state: clientState(d.id, 1), hangup_cause: 'timeout' } } });
  assert.equal(ended, true);
  assert.equal((await query('select status from deliveries where id=$1', [d.id]))[0].status, 'failed');
});

test('live sending: call limit, webhooks, next call, and no double dialing', async () => {
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    sent.push({ path: new URL(url).pathname, body: init.body instanceof FormData ? null : JSON.parse(init.body) });
    return new Response('{"data":{"id":"x"}}', { status: 200 });
  };
  Object.assign(process.env, { SENDING_ENABLED: 'true', MAX_ACTIVE_CALLS: '1' });
  try {
    await query('delete from contacts');
    await query(`insert into contacts (name,phone) values ('A','+17345550110'),('B','+17345550111')`);
    await query(`update messages set status='done'`);
    const [m] = await query(`insert into messages (kind,title,audio,send_at) values ('call','live',$1,$2) returning id`,
      [Buffer.from('RIFF'), noon()]);
    await Promise.all([tick(noon()), tick(noon())]);
    const dials = () => sent.filter((s) => s.path === '/v2/calls');
    assert.ok(dials().length >= 1 && dials().length <= 2, 'never more than once per person');
    assert.equal(new Set(dials().map((d) => d.body.to)).size, dials().length);
    assert.ok(dials()[0].body.media_name, 'recording goes with the dial request');

    for (let i = 0; i < 2; i++) {
      const [row] = await query(`select id from deliveries where message_id=$1 and status='sending' limit 1`, [m.id]);
      const state = clientState(row.id, 1);
      const emit = (event_type, payload = {}) => handleVoice({ data: { id: `${row.id}-${event_type}`, event_type,
        payload: { call_control_id: 'cc', client_state: state, ...payload } } });
      await emit('call.answered');
      await emit('call.machine.premium.detection.ended', { result: 'human_residence' });
      await emit('call.playback.ended', { status: 'completed' });
      await emit('call.hangup', { hangup_cause: 'normal_clearing' });
      await tick(noon());
    }
    const rows = await query('select status from deliveries where message_id=$1', [m.id]);
    assert.deepEqual(rows.map((r) => r.status), ['delivered', 'delivered']);
    assert.equal(dials().length, 2);
    assert.equal(sent.filter((s) => s.path.endsWith('/actions/hangup')).length, 2);
  } finally {
    globalThis.fetch = realFetch;
    process.env.SENDING_ENABLED = 'false';
  }
});
