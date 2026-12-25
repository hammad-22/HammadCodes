// Movie projects: their shape, their timing and how one moment is painted.
export const EFFECTS = [['none', 'No effect'], ['in', 'Ease In'], ['out', 'Ease Out'], ['left', 'Pan, Right to Left'], ['right', 'Pan, Left to Right'], ['gray', 'Grayscale'], ['sepia', 'Sepia Tone'], ['old', 'Film Age'], ['bright', 'Brightness, Increase'], ['mirror', 'Mirror, Horizontal']];
export const TRANSITIONS = [['cut', 'No transition'], ['fade', 'Fade'], ['wipe', 'Wipe, Normal Right'], ['slide', 'Slide'], ['circle', 'Circle'], ['bars', 'Bars'], ['dissolve', 'Dissolve'], ['iris', 'Iris']];
export const MAX_CLIPS = 60, OVERLAP = 1;
const has = (list, id) => list.some(([k]) => k === id), text = (v, n) => typeof v === 'string' && v.length <= n;
export const blank = () => ({ version: 1, music: '', clips: [] });
const okClip = (c) => !!c && typeof c === 'object' && (c.kind === 'title' || (c.kind === 'picture' && text(c.file, 80) && !!c.file)) && text(c.text, 120) && Number.isFinite(c.secs) && c.secs >= 2 && c.secs <= 30 && has(EFFECTS, c.effect) && has(TRANSITIONS, c.next);
export const isMovie = (p) => !!p && typeof p === 'object' && p.version === 1 && text(p.music, 40) && Array.isArray(p.clips) && p.clips.length <= MAX_CLIPS && p.clips.every(okClip);
export function parseMovie(content) { try { const p = JSON.parse(content); return isMovie(p) ? p : null; } catch { return null; } }

/** Where each clip begins and ends. A transition is the second two clips share. */
export function timing(p) {
  let at = 0;
  const parts = p.clips.map((c, i) => { const joins = i < p.clips.length - 1 && c.next !== 'cut', part = { clip: c, start: at, end: at + c.secs, joins }; at += c.secs - (joins ? OVERLAP : 0); return part; });
  return { parts, duration: parts.length ? parts.at(-1).end : 0 };
}
const FILTER = { gray: 'grayscale(1)', sepia: 'sepia(1)', old: 'sepia(.7) contrast(1.15) brightness(.92)', bright: 'brightness(1.35)' };
function words(x, W, H, str, big) {
  if (!str) return;
  const size = big ? H / 9 : H / 15, lines = []; let line = '';
  x.save(); x.filter = 'none'; x.font = `${big ? 700 : 600} ${size}px "Trebuchet MS", Tahoma, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = size / 6; x.shadowOffsetY = size / 14; x.fillStyle = '#fff';
  for (const w of str.split(/\s+/)) { const next = line ? `${line} ${w}` : w; if (line && x.measureText(next).width > W * 0.84) { lines.push(line); line = w; } else line = next; }
  lines.push(line); const y = big ? H / 2 - ((lines.length - 1) * size * 1.25) / 2 : H - size * 1.4 - (lines.length - 1) * size * 1.25;
  lines.forEach((l, i) => x.fillText(l, W / 2, y + i * size * 1.25, W * 0.94)); x.restore();
}
function paintClip(x, W, H, { clip, start }, images, t) {
  const k = Math.max(0, Math.min(1, (t - start) / clip.secs)), e = clip.effect, img = clip.kind === 'picture' ? images.get(clip.file) : null;
  x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip();
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  if (clip.kind === 'title') { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0c2f8c'); g.addColorStop(1, '#04103a'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  if (FILTER[e]) x.filter = FILTER[e];
  if (img?.naturalWidth) {
    const moving = ['in', 'out', 'left', 'right'].includes(e), iw = img.naturalWidth, ih = img.naturalHeight, near = Math.abs(iw / ih / (W / H) - 1) < 0.45;
    const zoom = e === 'in' ? 1 + k * 0.22 : e === 'out' ? 1.22 - k * 0.22 : e === 'left' || e === 'right' ? 1.18 : 1, s = (near || moving ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih)) * zoom, w = iw * s, h = ih * s;
    const slide = e === 'left' ? 0.5 - k : e === 'right' ? k - 0.5 : 0; x.translate(W / 2 + slide * (w - W), H / 2); if (e === 'mirror') x.scale(-1, 1); x.drawImage(img, -w / 2, -h / 2, w, h);
  } else if (clip.kind === 'picture') { x.setTransform(1, 0, 0, 1, 0, 0); words(x, W, H, 'Picture not found', false); }
  x.restore();
  if (e === 'old') { x.save(); const n = Math.floor(t * 12), r = (i) => { const v = Math.sin(n * 91.7 + i * 47.3) * 43758.5; return v - Math.floor(v); }; x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = Math.max(1, W / 700); for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(r(i) * W, 0); x.lineTo(r(i) * W, H); x.stroke(); } x.fillStyle = 'rgba(0,0,0,.6)'; for (let i = 5; i < 10; i++) { x.beginPath(); x.arc(r(i) * W, r(i + 9) * H, (W / 260) * (0.4 + r(i + 20)), 0, 7); x.fill(); } x.restore(); }
  if (clip.text) { x.save(); x.globalAlpha *= Math.min(1, (t - start) / 0.6 + (start === 0 ? 0.0001 : 0)); words(x, W, H, clip.text, clip.kind === 'title'); x.restore(); }
}
/** The area the arriving clip covers when a transition is `k` of the way through. */
function reveal(x, W, H, kind, k) {
  x.beginPath();
  if (kind === 'wipe') x.rect(0, 0, W * k, H);
  else if (kind === 'circle') x.arc(W / 2, H / 2, Math.hypot(W, H) / 2 * k, 0, 7);
  else if (kind === 'iris') { const w = W * k, h = H * k; x.rect((W - w) / 2, (H - h) / 2, w, h); }
  else if (kind === 'bars') for (let i = 0; i < 12; i++) x.rect(0, (i * H) / 12, W, (H / 12) * k + 0.5);
  else if (kind === 'dissolve') { const n = 20, c = W / n, rows = Math.ceil(H / c); for (let i = 0; i < n * rows; i++) { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; if (v - Math.floor(v) < k) x.rect((i % n) * c, Math.floor(i / n) * c, c + 0.5, c + 0.5); } }
  x.clip();
}
export function paintMovie(x, W, H, p, images, t) {
  const { parts, duration } = timing(p); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); if (!parts.length) return;
  t = Math.max(0, Math.min(t, duration - 0.0001)); let i = parts.length - 1; while (i > 0 && parts[i].start > t) i--;
  const now = parts[i], before = parts[i - 1];
  if (!before || !before.joins || t >= now.start + OVERLAP) { paintClip(x, W, H, now, images, t); return; }
  const k = (t - now.start) / OVERLAP, kind = before.clip.next; paintClip(x, W, H, before, images, t);
  x.save(); if (kind === 'fade') x.globalAlpha = k; else if (kind === 'slide') x.translate(W * (1 - k), 0); else reveal(x, W, H, kind, k);
  if (kind === 'fade') { const c = document.createElement('canvas'); c.width = W; c.height = H; paintClip(c.getContext('2d'), W, H, now, images, t); x.drawImage(c, 0, 0); } else paintClip(x, W, H, now, images, t);
  x.restore();
}
