// The disk a new visitor starts with.
import { user } from './storage.js';
import { ROOT, TRASH } from './vfs.js';
import { projects, links, resumeText, experience } from '../content.js';

export const IDS = { home: 'home', desktop: 'desktop', documents: 'documents', pictures: 'pictures', music: 'music', projects: 'projects', programs: 'programs', system: 'system', network: 'network' };

export const TRACKS = [
  { id: 'golden-hour', title: 'Golden Hour' },
  { id: 'contact-sheet', title: 'Contact Sheet' },
  { id: 'night-exposure', title: 'Night Exposure' },
];

const A = 'assets/wallpapers/';
const PICTURES = [['meadow', 'Meadow', 126632, 'meadow-1920'], ['golden', 'Golden Hour', 82904, 'golden-2560'], ['night', 'Clear Night', 77320, 'night-2560']];

const DESKTOP_LINKS = [
  ['about', 'About Me'], ['resume', 'Resume'], ['projects', 'My Projects'], ['contact', 'Contact Me'], ['browser', 'Internet Explorer'],
  ['orbit', 'Deep Orbit Pinball'], ['pinball', 'Darkroom Pinball'], ['media', 'Windows Media Player'], ['paint', 'Paint'],
];

export const README = `Welcome to Windows.

This desktop is Hammad Shahid's portfolio. Everything on it works:

  - Resume opens a printable resume.
  - My Projects has Emulsion, RentBack and Foreman.
  - Contact Me has LinkedIn, GitHub, X and email.
  - Deep Orbit Pinball and Darkroom Pinball are under Start > All Programs > Games.

Files you make stay in this browser. To start over, right-click the
desktop, choose Properties, then Settings, Advanced, Reset Windows.

Keyboard shortcuts are listed in Start > Help and Support.
`;

function capitalOneText() {
  const out = [];
  for (const j of experience.filter((e) => e.company === 'Capital One')) {
    out.push(`ROLE:  ${j.role}`, `DATE:  ${j.dates}`, '', ...j.bullets.map((b) => `- ${b}`), '', '');
  }
  return `EMPLOYER:  Capital One\n\n${out.join('\n').trimEnd()}\n\n--- End of File ---\n`;
}

// Shared Documents points at the samples, so everyone finds them there too.
const SHORTCUTS = [['shared-samples', 'Sample Pictures', 'shared-pictures', 'samples'], ['shared-tunes', 'Sample Music', 'shared-music', IDS.music]];

export function seedTree(now = Date.now()) {
  const nodes = {};
  const folder = (id, name, parent, extra = {}) => { nodes[id] = { id, name, type: 'folder', parent, created: now, modified: now, ...extra }; };
  const file = (id, name, parent, content = '', extra = {}) => { nodes[id] = { id, name, type: 'file', parent, content, created: now, modified: now, ...extra }; };
  const sys = { system: true };

  folder(ROOT, 'Local Disk (C:)', null, sys);
  folder(TRASH, 'Recycle Bin', null, sys);
  folder(IDS.home, user?.name || 'Hammad', ROOT, sys);
  folder(IDS.desktop, 'Desktop', IDS.home, sys);
  folder(IDS.documents, 'My Documents', IDS.home, sys);
  folder(IDS.pictures, 'My Pictures', IDS.home, sys);
  folder(IDS.music, 'My Music', IDS.home, sys);
  folder(IDS.projects, 'My Projects', IDS.home, sys);
  folder(IDS.system, 'System', ROOT, sys);
  folder(IDS.network, 'My Network Places', IDS.home, sys);
  folder('shared', 'Shared Documents', ROOT, sys);
  folder('shared-music', 'Shared Music', 'shared', sys);
  folder('shared-pictures', 'Shared Pictures', 'shared', sys);
  folder('startmenu', 'Start Menu', IDS.home, sys);
  folder('startup', 'Startup', 'startmenu', sys);
  for (const l of links.filter((x) => x.id !== 'email')) file(`net-${l.id}`, `Hammad on ${l.label}.url`, IDS.network, l.url);

  for (const [app, name] of DESKTOP_LINKS) file(`lnk-${app}`, name, IDS.desktop, '', { app: { id: app }, link: true });
  file('readme', 'Read Me.txt', IDS.documents, README);
  file('capitalone', 'CapitalOne.txt', IDS.documents, capitalOneText());
  file('resume-doc', 'Resume.doc', IDS.documents, resumeText(), { app: { id: 'resume' } });
  for (const p of projects) file(`url-${p.id}`, `${p.name}.url`, IDS.projects, p.url);
  folder('samples', 'Sample Pictures', IDS.pictures);
  for (const [id, name, bytes, path] of PICTURES) file(`pic-${id}`, `${name}.webp`, 'samples', `asset:${bytes}:${A}${path}.webp`);
  for (const t of TRACKS) file(`trk-${t.id}`, `${t.title}.track`, IDS.music, t.id);
  for (const [id, name, parent, target] of SHORTCUTS) file(id, name, parent, '', { app: { id: 'explorer', args: { folder: target } }, link: true });
  file('core-sys', 'core.sys', IDS.system, 'DO NOT OPEN\n', sys);
  file('social', 'my_social_life.txt', TRASH, 'This file is corrupted.\n', { from: { parent: IDS.documents, path: 'C:\\Hammad\\My Documents', at: now } });
  file('startup-wav', 'startup.track', TRASH, 'golden-hour', { from: { parent: IDS.music, path: 'C:\\Hammad\\My Music', at: now } });
  return { version: 1, nodes };
}

/** The desktop shortcuts and sample pictures Windows comes with. */
export const seedIds = () => [...DESKTOP_LINKS.map(([app]) => `lnk-${app}`), 'samples', ...PICTURES.map(([id]) => `pic-${id}`), ...SHORTCUTS.map(([id]) => id)];

/** Gives a returning visitor today's text in built-in files they never changed. */
export function refreshSeeds(tree, seen = null) {
  const fresh = seedTree().nodes;
  if (!tree.nodes[IDS.network] && tree.nodes[IDS.home]) for (const n of Object.values(fresh)) if (n.id === IDS.network || n.parent === IDS.network) tree.nodes[n.id] = n; // disks from before this folder existed
  if (tree.nodes[IDS.home]) for (const id of ['startmenu', 'startup', 'shared', 'shared-music', 'shared-pictures']) if (!tree.nodes[id]) { const n = fresh[id], taken = Object.values(tree.nodes).find((k) => k.parent === n.parent && k.name.toLowerCase() === n.name.toLowerCase()); if (taken) taken.name += ' (2)'; tree.nodes[id] = n; }
  if (seen) { // something added since their last visit appears once; what they deleted stays deleted
    for (const id of seedIds()) {
      const n = fresh[id], taken = Object.values(tree.nodes).some((k) => k.parent === n.parent && k.name.toLowerCase() === n.name.toLowerCase());
      if (!seen.includes(id) && !tree.nodes[id] && tree.nodes[n.parent] && !taken) tree.nodes[id] = n;
    }
  }
  for (const n of Object.values(tree.nodes)) {
    const now = fresh[n.id];
    if (!now || n.type !== 'file' || n.modified !== n.created) continue;
    n.content = now.content;
    // a shortcut to a program follows the program's name, unless something else has that name
    if (n.link && n.parent === now.parent && n.name !== now.name && !Object.values(tree.nodes).some((k) => k.parent === n.parent && k.name.toLowerCase() === now.name.toLowerCase())) n.name = now.name;
  }
  return tree;
}
