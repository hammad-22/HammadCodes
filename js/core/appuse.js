// How often each program is opened, and which program opens which kind of file.
export const howOften = (times) => (times >= 10 ? 'frequently' : times >= 4 ? 'occasionally' : 'rarely');

const name = (a, b) => a.name.localeCompare(b.name);
export const SORTS = {
  name: ['Name', () => name],
  often: ['Frequency of Use', (use) => (a, b) => (use[b.id]?.[0] || 0) - (use[a.id]?.[0] || 0) || name(a, b)],
  last: ['Date Last Used', (use) => (a, b) => (use[b.id]?.[1] || '').localeCompare(use[a.id]?.[1] || '') || name(a, b)],
};

/** The kinds of files that Set Program Access and Defaults asks about. */
export const KINDS = [
  { id: 'web', label: 'Choose a default program for web pages:', exts: ['htm', 'html', 'url'] },
  { id: 'pictures', label: 'Choose a default program for pictures:', exts: ['bmp', 'gif', 'jpeg', 'jpg', 'png', 'webp'] },
  { id: 'text', label: 'Choose a default program for text files:', exts: ['css', 'csv', 'ini', 'js', 'json', 'log', 'md', 'txt'] },
  { id: 'documents', label: 'Choose a default program for documents:', exts: ['doc', 'rtf'] },
  { id: 'sounds', label: 'Choose a default program for recorded sounds:', exts: ['wav'] },
];
/** The one program that opens every file of a kind now, or null when they differ. */
export function currentFor(kind, openerOf) {
  const ids = new Set(kind.exts.map(openerOf)); return ids.size === 1 ? [...ids][0] : null;
}
