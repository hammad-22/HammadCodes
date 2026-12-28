// What a saved setting of a larger program must look like. Settings are checked
// before anyone signs in, so this stays apart from the programs themselves.
export const POSTS = 40, TEXT = 300, NAME = 20; // HyperTerminal's bulletin board
export const isMemory = (v) => !!v && typeof v === 'object' && Number.isInteger(v.calls) && v.calls >= 0 && typeof v.name === 'string' && v.name.length <= NAME && Array.isArray(v.posts) && v.posts.length <= POSTS && v.posts.every((p) => p && typeof p.who === 'string' && p.who.length <= NAME && Number.isFinite(p.at) && typeof p.text === 'string' && p.text.length <= TEXT) && (v.best === null || (typeof v.best === 'object' && typeof v.best.who === 'string' && v.best.who.length <= NAME && Number.isFinite(v.best.score)));

/** The papers of Windows Journal. */
export const PAPERS = { college: 'Ruled', wide: 'Ruled, wide', graph: 'Graph', dots: 'Dots', music: 'Music', blank: 'Blank' };
// A stroke is { c: color, w: width, m: 1 for a highlighter, p: [x, y, pressure, x, y, pressure, ...] }.
export const isStroke = (s) => !!s && typeof s === 'object' && /^#[0-9a-f]{6}$/i.test(s.c) && s.w >= 0.5 && s.w <= 40 && (s.m === undefined || s.m === 1) && Array.isArray(s.p) && s.p.length >= 3 && s.p.length <= 9000 && s.p.length % 3 === 0 && s.p.every(Number.isFinite);
