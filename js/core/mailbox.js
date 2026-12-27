// The messages and folders of Outlook Express, shared by its windows.
import { formatDate } from './util.js';
import { settings } from './settings.js';
import { person } from '../content.js';
import { writeEml } from './eml.js';

export const LIMIT = 50, BODY = 1500, SUBJECT = 150, WHO = 1000, FOLDER = 40;
export const FOLDERS = [['inbox', 'Inbox', 'mail'], ['outbox', 'Outbox', 'forward'], ['sent', 'Sent Items', 'success'], ['drafts', 'Drafts', 'file'], ['trash', 'Deleted Items', 'recycle']];
/** The usual folders, then the ones the person made. */
export const folders = () => [...FOLDERS, ...settings.get('mailBoxes').map((b) => [b.id, b.name, 'folder'])];
export const isOwn = (id) => settings.get('mailBoxes').some((b) => b.id === id);
export const TO = `${person.name} <${person.email}>`;
export const WELCOME = { id: 'welcome', folder: 'inbox', from: 'Windows XP', subject: 'Welcome to Outlook Express', body: `This is the mail window on ${person.name}'s desktop.\n\nPress Create Mail to write to Hammad. When you press Send, the message opens as a draft in your own email app, and you send it from there. Nothing is sent from this page.\n\nMessages you save stay in this browser, in Drafts.` };
export const all = () => settings.get('mailItems');
export const store = (list) => settings.set('mailItems', list.slice(0, LIMIT));
export const save = (m) => store([m, ...all().filter((x) => x.id !== m.id)]);
export const newId = (kind = 'm') => `${kind}${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
export const byId = (id) => (id === WELCOME.id ? WELCOME : all().find((m) => m.id === id) || null);
const change = (id, part) => store(all().map((x) => (x.id === id ? { ...x, ...part } : x)));
export const moveTo = (id, folder) => { const m = byId(id); if (m && m !== WELCOME && m.folder !== folder) change(id, { folder, ...(folder === 'trash' ? { was: m.folder } : {}) }); };
export const flagged = (m) => (m === WELCOME ? settings.get('mailFlag') : !!m?.flag);
export const setFlag = (m, on) => { if (m === WELCOME) settings.set('mailFlag', on); else change(m.id, { flag: on }); };
export const title = (m) => m.subject || '(no subject)';
const cut = (s, n) => s.slice(0, n);
/** Old words under a new message, as other mail programs mark them. */
const quote = (m) => `\n\n----- Original Message -----\n${m.from ? `From: ${m.from}\n` : ''}${m.to || !m.from ? `To: ${m.to ?? TO}\n` : ''}Subject: ${title(m)}\n\n${m.body.replace(/^/gm, '> ')}`;
export const replyTo = (m) => ({ to: m === WELCOME ? TO : m.from || (m.to ?? TO), subject: cut(`${/^re:/i.test(m.subject) ? '' : 'Re: '}${m.subject}`, SUBJECT), body: settings.get('mailQuote') ? cut(quote(m), BODY) : '', answer: true });
export const forwardOf = (m) => ({ to: '', subject: cut(`${/^fw:/i.test(m.subject) ? '' : 'Fw: '}${m.subject}`, SUBJECT), body: cut(quote(m), BODY), answer: true });
export const printed = (m) => `${m.from ? `From: ${m.from}\n` : ''}${m === WELCOME ? '' : `To: ${m.to ?? TO}\n`}${m.cc ? `Cc: ${m.cc}\n` : ''}${m.at ? `Date: ${formatDate(m.at)}\n` : ''}Subject: ${title(m)}\n\n${m.body}`;
export const emlOf = (m) => writeEml({ ...m, from: m.from || '', to: m === WELCOME ? '' : m.to ?? TO });
