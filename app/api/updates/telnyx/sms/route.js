import { handleSms } from '@/lib/updates/webhooks.js';
import { readTelnyx } from '@/lib/updates/inbound.js';

export async function POST(request) {
  const event = await readTelnyx(request);
  if (!event) return new Response('Forbidden', { status: 403 });
  await handleSms(event);
  return new Response('ok');
}
