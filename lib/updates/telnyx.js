export const live = () => process.env.SENDING_ENABLED === 'true';

export async function telnyx(path, body) {
  const isForm = body instanceof FormData;
  const res = await fetch(`https://api.telnyx.com/v2${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.TELNYX_API_KEY}`,
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
    },
    body: isForm ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.errors?.[0]?.detail || json.errors?.[0]?.title || `Telnyx error ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return json.data ?? {};
}

export const sendText = (to, text) => telnyx('/messages', {
  from: process.env.FROM_NUMBER, to, text,
  webhook_url: `${process.env.APP_URL}/api/updates/telnyx/sms`,
});

export async function uploadRecording(name, bytes) {
  const form = new FormData();
  form.append('media_name', name);
  form.append('ttl_secs', String(7 * 86400));
  form.append('media', new Blob([bytes], { type: 'audio/wav' }), `${name}.wav`);
  await telnyx('/media', form);
}

export const dial = (to, { mediaName, state, commandId }) => telnyx('/calls', {
  connection_id: process.env.TELNYX_CONNECTION_ID,
  from: process.env.FROM_NUMBER,
  to,
  webhook_url: `${process.env.APP_URL}/api/updates/telnyx/voice`,
  media_name: mediaName,
  client_state: state,
  command_id: commandId,
  answering_machine_detection: 'premium',
  timeout_secs: 60,
  time_limit_secs: 300,
});
