// Who is signed in: Hammad, somebody with an account of their own, or a guest
// whose files and settings are thrown away when they log off.
import { accounts, guest, readAs, user } from './storage.js';
import { person } from '../content.js';

export const isGuest = guest, isOwner = !guest && !user, isAdmin = !guest && user?.type !== 'limited';
export const ownerName = person.name;
/** The record of the account that is signed in, as it is now, or null for Hammad and the guest. */
export const current = () => (user ? accounts().find((a) => a.id === user.id) || user : null);
export let fullName, shortName;
export function renamed() { fullName = guest ? 'Guest' : current()?.name || person.name; shortName = guest || user ? fullName : person.name.split(' ')[0]; }
renamed();

const clear = () => { try { for (const k of Object.keys(sessionStorage)) if (k.startsWith('xp.guest')) sessionStorage.removeItem(k); } catch { /* storage is blocked, so a guest left nothing */ } };
if (!guest) clear(); // what a guest's page still wrote while it was closing

/** Whether the Welcome screen offers the Guest account. */
export const guestIsOn = (settings) => guest || settings.get('guestAccount');
/** Everybody else the Welcome screen offers: { id: null for Hammad, an account's id, or 'guest'; name, picture, own: a picture of their own, pass }. */
export function others(settings) {
  const face = (id) => { const p = readAs(id, 'settings')?.userPicture, own = p === 'own' && readAs(id, 'picture'); return { picture: typeof p === 'string' ? p : 'person', own: typeof own === 'string' && own.startsWith('data:image/') ? own : null }; };
  return [...(isOwner ? [] : [{ id: null, name: person.name, ...face(null) }]), ...accounts().filter((a) => a.id !== user?.id).map((a) => ({ ...a, ...face(a.id) })), ...(!guest && settings.get('guestAccount') ? [{ id: 'guest', name: 'Guest', picture: 'palm', own: null }] : [])];
}

/**
 * Changes who is using Windows. Each user has a place of their own for what is
 * saved, so the page starts again. How: 'in' signs in at once, 'welcome' stops
 * at the Welcome screen, and '' starts the computer.
 */
export function become(id, how) {
  clear();
  try {
    if (id && id !== 'guest') sessionStorage.setItem('xp.user', id); else sessionStorage.removeItem('xp.user');
    if (id === 'guest') { sessionStorage.setItem('xp.guest', '1'); sessionStorage.setItem('xp.guest.settings', JSON.stringify({ userPicture: 'palm' })); }
    if (how) sessionStorage.setItem('xp.signin', how);
  } catch { return false; }
  location.reload(); return true;
}
/** How this page was asked to start, asked once. */
export function howToStart() { try { const how = sessionStorage.getItem('xp.signin'); sessionStorage.removeItem('xp.signin'); return how; } catch { return null; } }
