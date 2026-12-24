import { after } from 'next/server';
import { handleVoice } from '@/lib/updates/webhooks.js';
import { readTelnyx } from '@/lib/updates/inbound.js';
import { tick } from '@/lib/updates/send.js';

export const maxDuration = 120;
export async function POST(request) {
  const event = await readTelnyx(request);
  if (!event) return new Response('Forbidden', { status: 403 });
  const callEnded = await handleVoice(event);
  if (callEnded) after(() => tick()); // a line is free: place the next call
  return new Response('ok');
}
