// The visitor's own contacts and groups, and business card (.vcf) files.
// Everything stays in this browser.
export const FIELDS = {
  name: [['first', 'First'], ['last', 'Last'], ['nick', 'Nickname'], ['email', 'E-mail address'], ['email2', 'Second e-mail address']],
  home: [['street', 'Street address'], ['city', 'City'], ['state', 'State/Province'], ['zip', 'Zip code'], ['country', 'Country/Region'], ['phone', 'Home phone'], ['mobile', 'Mobile'], ['web', 'Web page']],
  business: [['company', 'Company'], ['title', 'Job title'], ['workPhone', 'Business phone'], ['workWeb', 'Business web page']],
  personal: [['birthday', 'Birthday']],
  other: [['notes', 'Notes']],
};
export const KEYS = Object.values(FIELDS).flat().map(([k]) => k), LONG = 200, NOTES = 1000, MOST = 200;
const text = (v, max) => typeof v === 'string' && v.length <= max;
const isEntry = (c) => !!c && typeof c === 'object' && text(c.id, 30) && !!c.id && (c.group ? c.group === true && text(c.name, LONG) && !!c.name && Array.isArray(c.members) && c.members.length <= MOST && c.members.every((m) => text(m, 30)) && (c.notes === undefined || text(c.notes, NOTES)) : Object.keys(c).every((k) => k === 'id' || KEYS.includes(k)) && KEYS.every((k) => c[k] === undefined || text(c[k], k === 'notes' ? NOTES : LONG)) && !!nameOf(c));
export const isContacts = (v) => Array.isArray(v) && v.length <= MOST && v.every(isEntry) && new Set(v.map((c) => c.id)).size === v.length;

export const nameOf = (c) => (c.group ? c.name : [c.first, c.last].filter(Boolean).join(' ') || c.nick || c.email || c.company || '');
export const isEmail = (s) => /^[^\s@<>,;:"?&]+@[^\s@<>,;:"?&]+\.[^\s@<>,;:"?&]+$/.test(s);
/** The way a person is written in To and Cc. */
export const written = (c) => (c.group || !c.email ? nameOf(c) : nameOf(c) === c.email ? c.email : `${nameOf(c).replace(/[<>,;"]/g, ' ').replace(/\s+/g, ' ').trim()} <${c.email}>`);
const searchable = (c) => [c.name, ...KEYS.map((k) => c[k])].filter(Boolean).join(' ').toLowerCase();
export const matches = (c, words) => words.toLowerCase().split(/\s+/).every((w) => searchable(c).includes(w));

/** Turns what is in To or Cc into addresses. Names, nicknames and groups are looked up in the list. */
export function resolve(line, list) {
  const emails = [], unknown = [], add = (e) => { if (!emails.some((x) => x.toLowerCase() === e.toLowerCase())) emails.push(e); };
  for (const part of line.split(/[;,]/).map((s) => s.trim()).filter(Boolean)) {
    const mail = (/<([^<>]*)>$/.exec(part)?.[1] ?? part).trim();
    if (isEmail(mail)) { add(mail); continue; }
    const q = part.toLowerCase(), hits = list.filter((c) => nameOf(c).toLowerCase() === q || c.nick?.toLowerCase() === q), c = hits.find((x) => x.group || x.email);
    const people = c?.group ? c.members.map((id) => list.find((x) => x.id === id)).filter((x) => x && isEmail(x.email || '')) : c && isEmail(c.email) ? [c] : [];
    if (people.length) people.forEach((x) => add(x.email)); else unknown.push(part);
  }
  return { emails, unknown };
}

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const plain = (s) => s.replace(/\\([\\,;nN])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c)).trim();
const parts = (s) => s.split(/(?<!\\);/).map(plain);
/** One contact as a business card. More web pages than two can go in `links`. */
export function toCard(c, links = []) {
  const v = (k) => esc(c[k] || ''), line = (head, k) => (c[k] ? `${head}:${v(k)}` : null);
  return ['BEGIN:VCARD', 'VERSION:3.0', `FN:${esc(nameOf(c))}`, `N:${v('last')};${v('first')};;;`, line('NICKNAME', 'nick'), line('TITLE', 'title'), line('ORG', 'company'), line('EMAIL;TYPE=INTERNET', 'email'), line('EMAIL;TYPE=INTERNET', 'email2'), line('TEL;TYPE=HOME', 'phone'), line('TEL;TYPE=CELL', 'mobile'), line('TEL;TYPE=WORK', 'workPhone'),
    ['street', 'city', 'state', 'zip', 'country'].some((k) => c[k]) ? `ADR;TYPE=HOME:;;${v('street')};${v('city')};${v('state')};${v('zip')};${v('country')}` : null, line('URL;TYPE=HOME', 'web'), line('URL;TYPE=WORK', 'workWeb'), ...links.map((l) => `URL:${l}`), line('BDAY', 'birthday'), line('NOTE', 'notes'), 'END:VCARD', ''].filter((l) => l !== null).join('\r\n');
}
const soft = (s) => { try { return decodeURIComponent(s.replace(/%/g, '%25').replace(/=([0-9A-F]{2})/gi, '%$1')); } catch { return s; } };
/** Reads every person in a .vcf file. Ids are given by whoever keeps them. */
export function fromCards(file) {
  const out = []; let c = null;
  for (const raw of file.replace(/=\r?\n/g, '').replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    const at = raw.indexOf(':'); if (at < 0) continue;
    const head = raw.slice(0, at).toUpperCase().replace(/^ITEM\d+\./, ''), [name, ...how] = head.split(';'), value = how.some((x) => x.includes('QUOTED-PRINTABLE')) ? soft(raw.slice(at + 1)) : raw.slice(at + 1), is = (t) => how.some((x) => x.replace('TYPE=', '').split(',').includes(t));
    const put = (k, v) => { const x = (v || '').slice(0, k === 'notes' ? NOTES : LONG); if (x && !c[k]) c[k] = x; };
    if (name === 'BEGIN') { c = {}; continue; } if (!c) continue;
    if (name === 'END') { if (!c.first && !c.last && c.full) { const w = c.full.split(' '); c.first = w.shift(); if (w.length) c.last = w.join(' '); } delete c.full; if (nameOf(c)) out.push(c); c = null; continue; }
    if (name === 'N') { const [last, first] = parts(value); put('last', last); put('first', first); } else if (name === 'FN') put('full', plain(value));
    else if (name === 'EMAIL') { const m = plain(value); if (isEmail(m)) put(c.email ? 'email2' : 'email', m); }
    else if (name === 'TEL') put(is('CELL') ? 'mobile' : is('WORK') ? 'workPhone' : 'phone', plain(value)); else if (name === 'URL') put(is('WORK') || c.web ? 'workWeb' : 'web', plain(value));
    else if (name === 'ADR') { const [, , street, city, state, zip, country] = parts(value); Object.entries({ street, city, state, zip, country }).forEach(([k, v]) => put(k, v)); }
    else if (name === 'ORG') put('company', parts(value).filter(Boolean).join(', ')); else if (name === 'BDAY') { const d = /^(\d{4})-?(\d\d)-?(\d\d)/.exec(value); if (d) put('birthday', `${d[1]}-${d[2]}-${d[3]}`); }
    else { const k = { NICKNAME: 'nick', TITLE: 'title', NOTE: 'notes' }[name]; if (k) put(k, plain(value)); }
  }
  return out;
}
