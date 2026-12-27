// Original screen savers. `runSaver` draws into any canvas so the same code
// powers the full-screen version and the preview in Display Properties.
import { idleStep } from '../core/power.js';
import { h, reducedMotion } from '../core/util.js';
import { Scope } from '../core/scope.js';
import { settings } from '../core/settings.js';
import { icon } from '../core/icons.js';
import { pictureSrc } from '../core/pictures.js';
import { extraSaver } from './savers.js';

export const SAVERS = [['none', '(None)'], ['flowerbox', '3D FlowerBox'], ['flying', '3D Flying Objects'], ['pipes', '3D Pipes'], ['text3d', '3D Text'], ['beziers', 'Beziers'], ['blank', 'Blank'], ['bluescreen', 'Blue Screen'], ['bokeh', 'Bokeh'], ['stars', 'Long Exposure'], ['marquee', 'Marquee'], ['pictures', 'My Pictures Slideshow'], ['mystify', 'Mystify'], ['starfield', 'Starfield'], ['logo', 'Windows XP']].map(([id, name]) => ({ id, name }));

let logoImage = null;
function logo() {
  if (logoImage) return logoImage;
  const s = icon('logo', 160);
  s.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const defs = document.querySelector('#icon-defs defs')?.outerHTML || '';
  logoImage = new Image();
  logoImage.src = `data:image/svg+xml,${encodeURIComponent(s.outerHTML.replace(/(<svg[^>]*>)/, `$1${defs}`))}`;
  return logoImage;
}

/** Pictures for the slideshow: everything in My Pictures that can be shown. */
const photos = (vfs) => (vfs?.has('pictures') ? vfs.search('*', { from: 'pictures' }).filter((n) => n.type === 'file').map((n) => ({ src: pictureSrc(n.content), name: n.name })).filter((n) => n.src) : []);

export function runSaver(id, canvas, scope, vfs) {
  const x = canvas.getContext('2d');
  const size = () => { const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.max(1, r.width * d); canvas.height = Math.max(1, r.height * d); };
  size();
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  scope.add(() => ro.disconnect());
  const slow = reducedMotion() ? 0.15 : 1;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const blobs = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(0.04, 0.16), s: rnd(0.01, 0.035), p: rnd(0, 7), c: ['255,190,90', '255,110,60', '120,190,255', '255,225,170', '190,120,255'][Math.floor(rnd(0, 5))] }));
  const stars = Array.from({ length: 170 }, () => ({ r: Math.sqrt(Math.random()) * 1.25, a: rnd(0, 7), w: rnd(0.4, 1.8), c: ['#fff', '#cfe1ff', '#ffe6c4'][Math.floor(rnd(0, 3))] }));
  const extra = extraSaver(id, id === 'pictures' ? photos(vfs) : []);
  let last = 0, t = 0, px = Math.random(), py = Math.random(), dx = 0.05, dy = 0.037;
  scope.loop((now) => {
    const dt = last ? Math.min(0.1, (now - last) / 1000) * slow : 0;
    last = now;
    t += dt;
    const W = canvas.width, H = canvas.height, m = Math.min(W, H);
    if (extra) extra(x, W, H, dt, t);
    else if (id === 'logo') {
      x.fillStyle = '#000';
      x.fillRect(0, 0, W, H);
      const s = Math.max(28, m * 0.2);
      px += dx * dt * 2; py += dy * dt * 2.4;
      if (px < 0 || px > 1) { dx = -dx; px = Math.max(0, Math.min(1, px)); }
      if (py < 0 || py > 1) { dy = -dy; py = Math.max(0, Math.min(1, py)); }
      const lx = px * (W - s * 1.1), ly = py * (H - s * 1.4), im = logo();
      if (im.complete && im.naturalWidth) x.drawImage(im, lx, ly, s, s);
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `600 ${s * 0.19}px Tahoma, Verdana, sans-serif`;
      x.fillText('Windows XP', lx + s / 2, ly + s * 1.2);
    } else if (id === 'bokeh') {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a0d1f'); g.addColorStop(1, '#2a0f18');
      x.globalCompositeOperation = 'source-over'; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
      for (const b of blobs) {
        b.y -= b.s * dt; if (b.y < -0.2) { b.y = 1.2; b.x = Math.random(); }
        const cx = (b.x + Math.sin(t * 0.3 + b.p) * 0.03) * W, cy = b.y * H, r = b.r * m, a = 0.12 + 0.09 * Math.sin(t * 0.8 + b.p);
        const rg = x.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
        rg.addColorStop(0, `rgba(${b.c},${a * 0.8})`); rg.addColorStop(0.86, `rgba(${b.c},${a * 1.3})`); rg.addColorStop(1, `rgba(${b.c},0)`);
        x.fillStyle = rg; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
      }
      x.globalCompositeOperation = 'source-over';
    } else {
      x.fillStyle = '#03060f'; x.fillRect(0, 0, W, H);
      const arc = Math.min(1.1, 0.05 + (t % 40) * 0.05);
      x.lineCap = 'round';
      for (const s of stars) { x.strokeStyle = s.c; x.globalAlpha = 0.35 + 0.3 * Math.sin(s.a * 5); x.lineWidth = s.w * m / 700; x.beginPath(); x.arc(W * 0.62, H * 0.4, s.r * m, s.a + t * 0.03, s.a + t * 0.03 + arc); x.stroke(); }
      x.globalAlpha = 1; x.fillStyle = '#010208'; x.beginPath(); x.moveTo(0, H);
      for (let i = 0; i <= 40; i++) x.lineTo(W * i / 40, H * (0.88 - 0.07 * Math.sin(i * 0.16 + 0.4) - 0.015 * Math.sin(i * 0.7)));
      x.lineTo(W, H); x.fill();
    }
    return true;
  });
}

export function createScreensaver(os) {
  let scope = null, lastInput = performance.now(), hold = 0, dark = false;
  const poke = () => { lastInput = performance.now(); };
  for (const t of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(t, poke, { capture: true, passive: true });
  function start(id = settings.get('screensaver'), lock = false) {
    if (scope || id === 'none') return;
    const back = document.activeElement;
    scope = new Scope('screensaver');
    const canvas = h('canvas', { 'aria-hidden': 'true' });
    const el = h('div', { id: 'screensaver', role: 'img', 'aria-label': 'Screen saver. Press any key to return.', tabIndex: -1 }, canvas);
    document.body.append(el);
    el.focus();
    runSaver(id, canvas, scope, os.vfs);
    let origin = null;
    const s = scope;
    const stop = (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); s.dispose(); };
    s.add(() => { el.remove(); scope = null; poke(); back?.isConnected && back.focus?.({ preventScroll: true }); if (lock && os.shell.state === 'desktop') os.shell.switchUser(); });
    s.on(window, 'keydown', stop, true);
    s.on(el, 'pointerdown', stop);
    s.on(el, 'pointermove', (e) => { origin ??= [e.clientX, e.clientY]; if (Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) > 12) stop(); });
  }
  /** The monitor "turns off": a black screen over whatever was there. */
  function rest() {
    if (document.hidden || hold || os.shell.state !== 'desktop') return;
    const idle = performance.now() - lastInput, step = idleStep(idle / 60000, settings.get('powerMonitor'), settings.get('powerStandby'));
    if (!step || (step === 'monitor' && dark)) return;
    scope?.dispose(); dark = false;
    if (step === 'standby') { os.shell.standBy(); return; }
    start('blank'); dark = true; scope.add(() => { dark = false; }); lastInput = performance.now() - idle; // still idle, so standby can follow
  }
  setInterval(rest, 5000);
  setInterval(() => { if (!document.hidden && !hold && os.shell.state === 'desktop' && performance.now() - lastInput > settings.get('screensaverWait') * 60000) start(undefined, settings.get('screensaverLock')); }, 5000);
  return { start, stop: () => scope?.dispose(), poke, rest, /** Apps that play or run a game keep the saver away. */ hold(s) { hold++; s.add(() => { hold--; poke(); }); }, get running() { return !!scope; } };
}
