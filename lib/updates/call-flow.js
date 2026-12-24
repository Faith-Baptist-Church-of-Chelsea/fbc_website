// What to do for each call event. Pure: takes the call's saved state, returns the new one.
// Rules proven in call-test: recording starts on answer (sent with the dial request),
// restarts only at a voicemail beep, and hangs up only after the whole message.
const HUMAN = ['human', 'human_residence', 'human_business', 'silence', 'not_sure'];

export const clientState = (deliveryId, pass) => Buffer.from(`${deliveryId}:${pass}`).toString('base64');
export function readClientState(value) {
  const [deliveryId, pass] = Buffer.from(value ?? '', 'base64').toString().split(':').map(Number);
  return { deliveryId, pass };
}

export const initialState = () => ({ pass: 0, finished: 0, who: 'unknown', noBeep: false, cancelled: false, hungUp: false, seen: [] });

export function step(previous, type, payload, { deliveryId, mediaName, eventId }) {
  const call = { ...initialState(), ...previous };
  const actions = [];
  if (eventId && call.seen.includes(eventId)) return { state: call, actions };
  if (eventId) call.seen = [...call.seen, eventId];

  const play = () => {
    call.pass += 1;
    actions.push({ name: 'playback_start', body: {
      media_name: mediaName, client_state: clientState(deliveryId, call.pass),
      command_id: `d${deliveryId}-play-${call.pass}` } });
  };
  const hangUp = () => {
    if (call.hungUp) return;
    call.hungUp = true;
    actions.push({ name: 'hangup', body: { command_id: `d${deliveryId}-hangup` } });
  };
  const machine = type.startsWith('call.machine');

  if (type === 'call.answered') call.pass ||= 1;
  else if (machine && type.endsWith('detection.ended')) {
    if (HUMAN.includes(payload.result)) {
      call.who = 'human';
      if (call.finished >= 1) hangUp();
    } else if (payload.result === 'machine') call.who = 'machine';
    else if (payload.result === 'fax_detected') hangUp();
  } else if (machine && type.endsWith('greeting.ended') && call.pass <= 1) {
    if (payload.result === 'beep_detected') {
      call.who = 'machine';
      call.pass ||= 1;
      actions.push({ name: 'playback_stop', body: { stop: 'all', command_id: `d${deliveryId}-stop` } });
      play();
    } else {
      call.noBeep = true;
      if (call.cancelled || (call.who === 'machine' && call.finished >= 1)) play();
    }
  } else if (type === 'call.playback.ended') {
    const pass = readClientState(payload.client_state).pass || call.pass || 1;
    call.pass ||= 1;
    if (payload.status === 'cancelled_amd') {
      if (pass === 1 && call.pass === 1) {
        call.cancelled = true;
        if (call.noBeep) play();
      }
    } else if ((!payload.status || payload.status === 'completed') && pass === call.pass) {
      call.finished = pass;
      if (pass >= 2 || call.who === 'human') hangUp();
      else if (call.who === 'machine' && call.noBeep) play();
    }
  }
  return { state: call, actions };
}

// Final result once the call has hung up.
export function outcome(state, cause, attempts) {
  const call = { ...initialState(), ...state };
  if (call.finished >= 1) return { status: call.who === 'machine' ? 'voicemail' : 'delivered', detail: null };
  if (call.pass >= 1) return { status: 'failed', detail: 'Hung up before the message finished' };
  const noAnswer = ['timeout', 'no_answer', 'user_busy'].includes(cause);
  if (noAnswer && attempts < 2) return { status: 'queued', detail: 'No answer, will try once more' };
  return { status: 'failed', detail: noAnswer ? 'No answer or busy' : `Call failed (${cause || 'unknown'})` };
}
