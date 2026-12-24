// Rejects anything that was not really sent by Telnyx.
import { createPublicKey, verify } from 'node:crypto';

export function isFromTelnyx(rawBody, headers, publicKeyBase64, now = Date.now()) {
  const signature = headers['telnyx-signature-ed25519'];
  const timestamp = headers['telnyx-timestamp'];
  if (!signature || !timestamp || Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const key = createPublicKey({
    format: 'der',
    type: 'spki',
    key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(publicKeyBase64, 'base64')]),
  });
  return verify(null, Buffer.from(`${timestamp}|${rawBody}`), key, Buffer.from(signature, 'base64'));
}
