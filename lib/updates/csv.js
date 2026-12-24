import { normalizePhone } from './phone.js';

function rows(text) {
  const out = [[]];
  let cell = '', quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === '\t') { out.at(-1).push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      out.at(-1).push(cell); cell = ''; out.push([]);
    } else cell += c;
  }
  out.at(-1).push(cell);
  return out.filter((r) => r.some((v) => v.trim()));
}

// Reads a contact export: finds the phone column and any name columns.
export function parseContacts(text) {
  const all = rows(text);
  if (!all.length) return { contacts: [], skipped: 0 };
  const head = all[0].map((h) => h.trim().toLowerCase());
  const hasHeader = !all[0].some((v) => normalizePhone(v));
  const find = (re) => (hasHeader ? head.findIndex((h) => re.test(h)) : -1);
  const phoneCol = find(/phone|mobile|cell|number/);
  const first = find(/first/), last = find(/last/), full = find(/^(full )?name$|contact name/);
  const contacts = new Map();
  let skipped = 0;
  for (const r of all.slice(hasHeader ? 1 : 0)) {
    const at = phoneCol >= 0 ? phoneCol : r.findIndex((v) => normalizePhone(v));
    const phone = normalizePhone(r[at]);
    if (!phone) { skipped++; continue; }
    const name = hasHeader
      ? (full >= 0 ? r[full] : [r[first], r[last]].filter(Boolean).join(' '))
      : r.filter((_, i) => i !== at).join(' ');
    contacts.set(phone, { phone, name: (name ?? '').trim().slice(0, 100) });
  }
  return { contacts: [...contacts.values()], skipped };
}
