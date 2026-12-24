import { tick } from '@/lib/updates/send.js';

export const maxDuration = 300;
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Forbidden', { status: 403 });
  }
  await tick();
  return new Response('ok');
}
