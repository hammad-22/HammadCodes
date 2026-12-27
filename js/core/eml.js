// Saved mail messages (.eml): written as plain UTF-8 text, and read with the encodings other programs use.
const LINE = '\r\n', utf8 = new TextEncoder(), DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const clean = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim(), two = (n) => String(n).padStart(2, '0');
const b64 = (s) => btoa(String.fromCharCode(...utf8.encode(s)));
/** A header value with other letters than plain ones, in pieces no longer than a header word may be. */
const word = (s) => { if (/^[\x20-\x7e]*$/.test(s)) return s; const out = []; let part = ''; for (const c of s) { if (utf8.encode(part + c).length > 42) { out.push(part); part = ''; } part += c; } out.push(part); return out.map((p) => `=?utf-8?B?${b64(p)}?=`).join(`${LINE} `); };
const people = (s) => clean(s).split(/[;,]/).map((p) => p.trim()).filter(Boolean).map((p) => { const m = /^(.*?)\s*<([^<>]*)>$/.exec(p); return m && m[1] ? `${word(m[1])} <${m[2]}>` : p; }).join(', ');

/** { from, to, cc, subject, at, body } to a file. */
export function writeEml(m) {
  const d = new Date(m.at || 0), head = [['From', people(m.from)], ['To', people(m.to)], ['Cc', people(m.cc)], ['Subject', word(clean(m.subject))], ['Date', m.at ? `${DAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())} +0000` : '']].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
  return [...head, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset="utf-8"', 'Content-Transfer-Encoding: 8bit', '', String(m.body ?? '').replace(/\r?\n/g, LINE)].join(LINE);
}

const text = (bytes, charset) => { try { return new TextDecoder(charset || 'utf-8').decode(bytes); } catch { return new TextDecoder().decode(bytes); } };
const from64 = (s) => { try { return Uint8Array.from(atob(s.replace(/[^A-Za-z0-9+/=]/g, '')), (c) => c.charCodeAt(0)); } catch { return null; } };
const quoted = (s) => { const out = []; for (let i = 0; i < s.length; i++) { const x = /^=([0-9A-Fa-f]{2})/.exec(s.slice(i, i + 3)); if (x) { out.push(parseInt(x[1], 16)); i += 2; } else { const c = s.codePointAt(i); out.push(...utf8.encode(String.fromCodePoint(c))); if (c > 0xffff) i++; } } return Uint8Array.from(out); };
const words = (s) => s.replace(/(=\?[^?\s]+\?[bq]\?[^?]*\?=)\s+(?==\?)/gi, '$1').replace(/=\?([^?\s]+)\?([bq])\?([^?]*)\?=/gi, (all, set, how, t) => { const b = how.toLowerCase() === 'b' ? from64(t) : quoted(t.replace(/_/g, ' ')); return b ? text(b, set) : all; });
function split(raw) {
  const at = raw.search(/\n\n/), head = {}, top = at < 0 ? raw : raw.slice(0, at);
  for (const l of top.replace(/\n[ \t]+/g, ' ').split('\n')) { const m = /^([\w-]+):\s*(.*)$/.exec(l); if (m) head[m[1].toLowerCase()] ??= m[2].trim(); }
  return { head, body: at < 0 ? '' : raw.slice(at + 2) };
}
/** The words of a message body, whichever way it was packed. Null when it holds none. */
function words_(head, body, deep = 0) {
  const type = head['content-type'] || 'text/plain', param = (n) => new RegExp(`${n}\\s*=\\s*(?:"([^"]*)"|([^;\\s]+))`, 'i').exec(type)?.slice(1).find(Boolean), kind = type.split(';')[0].trim().toLowerCase();
  if (kind.startsWith('multipart/')) {
    const edge = param('boundary'); if (!edge || deep > 5) return null;
    const parts = `\n${body}`.split(`\n--${edge}`).slice(1).filter((p) => !p.startsWith('--')).map((p) => split(p.replace(/^[^\n]*\n/, '')));
    const plain = parts.filter((p) => /^text\/plain/i.test(p.head['content-type'] || 'text/plain') && !/^attachment/i.test(p.head['content-disposition'] || ''));
    for (const p of [...plain, ...parts]) { const t = words_(p.head, p.body, deep + 1); if (t !== null) return t; }
    return null;
  }
  if (!kind.startsWith('text/') || /^attachment/i.test(head['content-disposition'] || '')) return null;
  const how = (head['content-transfer-encoding'] || '').toLowerCase(), t = how === 'base64' ? text(from64(body) || new Uint8Array(), param('charset')) : how === 'quoted-printable' ? text(quoted(body.replace(/=[ \t]*\n/g, '')), param('charset')) : body;
  return (kind === 'text/html' ? t.replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/(p|div|tr|h\d)>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&(nbsp|lt|gt|quot|amp);/g, (x, n) => ({ nbsp: ' ', lt: '<', gt: '>', quot: '"', amp: '&' })[n]) : t).replace(/\r\n?/g, '\n');
}
/** A file to { from, to, cc, subject, at, body }, or null when it is not a message. */
export function readEml(raw) {
  const { head, body } = split(String(raw).replace(/\r\n?/g, '\n').replace(/^\n+/, '')); if (!head.from && !head.to && !head.subject) return null;
  const at = Date.parse(head.date || ''), who = (k) => words(head[k] || '').replace(/>\s*,\s*/g, '>; ');
  return { from: who('from'), to: who('to'), cc: who('cc'), subject: words(head.subject || ''), at: Number.isFinite(at) ? at : 0, body: (words_(head, body) ?? '').trimEnd() };
}
