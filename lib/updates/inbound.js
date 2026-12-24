import { isFromTelnyx } from './signature.js';

export async function readTelnyx(request) {
  const raw = await request.text();
  const headers = Object.fromEntries(request.headers);
  if (!process.env.TELNYX_PUBLIC_KEY || !isFromTelnyx(raw, headers, process.env.TELNYX_PUBLIC_KEY)) return null;
  return JSON.parse(raw);
}
