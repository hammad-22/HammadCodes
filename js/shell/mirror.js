// A live copy of the desktop in a frame of the same size as the page, for
// Magnifier and Taskbar Magnifier. Being real text, it stays sharp when enlarged.

/** Fills `frame` and keeps it up to date until `scope` ends. Changes inside `skip` do not count. */
export function mirror(scope, frame, { every = 100, ready = () => {}, skip = null } = {}) {
  const root = document.documentElement, desk = document.getElementById('desk'); let stale = true, pairs = [];
  function paint(from, to) { if (!from.width || !from.height) return; if (to.width !== from.width || to.height !== from.height) { to.width = from.width; to.height = from.height; } const c = to.getContext('2d'); c.clearRect(0, 0, to.width, to.height); try { c.drawImage(from, 0, 0); } catch { /* a canvas that cannot be read stays blank */ } }
  function refresh() {
    stale = false;
    const doc = frame.contentDocument, twin = desk.cloneNode(true);
    const real = desk.getElementsByTagName('*'), made = twin.getElementsByTagName('*');
    const scrolled = [];
    pairs = [];
    for (let i = 0; i < real.length; i++) {
      const a = real[i], b = made[i];
      if (a.scrollTop || a.scrollLeft) scrolled.push([b, a.scrollLeft, a.scrollTop]);
      if (a.tagName === 'CANVAS') pairs.push([a, b]);
      else if (a.tagName === 'SELECT') b.selectedIndex = a.selectedIndex;
      else if (a.tagName === 'IFRAME') { b.removeAttribute('src'); b.removeAttribute('srcdoc'); } // never load a site twice
      else if (a.tagName === 'AUDIO' || a.tagName === 'VIDEO') { b.removeAttribute('src'); b.removeAttribute('autoplay'); }
      if (a === document.activeElement) b.classList.add('mag-focus');
    }
    for (const { name, value } of root.attributes) if (doc.documentElement.getAttribute(name) !== value) doc.documentElement.setAttribute(name, value);
    doc.body.className = document.body.className;
    twin.inert = true;
    const defs = document.getElementById('icon-defs').cloneNode(true);
    doc.body.replaceChildren(defs, twin);
    for (const [a, b] of pairs) paint(a, b);
    for (const [b, x, y] of scrolled) { b.scrollLeft = x; b.scrollTop = y; }
  }
  scope.on(frame, 'load', () => {
    const doc = frame.contentDocument;
    for (const s of document.head.querySelectorAll('link[rel="stylesheet"], style')) doc.head.append(doc.importNode(s, true));
    // Copies are made many times a second, so nothing in them may start moving.
    const still = doc.createElement('style');
    still.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; } .mag-focus { outline: 1px dotted #000; }';
    doc.head.append(still);
    ready();
    const see = new MutationObserver((list) => { if (!skip || list.some((m) => !skip.contains(m.target))) stale = true; });
    see.observe(desk, { subtree: true, childList: true, characterData: true, attributes: true });
    scope.add(() => see.disconnect());
    for (const t of ['input', 'scroll', 'change', 'focusin']) scope.on(document, t, () => { stale = true; }, { capture: true, passive: true });
    scope.interval(() => { if (document.hidden) return; if (stale) refresh(); else for (const [a, b] of pairs) paint(a, b); }, every);
  });
  return { touch: () => { stale = true; } };
}
