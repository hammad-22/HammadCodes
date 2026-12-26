// Environment variables: the ones Windows sets, and the ones you add in
// System Properties. The Command Prompt reads both when it opens.
import { settings } from './settings.js';
import { shortName } from './account.js';

export const systemVars = (vfs) => ({ COMPUTERNAME: settings.get('computerName'), HOMEDRIVE: 'C:', OS: 'Windows_NT', PATH: 'C:\\System', PROMPT: '$P$G', SystemDrive: 'C:', USERNAME: shortName, USERPROFILE: vfs.path('home') });
/** What is wrong with a name for a variable, or null. */
export const badName = (name) => (/^[^\s=%"<>|&^]{1,40}$/.test(name) ? null : 'A name can have up to 40 characters, with no spaces and none of = % " < > | & ^');
/** Yours come last, so one with the name of a Windows variable takes its place. */
export function allVars(vfs) {
  const out = systemVars(vfs);
  for (const [name, value] of Object.entries(settings.get('envVars'))) { const same = Object.keys(out).find((k) => k.toLowerCase() === name.toLowerCase()); if (same) delete out[same]; out[name] = value; }
  return out;
}
