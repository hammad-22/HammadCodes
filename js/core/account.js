// Who is signed in: Hammad, or a guest whose files and settings are thrown
// away when they log off.
import { guest, ownerRead } from './storage.js';
import { person } from '../content.js';

export const isGuest = guest;
export const ownerName = person.name;
export const fullName = guest ? 'Guest' : person.name;
export const shortName = guest ? 'Guest' : person.name.split(' ')[0];

const clear = () => { try { for (const k of Object.keys(sessionStorage)) if (k.startsWith('xp.guest')) sessionStorage.removeItem(k); } catch { /* storage is blocked, so a guest left nothing */ } };
if (!guest) clear(); // what a guest's page still wrote while it was closing

/** Whether the Welcome screen offers the Guest account. */
export const guestIsOn = (settings) => guest || settings.get('guestAccount');
/** The account picture Hammad's account has, seen from the other side. */
export const ownerPicture = () => { const id = ownerRead('settings')?.userPicture; return typeof id === 'string' ? id : 'person'; };

/**
 * Changes who is using Windows. Each user has a place of their own for what is
 * saved, so the page starts again. How: 'in' signs in at once, 'welcome' stops
 * at the Welcome screen, and '' starts the computer.
 */
export function become(toGuest, how) {
  clear();
  try {
    if (toGuest) { sessionStorage.setItem('xp.guest', '1'); sessionStorage.setItem('xp.guest.settings', JSON.stringify({ userPicture: 'palm' })); }
    if (how) sessionStorage.setItem('xp.signin', how);
  } catch { return false; }
  location.reload(); return true;
}
/** How this page was asked to start, asked once. */
export function howToStart() { try { const how = sessionStorage.getItem('xp.signin'); sessionStorage.removeItem('xp.signin'); return how; } catch { return null; } }
