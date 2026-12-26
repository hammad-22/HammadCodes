// The web page that HTML Slide Show Wizard writes. It needs nothing but its own
// folder of pictures, so it also works after it is copied somewhere else.
const safe = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** `slides` is [{ file, name, w, h }]. `style` is 'simple' or 'advanced', which adds small pictures and a timer. */
export function slidePage({ title, author = '', slides, style = 'simple' }) {
  const rich = style === 'advanced', list = JSON.stringify(slides.map((s) => [s.file, s.name])).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safe(title)}</title>
<style>
html, body { height: 100%; margin: 0; }
body { display: flex; flex-direction: column; background: ${rich ? '#101a33' : '#fff'}; color: ${rich ? '#fff' : '#1b2438'}; font: 13px Tahoma, Verdana, sans-serif; }
header { padding: 10px 16px; border-bottom: 2px solid ${rich ? '#3a6bd6' : '#1f5fc9'}; }
h1 { margin: 0; font: bold 19px "Trebuchet MS", Tahoma, sans-serif; } header p { margin: 3px 0 0; opacity: .75; }
main { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; padding: 10px; }
main img { max-width: 100%; max-height: 100%; object-fit: contain; border: 1px solid ${rich ? '#5b77b5' : '#8a93a8'}; }
nav { display: flex; gap: 6px; align-items: center; justify-content: center; flex-wrap: wrap; padding: 8px; }
button { font: inherit; padding: 5px 12px; } #where { min-width: 150px; text-align: center; }
#small { display: flex; gap: 6px; overflow-x: auto; padding: 8px; background: #0a1124; } #small button { flex: none; padding: 2px; border: 2px solid transparent; background: none; } #small button[aria-current] { border-color: #ffc73c; } #small img { display: block; height: 54px; }
</style>
</head>
<body>
<header><h1>${safe(title)}</h1>${author ? `<p>${safe(author)}</p>` : ''}</header>
<main><img id="picture" src="${safe(slides[0].file)}" alt="${safe(slides[0].name)}"></main>
<nav aria-label="Slide show"><button id="back">Previous</button><span id="where" role="status"></span><button id="next">Next</button>${rich ? '<button id="play">Play</button>' : ''}</nav>
${rich ? `<div id="small">${slides.map((s, i) => `<button data-i="${i}" title="${safe(s.name)}"><img src="${safe(s.file)}" alt="${safe(s.name)}"></button>`).join('')}</div>\n` : ''}<script>
var slides = ${list}, at = 0, timer = 0;
function id(n) { return document.getElementById(n); }
var small = [].slice.call(document.querySelectorAll('#small button'));
// The small pictures are the same files, so the page asks for each one once.
function source(i) { return small[i] ? small[i].firstChild.src : keep[i].src; }
var keep = [].map.call(document.querySelectorAll('#more img'), function (e) { return e; });
function show(i) {
  at = (i + slides.length) % slides.length;
  id('picture').src = source(at); id('picture').alt = slides[at][1];
  id('where').textContent = (at + 1) + ' of ' + slides.length + ': ' + slides[at][1];
  small.forEach(function (b, k) { if (k === at) { b.setAttribute('aria-current', 'true'); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } else b.removeAttribute('aria-current'); });
}
function play() { if (timer) { clearInterval(timer); timer = 0; } else timer = setInterval(function () { show(at + 1); }, 4000); id('play').textContent = timer ? 'Pause' : 'Play'; }
id('back').onclick = function () { show(at - 1); }; id('next').onclick = function () { show(at + 1); };
if (id('play')) id('play').onclick = play;
small.forEach(function (b, k) { b.onclick = function () { show(k); }; });
document.onkeydown = function (e) { if (e.key === 'ArrowRight' || e.key === 'PageDown') show(at + 1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') show(at - 1); else if (e.key === 'Home') show(0); else if (e.key === 'End') show(slides.length - 1); };
show(0);
</script>
</body>
</html>
`.replace('<script>\nvar slides', rich ? '<script>\nvar slides' : `<div id="more" hidden>${slides.map((s) => `<img src="${safe(s.file)}" alt="">`).join('')}</div>\n<script>\nvar slides`);
}
/** A name both the disk and a web address accept: 001.jpg, 002.jpg ... */
export const slideFile = (i, ext) => `${String(i + 1).padStart(3, '0')}.${ext}`;
