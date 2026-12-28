import { glyph } from '../core/glyphs.js';
import { launch } from '../core/registry.js';
import { h, svg, formatTime, pickFiles, reducedMotion, clamp } from '../core/util.js';
import { icon } from '../core/icons.js';
import { channel } from '../core/sound.js';
import { settings } from '../core/settings.js';
import { track, playTrack } from '../core/tracks.js';
import { setMusic } from '../core/music-now.js';
import { STATIONS, radioSong } from '../core/radio.js';
import { fromM3u, toM3u } from '../core/playlist.js';
import { extOf } from '../core/vfs.js';
import { TRACKS } from '../core/vfs-seed.js';

const AUDIO = ['track', 'mp3', 'wav', 'ogg', 'm4a', 'flac'];
const VIDEO = ['mp4', 'webm', 'mov', 'm4v', 'ogv'], SPEEDS = [[0.5, 'S&low'], [1, '&Normal'], [1.4, '&Fast']];
const SKINS = [['xp', 'Windows XP'], ['silver', 'Silver'], ['darkroom', 'Darkroom'], ['meadow', 'Meadow']];
const BANDS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const PRESETS = [['Default', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]], ['Rock', [5, 4, 2, -1, -2, 0, 2, 4, 5, 5]], ['Jazz', [3, 2, 1, 2, -1, -1, 0, 1, 2, 3]], ['Classical', [4, 3, 2, 1, 0, 0, 0, 2, 3, 4]], ['Dance', [6, 5, 3, 0, 0, -2, 1, 2, 3, 2]], ['Speech', [-6, -5, -2, 1, 3, 4, 4, 3, 0, -3]], ['More bass', [8, 7, 5, 2, 0, 0, 0, 0, 0, 0]]];
const VIEWS = [['bars', 'Bars'], ['scope', 'Oscilloscope'], ['halation', 'Halation'], ['ambience', 'Ambience'], ['none', 'Album art']];

export const app = {
  open(win, args, os) {
    const { vfs, dialogs } = os;
    const s = win.scope;
    const ours = () => TRACKS.map((t) => ({ kind: 'track', id: t.id, title: t.title, length: track(t.id).duration })), list = ours();
    let at = 0, state = 'stopped', pos = 0, run = null, { repeat, shuffle } = settings.get('mediaOrder'), speed = 1, view = settings.get('mediaView') || (reducedMotion() ? 'none' : 'bars'), dragging = false;

    // ---- Transport. A "run" is one stretch of playing; ending it silences everything it made. ----
    const now = () => (run ? clamp(run.audio ? run.audio.currentTime : run.from + (run.ch.ctx.currentTime - run.t0), 0, Infinity) : pos);
    const length = () => (run?.audio && Number.isFinite(run.audio.duration) ? run.audio.duration : list[at]?.length ?? 0);
    function halt() { if (!run) return; const r = run; run = null; r.scope.dispose(); }
    function start(from = pos) {
      const item = list[at];
      if (!item) return;
      halt();
      const scope = s.child('playback'), ch = channel(scope, 0.0001, 'music');
      if (!ch) { scope.dispose(); dialogs.error('This browser cannot play sound.', 'Windows Media Player', win); return; }
      if (ch.ctx.state !== 'running') ch.ctx.resume?.().catch(() => {});
      ch.fade(1, 0.02);
      const an = ch.ctx.createAnalyser();
      an.fftSize = 2048; an.smoothingTimeConstant = 0.8;
      const chain = BANDS.map((f, i) => { const q = ch.ctx.createBiquadFilter(); q.type = i ? i === 9 ? 'highshelf' : 'peaking' : 'lowshelf'; q.frequency.value = f; q.Q.value = 1.4; return q; });
      ch.insert(chain); chain.at(-1).connect(an);
      scope.add(() => an.disconnect());
      const r = run = { scope, ch, an, chain, from, t0: ch.ctx.currentTime };
      equalize();
      os.saver?.hold?.(scope);
      state = 'playing'; const wave = new Uint8Array(256);
      const level = () => { an.getByteTimeDomainData(wave); return wave.reduce((a, v) => Math.max(a, Math.abs(v - 128)), 0) / 128; };
      if (item.kind === 'radio' && (!from || !item.song)) { item.song = radioSong(item.id, item.n++); from = r.from = 0; } // the next song, written now
      if (item.kind !== 'file') {
        const tr = item.kind === 'radio' ? item.song : track(item.id);
        playTrack(ch, scope, tr, from, () => ended()); setMusic(scope, { beat: () => now() * tr.bpm / 60, level: () => 1 });
      } else {
        const a = r.audio = item.video ? h('video', { class: 'mp-video', src: item.url, playsInline: true }) : new Audio(item.url); a.defaultPlaybackRate = a.playbackRate = speed;
        if (item.video) { stage.append(a); scope.add(() => a.remove()); }
        setMusic(scope, { beat: null, level });
        const src = ch.ctx.createMediaElementSource(a);
        src.connect(ch.node);
        scope.add(() => { a.pause(); a.removeAttribute('src'); a.load(); src.disconnect(); });
        scope.on(a, 'ended', () => ended());
        scope.on(a, 'loadedmetadata', () => { item.length = a.duration; if (from) a.currentTime = Math.min(from, a.duration || from); paintList(); });
        const bad = () => { if (run !== r) return; stop(); dialogs.error(`Windows Media Player cannot play "${item.title}". The file may be damaged, or this browser may not support its format.`, 'Windows Media Player', win); };
        scope.on(a, 'error', bad);
        a.play().catch((err) => { if (err.name === 'NotAllowedError') { if (run === r) pause(); } else if (err.name !== 'AbortError') bad(); });
      }
      ui();
      draw();
    }
    /** Leaves the frame that was showing on the screen. */
    const freeze = () => { const v = run?.audio; if (!v?.videoWidth) return; const k = Math.min(canvas.width / v.videoWidth, canvas.height / v.videoHeight), W = v.videoWidth * k, H = v.videoHeight * k; g.fillStyle = '#000'; g.fillRect(0, 0, canvas.width, canvas.height); g.drawImage(v, (canvas.width - W) / 2, (canvas.height - H) / 2, W, H); };
    const pause = () => { if (state !== 'playing') return; pos = now(); freeze(); halt(); state = 'paused'; ui(); };
    const stop = () => { halt(); pos = 0; state = 'stopped'; ui(); clearView(); };
    const toggle = () => (state === 'playing' ? pause() : start());
    const seek = (t) => { if (list[at]?.kind === 'radio') return; pos = clamp(t, 0, Math.max(0, length() - 0.05)); if (state === 'playing') start(pos); else ui(); };
    function go(i, playNow = state === 'playing') { halt(); at = (i + list.length) % list.length; pos = 0; state = 'stopped'; if (playNow) start(0); else ui(); paintList(); }
    const step = (d) => { if (list[at]?.kind === 'radio') { const i = STATIONS.findIndex((x) => x.id === list[at].id); tune(STATIONS[(i + d + STATIONS.length) % STATIONS.length].id); return; } if (d < 0 && now() > 3) { seek(0); return; } go(shuffle && list.length > 1 ? (at + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length : at + d); };
    function ended() { if (list[at]?.kind === 'radio') { start(0); return; } if (!shuffle && !repeat && at === list.length - 1) { stop(); return; } halt(); go(shuffle ? (at + 1 + Math.floor(Math.random() * Math.max(1, list.length - 1))) % list.length : at + 1, true); }

    // ---- Graphic equalizer ----
    let eq = settings.get('mediaEq');
    function equalize() { run?.chain.forEach((q, i) => { q.gain.value = eq.on ? eq.bands[i] : 0; }); }
    const eqOn = h('button', { type: 'button', class: 'mp-link', onclick: () => saveEq({ on: !eq.on }) }), preset = h('select', { class: 'field', 'aria-label': 'Equalizer preset' }, PRESETS.map(([n], i) => h('option', { value: i }, n)), h('option', { value: '', hidden: true }, 'Custom'));
    const faders = BANDS.map((f, i) => { const r = h('input', { type: 'range', min: -12, max: 12, step: 1, 'aria-label': `${f >= 1000 ? `${f / 1000} kilohertz` : `${f} hertz`}`, 'aria-orientation': 'vertical' }); r.addEventListener('input', () => { const b = [...eq.bands]; b[i] = +r.value; saveEq({ bands: b, on: true }); }); return r; });
    // The tools under the picture. One shows at a time, and the arrows turn to the next.
    const turn = (label, d) => h('button', { type: 'button', class: 'mp-turn', 'aria-label': label, title: label, onclick: () => { const i = (panes.findIndex((p) => !p.hidden) + d + panes.length) % panes.length; tool(i); panes[i].querySelector(d < 0 ? '.mp-turn' : '.mp-turn + .mp-turn').focus(); } }, d < 0 ? '\u2039' : '\u203a');
    const paneOf = (name, extra, ...rest) => h('div', { class: 'mp-eq', role: 'group', 'aria-label': name, hidden: true }, h('div', { class: 'mp-eq-head' }, turn('Previous tool', -1), turn('Next tool', 1), h('strong', null, name), ...extra), ...rest);
    const eqPane = paneOf('Graphic Equalizer', [eqOn, preset], h('div', { class: 'mp-faders' }, faders.map((r, i) => h('label', null, r, h('span', null, BANDS[i] >= 1000 ? `${BANDS[i] / 1000}K` : BANDS[i])))));
    const LOOK = [['Brightness', 0, 200, 'brightness', '%'], ['Contrast', 0, 200, 'contrast', '%'], ['Saturation', 0, 200, 'saturate', '%'], ['Hue', -180, 180, 'hue-rotate', 'deg']];
    const lookBars = LOOK.map(([n, min, max], i) => { const r = h('input', { type: 'range', min, max, 'aria-label': n }); r.addEventListener('input', () => { const v = [...settings.get('mediaVideo')]; v[i] = +r.value; settings.set('mediaVideo', v); }); return r; });
    const videoPane = paneOf('Video Settings', [h('button', { type: 'button', class: 'mp-link', onclick: () => settings.set('mediaVideo', [100, 100, 100, 0]) }, 'Reset')], h('div', { class: 'mp-look' }, LOOK.map(([n], i) => h('label', null, h('span', null, n), lookBars[i]))));
    const facts = h('dl', { class: 'mp-facts' }), infoPane = paneOf('Media Information', [], facts), panes = [eqPane, videoPane, infoPane];
    const tool = (i) => { panes.forEach((p, k) => { p.hidden = k !== i; }); if (panes[i]) show('now'); if (i === 2) paintFacts(); };
    const toolItems = () => panes.map((p, i) => ({ label: ['&Graphic Equalizer', '&Video Settings', 'Media &Information'][i], checked: !p.hidden, disabled: small, action: () => tool(p.hidden ? i : -1) }));
    function paintFacts() { if (infoPane.hidden) return; const it = list[at]; facts.replaceChildren(...(it ? [['Title', it.kind === 'radio' ? it.song?.title || 'Tuning in' : it.title], ...(it.kind === 'radio' ? [['Station', it.title]] : []), ['Length', it.kind === 'radio' ? 'Live' : length() ? formatTime(length()) : 'Not known yet'], ['From', it.kind === 'file' ? (it.node ? 'A file in Windows' : 'Your computer') : 'Played by this page']] : []).flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])); }
    function paintLook() { const v = settings.get('mediaVideo'); lookBars.forEach((r, i) => { r.value = v[i]; }); stage.style.setProperty('--look', LOOK.map(([, , , f, u], i) => `${f}(${v[i]}${u})`).join(' ')); }
    s.on(settings, 'mediaVideo', paintLook);
    const saveEq = (part) => { settings.set('mediaEq', { ...eq, ...part }); };
    function paintEq() { eq = settings.get('mediaEq'); eqOn.textContent = eq.on ? 'Turn off' : 'Turn on'; faders.forEach((r, i) => { r.value = eq.bands[i]; r.setAttribute('aria-valuetext', `${eq.bands[i]} decibels`); }); const k = PRESETS.findIndex(([, b]) => b.join() === eq.bands.join()); preset.value = k < 0 ? '' : k; eqPane.classList.toggle('off', !eq.on); equalize(); }
    preset.addEventListener('change', () => { const b = PRESETS[preset.value]?.[1]; if (b) saveEq({ bands: b, on: true }); }); s.on(settings, 'mediaEq', paintEq);

    // ---- View ----
    const title = h('strong'), sub = h('span'), time = h('span', { class: 'mp-time' });
    const canvas = h('canvas', { 'aria-hidden': 'true' }), g = canvas.getContext('2d');
    const art = h('div', { class: 'mp-art' }, icon('media', 48));
    const stage = h('div', { class: 'mp-stage' }, canvas, art);
    const visName = h('button', { type: 'button', class: 'mp-vis-name', 'aria-haspopup': 'menu', title: 'Choose a visualization', onclick: (e) => os.menu(viewItems(), { anchor: e.currentTarget, side: 'above' }, { label: 'Visualizations' }) }), turnView = (d) => setView(VIEWS[(VIEWS.findIndex((v) => v[0] === view) + d + VIEWS.length) % VIEWS.length][0]);
    const vis = h('div', { class: 'mp-vis', role: 'group', 'aria-label': 'Visualization' }, h('button', { type: 'button', class: 'mp-turn', 'aria-label': 'Previous visualization', title: 'Previous visualization', onclick: () => turnView(-1) }, '\u2039'), h('button', { type: 'button', class: 'mp-turn', 'aria-label': 'Next visualization', title: 'Next visualization', onclick: () => turnView(1) }, '\u203a'), visName, h('button', { type: 'button', class: 'mp-link', 'aria-haspopup': 'menu', onclick: (e) => os.menu(toolItems(), { anchor: e.currentTarget, side: 'above' }, { label: 'Now Playing Tools' }) }, 'Tools'));
    const viewItems = () => VIEWS.map(([v, t]) => ({ label: `&${t}`, radio: view === v, action: () => { setView(v); show('now'); } }));
    const bar = h('input', { type: 'range', class: 'mp-seek', min: 0, max: 1000, value: 0, 'aria-label': 'Position' });
    const btn = (n, label, fn, cls = '') => h('button', { type: 'button', class: `mp-btn ${cls}`, 'aria-label': label, title: label, onclick: fn }, glyph(n));
    const playBtn = btn('play', 'Play', () => toggle(), 'mp-play');
    const mute = h('button', { type: 'button', class: 'mp-btn', onclick: () => settings.set('muted', !settings.get('muted')) });
    const vol = h('input', { type: 'range', min: 0, max: 100, 'aria-label': 'Volume', class: 'mp-vol' });
    vol.addEventListener('input', () => { settings.set('volume', vol.value / 100); if (settings.get('muted') && +vol.value) settings.set('muted', false); });
    const syncVol = () => { vol.value = Math.round(settings.get('volume') * 100); const m = settings.get('muted'); mute.replaceChildren(icon(m ? 'mute' : 'volume', 16)); mute.setAttribute('aria-label', m ? 'Turn sound on' : 'Mute'); mute.title = m ? 'Turn sound on' : 'Mute'; };
    s.add(settings.on('volume', syncVol)); s.add(settings.on('muted', syncVol));
    const songs = h('div', { class: 'mp-list scroll', role: 'listbox', 'aria-label': 'Playlist' });
    const songMenu = (i) => [{ label: '&Play', bold: true, action: () => go(i, true) }, { sep: true }, { label: 'Move &Up', shortcut: 'Alt+Up', disabled: !i, action: () => shift(i, -1) }, { label: 'Move &Down', shortcut: 'Alt+Down', disabled: i === list.length - 1, action: () => shift(i, 1) }, { sep: true }, { label: '&Remove from Playlist', shortcut: 'Del', disabled: list.length < 2, action: () => drop(i) }];
    /** Moves a song within the list. What is playing keeps playing. */
    function shift(i, d) { const j = i + d; if (!list[j]) return; const on = list[at]; [list[i], list[j]] = [list[j], list[i]]; at = list.indexOf(on); paintList(); focusSong(j); }
    function drop(i) { if (list.length < 2) return; const on = list[at], gone = i === at; list.splice(i, 1); if (gone) go(Math.min(i, list.length - 1)); else { at = list.indexOf(on); paintList(); } focusSong(Math.min(i, list.length - 1)); }
    const focusSong = (i) => { [...songs.children].forEach((c, k) => { c.tabIndex = k === i ? 0 : -1; }); songs.children[i]?.focus(); };
    function paintList() {
      songs.replaceChildren(...list.map((it, i) => h('div', { class: 'mp-item', role: 'option', 'aria-selected': String(i === at), tabIndex: i === at ? 0 : -1, onclick: () => go(i, true), oncontextmenu: (e) => { e.preventDefault(); e.stopPropagation(); os.menu(songMenu(i), e.clientX ? { x: e.clientX, y: e.clientY } : { anchor: e.currentTarget, side: 'below' }); } }, h('span', null, it.title), h('span', null, it.length ? formatTime(it.length) : ''))));
    }
    s.on(songs, 'keydown', (e) => { const i = [...songs.children].indexOf(document.activeElement); const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d && e.altKey && i >= 0) shift(i, d); else if (e.key === 'Delete' && i >= 0) drop(i); else if (d) { const n = songs.children[clamp(i + d, 0, list.length - 1)]; [...songs.children].forEach((c) => { c.tabIndex = -1; }); n.tabIndex = 0; n.focus(); } else if (e.key === 'Enter' && i >= 0) { go(i, true); songs.children[i]?.focus(); } else return; e.preventDefault(); e.stopPropagation(); });
    function tick() { const t = now(), l = length(); time.textContent = list[at]?.kind === 'radio' ? `${formatTime(t)} live` : `${formatTime(t)} / ${formatTime(l)}`; if (!dragging) { bar.value = l ? Math.round(t / l * 1000) : 0; } bar.setAttribute('aria-valuetext', `${formatTime(t)} of ${formatTime(l)}`); }
    function ui() {
      const it = list[at];
      title.textContent = (it?.kind === 'radio' && it.song && state !== 'stopped' ? `${it.title}: ${it.song.title}` : it?.title) ?? 'Nothing to play'; bar.disabled = it?.kind === 'radio'; visName.textContent = VIEWS.find((v) => v[0] === view)[1]; vis.classList.toggle('video', !!it?.video); stage.classList.toggle('is-video', !!it?.video); paintFacts();
      sub.textContent = { playing: 'Playing', paused: 'Paused', stopped: 'Ready' }[state] + (it?.kind === 'track' ? ', made for this site' : it?.kind === 'radio' ? ' live' : '');
      playBtn.replaceChildren(glyph(state === 'playing' ? 'pause' : 'play'));
      playBtn.setAttribute('aria-label', state === 'playing' ? 'Pause' : 'Play'); playBtn.title = state === 'playing' ? 'Pause' : 'Play';
      win.setTitle(it && state !== 'stopped' ? `${it.title} - Windows Media Player` : 'Windows Media Player');
      stage.classList.toggle('show-art', state === 'stopped' || (view === 'none' && !it?.video));
      tick(); band();
    }
    bar.addEventListener('input', () => { dragging = true; time.textContent = `${formatTime(bar.value / 1000 * length())} / ${formatTime(length())}`; });
    bar.addEventListener('change', () => { dragging = false; seek(bar.value / 1000 * length()); });
    s.interval(() => { if (state === 'playing' && !dragging) tick(); }, 250);

    // ---- Visualizer ----
    const clearView = () => g.clearRect(0, 0, canvas.width, canvas.height);
    const size = () => { const k = Math.min(2, devicePixelRatio || 1); canvas.width = Math.max(1, Math.round(stage.clientWidth * k)); canvas.height = Math.max(1, Math.round(stage.clientHeight * k)); };
    const ro = new ResizeObserver(size); ro.observe(stage); s.add(() => ro.disconnect());
    let stopLoop = null; const peaks = new Float32Array(64), echo = document.createElement('canvas');
    function draw() {
      stopLoop?.(); stopLoop = null;
      if (state !== 'playing' || view === 'none' || win.minimized || list[at]?.video) return;
      const f = new Uint8Array(1024), w = new Uint8Array(2048);
      stopLoop = s.loop(() => {
        if (!run) { stopLoop = null; return false; }
        const W = canvas.width, H = canvas.height;
        run.an.getByteFrequencyData(f); run.an.getByteTimeDomainData(w);
        if (view === 'bars') {
          g.clearRect(0, 0, W, H);
          const n = Math.min(40, Math.floor(W / 12)), bw = W / n, grad = g.createLinearGradient(0, H, 0, 0);
          grad.addColorStop(0, '#1d7fe0'); grad.addColorStop(0.55, '#38d3f0'); grad.addColorStop(1, '#ffd34d');
          for (let i = 0; i < n; i++) {
            const a = Math.floor(2 * (300 ** (i / n))), b = Math.max(a + 1, Math.floor(2 * (300 ** ((i + 1) / n))));
            let m = 0; for (let k = a; k < b; k++) m = Math.max(m, f[k]);
            const v = (m / 255) ** 1.3 * H * 0.9; peaks[i] = Math.max(v, peaks[i] - H * 0.008);
            g.fillStyle = grad; g.fillRect(i * bw + 1, H - v, bw - 2, v); g.fillStyle = '#fff'; g.fillRect(i * bw + 1, H - peaks[i] - 3, bw - 2, 2);
          }
        } else if (view === 'scope') {
          g.fillStyle = 'rgba(4,18,28,.35)'; g.fillRect(0, 0, W, H);
          g.lineWidth = Math.max(2, H / 120); g.strokeStyle = '#6dffb0'; g.shadowColor = '#22ff88'; g.shadowBlur = 12; g.beginPath();
          for (let i = 0; i < 1024; i++) g.lineTo(i / 1023 * W, H / 2 + (w[i] - 128) / 128 * H * 0.9);
          g.stroke(); g.shadowBlur = 0;
        } else if (view === 'ambience') { // the last picture, turned and grown a little, under a new ring
          let low = 0, high = 0; for (let k = 2; k < 12; k++) low += f[k]; for (let k = 60; k < 160; k++) high += f[k]; low /= 2550; high /= 25500; const T0 = performance.now() / 1000;
          if (echo.width !== W || echo.height !== H) { echo.width = W; echo.height = H; } const e = echo.getContext('2d'); e.globalCompositeOperation = 'copy'; e.drawImage(canvas, 0, 0);
          g.fillStyle = '#05060f'; g.fillRect(0, 0, W, H); g.save(); g.globalAlpha = 0.975; g.translate(W / 2, H / 2); g.rotate(0.012 * Math.sin(T0 * 0.3) + 0.006); g.scale(1.018 + low * 0.03, 1.018 + low * 0.03); g.drawImage(echo, -W / 2, -H / 2); g.restore();
          g.lineWidth = Math.max(1.5, H / 160) * (1 + low); g.strokeStyle = `hsl(${(T0 * 24) % 360} 95% ${52 + high * 60}%)`; g.beginPath();
          for (let i = 0; i <= 128; i++) { const a = i / 128 * Math.PI * 2, r = Math.min(W, H) * (0.12 + low * 0.16) * (1 + (w[(i % 128) * 12] - 128) / 128 * 2.6 + f[4 + (i > 64 ? 128 - i : i) * 2] / 700); g.lineTo(W / 2 + Math.cos(a + T0 * 0.4) * r, H / 2 + Math.sin(a + T0 * 0.4) * r); } g.closePath(); g.stroke();
        } else { // halation: film-like glows that breathe with the music
          g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(12,6,10,.22)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
          const T0 = performance.now() / 1000;
          for (let i = 0; i < 7; i++) {
            let m = 0; for (let k = 0; k < 6; k++) m += f[3 + i * i * 4 + k]; m /= 1530;
            const x = W * (0.5 + 0.38 * Math.sin(T0 * (0.13 + i * 0.03) + i * 2.100)), y = H * (0.5 + 0.34 * Math.cos(T0 * (0.17 + i * 0.02) + i)), r = Math.min(W, H) * (0.08 + m * 0.5);
            const q = g.createRadialGradient(x, y, 0, x, y, r * 1.500), hue = [18, 32, 8, 42, 350, 200, 26][i];
            q.addColorStop(0, `hsla(${hue},100%,78%,${0.12 + m * 0.4})`); q.addColorStop(0.35, `hsla(${hue},100%,55%,${m * 0.28})`); q.addColorStop(1, 'hsla(10,100%,40%,0)');
            g.fillStyle = q; g.fillRect(x - r * 1.500, y - r * 1.500, r * 3, r * 3);
          }
          g.globalCompositeOperation = 'source-over';
        }
        return true;
      });
    }
    const setView = (v) => { view = v; settings.set('mediaView', v); clearView(); ui(); draw(); };
    const full = () => { if (document.fullscreenElement) document.exitFullscreen(); else stage.requestFullscreen?.().catch(() => os.announce('This browser cannot fill the screen.')); };
    stage.addEventListener('dblclick', () => { if (list[at]?.video) full(); else setView(VIEWS[(VIEWS.findIndex((v) => v[0] === view) + 1) % VIEWS.length][0]); });

    // ---- Your own files stay on your computer and last until the window closes ----
    function addFiles(files, playNow = true) {
      const isVideo = (f) => f.type.startsWith('video/') || VIDEO.some((e) => f.name.toLowerCase().endsWith(`.${e}`));
      const ok = [...files].filter((f) => f.type.startsWith('audio/') || isVideo(f) || AUDIO.slice(1).some((e) => f.name.toLowerCase().endsWith(`.${e}`)));
      if (!ok.length) { if (files.length) dialogs.error('Windows Media Player cannot play those files. Try MP3, WAV, OGG, M4A, MP4 or WebM.', 'Windows Media Player', win); return; }
      const first = list.length;
      for (const f of ok) { const url = URL.createObjectURL(f); s.add(() => URL.revokeObjectURL(url)); list.push({ kind: 'file', url, video: isVideo(f), title: f.name.replace(/\.[^.]+$/, ''), length: 0 }); }
      paintList();
      if (playNow) go(first, true);
    }
    const openLocal = async () => { const f = await pickFiles('audio/*,video/*', true); if (f.length && !win.closed) addFiles(f); };
    s.on(win.body, 'dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); e.stopPropagation(); } });
    s.on(win.body, 'drop', (e) => { if (e.dataTransfer?.files.length) { e.preventDefault(); e.stopPropagation(); addFiles(e.dataTransfer.files); } });
    /** A song from a file on this disk, or null when it is not sound. */
    const songOf = (n) => { const c = String(n?.content ?? ''), t = track(c); return t ? { kind: 'track', id: c, title: TRACKS.find((x) => x.id === c)?.title || n.name.replace(/\.[^.]+$/, ''), length: t.duration } : c.startsWith('data:audio/') ? { kind: 'file', url: c, node: n.id, title: n.name.replace(/\.[^.]+$/, ''), length: 0 } : null; };
    const fill = (songList) => { halt(); list.splice(0, list.length, ...songList); at = 0; pos = 0; state = 'stopped'; paintList(); start(0); };
    const openSongs = (ids) => { const got = ids.map((id) => vfs.has(id) && songOf(vfs.get(id))).filter(Boolean); if (got.length) { show('now'); fill(got); } };
    function openList(n) {
      const wanted = fromM3u(n.content), got = wanted.map((w) => { const f = vfs.resolve(w.path, n.parent), x = f?.type === 'file' && songOf(f); return x ? { ...x, title: w.title || x.title, length: x.length || w.length } : null; }).filter(Boolean), lost = wanted.length - got.length;
      if (!got.length) { dialogs.error(wanted.length ? `None of the ${wanted.length} songs in "${n.name}" are on this computer.` : `"${n.name}" is an empty playlist.`, 'Windows Media Player', win); return; }
      show('now'); fill(got); if (lost) dialogs.alert({ title: 'Windows Media Player', owner: win, icon: 'info', text: `${lost} song${lost === 1 ? '' : 's'} in "${n.name}" could not be found, so Windows Media Player left ${lost === 1 ? 'it' : 'them'} out.` });
    }
    async function saveList() {
      const all = files(), kept = list.map((x) => { const n = x.kind === 'track' ? all.find((k) => k.content === x.id) : x.node && vfs.get(x.node); return n && { path: vfs.path(n.id), title: x.title, length: x.length }; }).filter(Boolean), lost = list.length - kept.length;
      if (!kept.length) { dialogs.error('A playlist can only hold songs that are saved in Windows. These songs are only on your own computer.', 'Windows Media Player', win); return; }
      const r = await dialogs.file({ mode: 'save', title: 'Save Playlist', owner: win, name: 'My Playlist', folder: 'music', filters: [{ label: 'Playlist (*.m3u)', exts: ['m3u'] }], defaultExt: 'm3u' }); if (!r || win.closed) return;
      try { vfs.write(r.parent, r.name, toM3u(kept)); } catch (err) { dialogs.error(err.message, 'Windows Media Player', win); return; }
      if (lost) dialogs.alert({ title: 'Windows Media Player', owner: win, icon: 'info', text: `The playlist was saved without ${lost} song${lost === 1 ? '' : 's'} from your own computer, which Windows cannot keep.` });
    }
    function openNode(id) {
      const f = vfs.get(id);
      if (!f) return;
      if (extOf(f.name) === 'm3u') { openList(f); return; }
      const c = String(f.content);
      let i = -1;
      if (track(c)) i = list.findIndex((x) => x.id === c); else if (c.startsWith('data:audio/')) { list.push(songOf(f)); i = list.length - 1; }
      if (i < 0) { dialogs.error(`"${f.name}" is not a sound that Windows Media Player can play.`, 'Windows Media Player', win); return; }
      go(i, true);
    }
    const openFile = async () => { const r = await dialogs.file({ mode: 'open', owner: win, folder: 'music', filters: [{ label: 'Audio and playlists', exts: [...AUDIO, 'm3u'] }] }); if (r) openNode(r.node.id); };

    // ---- Now Playing, Media Library and Skin Chooser down the left side ----
    let page = 'now', small = false, wasBig = null;
    const library = h('div', { class: 'mp-page scroll', hidden: true }), chooser = h('div', { class: 'mp-page scroll', hidden: true }), radio = h('div', { class: 'mp-page scroll', hidden: true });
    const tune = (id) => { show('now'); fill([{ kind: 'radio', id, title: STATIONS.find((x) => x.id === id).name, n: Math.floor(Math.random() * 1e6), length: 0 }]); };
    const paintRadio = () => radio.replaceChildren(h('p', null, h('strong', null, 'Featured stations')), ...STATIONS.map((x) => h('button', { type: 'button', class: 'mp-station', onclick: () => tune(x.id) }, icon('media', 32), h('span', null, h('b', null, x.name), h('span', null, x.about)), h('span', { class: 'mp-air' }, list[at]?.id === x.id && state === 'playing' ? 'On now' : 'Play'))), h('p', null, 'These stations do not come from the internet. This page writes each song as it plays, so they never run out.'), h('p', null, h('button', { type: 'button', class: 'mp-link', onclick: () => { show('now'); fill(ours()); } }, 'Back to the usual playlist')));
    const nav = h('div', { class: 'mp-nav', role: 'tablist', 'aria-label': 'Windows Media Player', 'aria-orientation': 'vertical' }, [['now', 'Now Playing'], ['library', 'Media Library'], ['radio', 'Radio Tuner'], ['skins', 'Skin Chooser']].map(([id, t]) => h('button', { type: 'button', role: 'tab', dataset: { page: id }, onclick: () => show(id) }, t)));
    s.on(nav, 'keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const l = [...nav.children], n = l[(l.indexOf(document.activeElement) + d + l.length) % l.length]; n.click(); n.focus(); });
    const files = () => vfs.search('*', { from: 'root' }).filter((n) => n.type === 'file' && !n.link && AUDIO.includes(extOf(n.name))), lists = () => vfs.search('*.m3u', { from: 'root' }).filter((n) => n.type === 'file' && !n.link);
    function paintLibrary() {
      const mine = list.map((x, i) => [x, i]).filter(([x]) => x.kind === 'file' && x.url.startsWith('blob:')), row = (name, where, len, fn) => h('button', { type: 'button', class: 'mp-song', onclick: fn }, h('span', null, name), h('span', null, where), h('span', null, len));
      library.replaceChildren(h('div', { class: 'mp-song head', 'aria-hidden': 'true' }, h('span', null, 'Title'), h('span', null, 'Where'), h('span', null, 'Length')), ...files().map((n) => row(n.name.replace(/\.[^.]+$/, ''), vfs.path(n.parent), track(String(n.content)) ? formatTime(track(String(n.content)).duration) : '', () => { show('now'); openNode(n.id); })), ...lists().map((n) => row(n.name.replace(/\.[^.]+$/, ''), 'Playlist', `${fromM3u(n.content).length} song${fromM3u(n.content).length === 1 ? '' : 's'}`, () => openNode(n.id))), ...mine.map(([x, i]) => row(x.title, 'Your computer', x.length ? formatTime(x.length) : '', () => { show('now'); go(i, true); })), h('p', null, h('button', { type: 'button', class: 'mp-link', onclick: () => { show('now'); fill([...ours(), ...files().filter((n) => !track(String(n.content))).map(songOf).filter(Boolean)]); } }, 'Play all music')), h('p', null, h('button', { type: 'button', class: 'mp-link', onclick: openLocal }, 'Add music from your computer...'), ' Your files stay on your computer.'));
    }
    const paintSkins = () => chooser.replaceChildren(h('p', null, 'Pick a look for Windows Media Player.'), h('div', { class: 'mp-skins', role: 'radiogroup', 'aria-label': 'Skins' }, SKINS.map(([id, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(settings.get('mediaSkin') === id), dataset: { skin: id }, onclick: () => { settings.set('mediaSkin', id); chooser.querySelector(`[data-skin="${id}"]`)?.focus(); } }, h('span', { class: 'mp-swatch', 'aria-hidden': 'true' }), t))), h('p', null, h('button', { type: 'button', class: 'mp-link', onclick: () => setSmall(true) }, 'Switch to skin mode')));
    function show(id) { page = id; main.hidden = id !== 'now'; library.hidden = id !== 'library'; chooser.hidden = id !== 'skins'; radio.hidden = id !== 'radio'; if (id === 'radio') paintRadio(); if (id === 'library') paintLibrary(); if (id === 'skins') paintSkins(); for (const b of nav.children) { const on = b.dataset.page === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; } }
    function setSmall(on) {
      if (on === small) return;
      if (on) { show('now'); tool(-1); if (win.maximized) win.restore(); wasBig = win.rect; }
      small = on; root.classList.toggle('small', on); win.shape(on ? root : null);
      const { x, y } = win.rect; win.min.h = on ? 150 : 330; win.setRect(on ? { x, y, w: 340, h: 226 } : { ...wasBig, x, y }); playBtn.focus();
    }
    // Skin mode has no frame, so the player carries its own buttons. Its menus are behind the first one and the right button.
    const knob = (label, sign, fn, extra = {}) => h('button', { type: 'button', class: 'mp-knob', 'aria-label': label, title: label, onclick: fn, ...extra }, svg(`<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="${sign}" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`));
    const skinMenu = (at) => os.menu(menus(), at, { label: 'Windows Media Player' });
    const top = h('div', { class: 'mp-top-bar' }, knob('Menu', 'M2 3h8M2 6h8M2 9h8', (e) => skinMenu({ anchor: e.currentTarget, side: 'below' }), { 'aria-haspopup': 'menu' }), h('span', { class: 'mp-grip', 'aria-hidden': 'true' }), knob('Full mode', 'M2 5V2h8v8H7M2 6h4v4H2z', () => setSmall(false)), knob('Minimize', 'M2 9h8', () => win.minimize()), knob('Close', 'M2.500 2.500l7 7M9.500 2.500l-7 7', () => win.close()));
    s.on(win.el, 'contextmenu', (e) => { if (small && !e.target.closest('input')) { e.preventDefault(); e.stopPropagation(); skinMenu({ x: e.clientX, y: e.clientY }); } });
    s.on(window, 'resize', () => { if (small && os.wm.compact) setSmall(false); }); // a phone has no room for windows that are not full
    // While the player is minimized, its controls wait on the taskbar.
    const mini = (n, label, fn) => h('button', { type: 'button', class: 'mini-btn', 'aria-label': label, title: label, onclick: fn }, glyph(n)), miniPlay = mini('play', 'Play', () => toggle());
    const miniBand = h('div', { class: 'mini-player', role: 'group', 'aria-label': 'Windows Media Player' }, mini('prev', 'Previous', () => step(-1)), miniPlay, mini('stop', 'Stop', () => stop()), mini('next', 'Next', () => step(1)), h('button', { type: 'button', class: 'mini-btn', 'aria-label': 'Restore Windows Media Player', title: 'Restore Windows Media Player', onclick: () => win.restore() }, icon('media', 16)));
    function band() { const on = win.minimized && settings.get('miniPlayer'), busy = state === 'playing'; miniPlay.replaceChildren(glyph(busy ? 'pause' : 'play')); miniPlay.title = busy ? 'Pause' : 'Play'; miniPlay.setAttribute('aria-label', miniPlay.title); miniBand.title = list[at]?.title || ''; if (on !== miniBand.isConnected) os.taskbar.band(miniBand, on); }
    win.on('minimize', () => band()); win.on('restore', () => band()); s.on(settings, 'miniPlayer', () => band()); s.add(() => os.taskbar.band(miniBand, false));
    const paintSkin = () => { root.dataset.skin = settings.get('mediaSkin'); if (page === 'skins') paintSkins(); };
    s.on(settings, 'mediaSkin', paintSkin); s.on(vfs, 'change', () => page === 'library' && paintLibrary());

    const menus = () => [
      { label: '&File', items: [{ label: '&Open...', shortcut: 'Ctrl+O', action: openFile }, { label: 'Open from this &computer...', action: openLocal }, { label: '&Save Playlist As...', disabled: list[at]?.kind === 'radio', action: saveList }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&View', items: [{ label: '&Full Mode', radio: !small, action: () => setSmall(false) }, { label: '&Skin Mode', radio: small, disabled: win.maximized || os.wm.compact, action: () => setSmall(true) }, { label: 'F&ull Screen', shortcut: 'Alt+Enter', disabled: !document.fullscreenEnabled || small, action: full }, { sep: true }, { label: 'Visuali&zations', items: viewItems() }, { label: '&Now Playing Tools', items: toolItems() }, { sep: true }, { label: '&Mini player on the taskbar when minimized', checked: settings.get('miniPlayer'), action: () => settings.set('miniPlayer', !settings.get('miniPlayer')) }] },
      { label: '&Play', items: [{ label: state === 'playing' ? '&Pause' : '&Play', shortcut: 'Ctrl+P', action: toggle }, { label: '&Stop', shortcut: 'Ctrl+S', disabled: state === 'stopped', action: stop }, { sep: true }, { label: 'Pre&vious', shortcut: 'Ctrl+B', action: () => step(-1) }, { label: '&Next', shortcut: 'Ctrl+F', action: () => step(1) }, { sep: true }, { label: 'Play Spee&d', items: SPEEDS.map(([v, t]) => ({ label: t, radio: speed === v, disabled: list[at]?.kind !== 'file', action: () => { speed = v; if (run?.audio) run.audio.playbackRate = v; } })) }, { label: '&Mute', shortcut: 'F8', checked: settings.get('muted'), action: () => settings.set('muted', !settings.get('muted')) }, { sep: true }, { label: 'S&huffle', shortcut: 'Ctrl+H', checked: shuffle, action: () => order('shuffle') }, { label: '&Repeat', checked: repeat, action: () => order('repeat') }] },
      { label: '&Tools', items: [{ label: '&Search for Media Files...', icon: 'search', action: () => launch('search', { kind: 'media' }) }, { label: '&Volume Control...', icon: 'volume', action: () => launch('volume') }, { label: 'Show &Dancer', icon: 'dancer', action: () => launch('dancer') }, { label: 'Sounds and &Audio Devices...', icon: 'sounds', action: () => launch('sounds', { tab: 'volume' }) }] },
      { label: '&Help', items: [{ label: '&About the music', icon: 'media', action: () => dialogs.alert({ title: 'Windows Media Player', owner: win, icon: 'media', text: 'Golden Hour, Contact Sheet and Night Exposure are original pieces that Windows Media Player performs live with your browser\'s own synthesizer.\n\nYou can also open your own audio files. They stay on your computer.' }) }, { label: '&All shortcuts', action: () => launch('help') }] },
    ];
    const flip = (key, label, d) => h('button', { type: 'button', class: 'mp-flip', 'aria-label': label, title: label, onclick: () => order(key) }, svg(`<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.800"/></svg>`));
    const flips = { shuffle: flip('shuffle', 'Shuffle', 'M2 6h3l7 8h5M2 14h3l7-8h5M14.500 3.500L17 6l-2.500 2.500M14.500 11.500L17 14l-2.500 2.500'), repeat: flip('repeat', 'Repeat', 'M4 11V8q0-3 3-3h9M13.500 2.500L16 5l-2.500 2.500M16 9v3q0 3-3 3H4M6.500 12.500L4 15l2.500 2.500') };
    const paintOrder = () => { ({ shuffle, repeat } = settings.get('mediaOrder')); flips.shuffle.setAttribute('aria-pressed', String(shuffle)); flips.repeat.setAttribute('aria-pressed', String(repeat)); };
    const order = (k) => settings.set('mediaOrder', { shuffle, repeat, [k]: k === 'shuffle' ? !shuffle : !repeat }); s.on(settings, 'mediaOrder', paintOrder); paintOrder();
    win.setMenu(menus);
    win.keys({ F10: () => (small ? skinMenu({ anchor: top.firstChild, side: 'below' }) : false), 'Mod+O': openFile, 'Mod+P': toggle, 'Mod+S': stop, 'Mod+B': () => step(-1), 'Mod+F': () => step(1), 'Mod+H': () => order('shuffle'), F8: () => settings.set('muted', !settings.get('muted')), 'Alt+Enter': () => (small ? false : full()), Space: (e) => (e.target.matches('button,input') ? false : toggle()), ArrowRight: (e) => (e.target.matches('input') ? false : seek(now() + 5)), ArrowLeft: (e) => (e.target.matches('input') ? false : seek(now() - 5)) });
    win.on('restore', draw);
    win.on('args', (a) => { if (a.songs) openSongs(a.songs); else if (a.file) openNode(a.file); });
    const main = h('div', { class: 'mp-main' }, h('div', { class: 'mp-screen' }, h('div', { class: 'mp-now', 'aria-live': 'polite' }, title, sub), stage, vis, ...panes), songs);
    const root = h('div', { class: 'mp' }, top, h('div', { class: 'mp-top' }, nav, main, library, radio, chooser),
      h('div', { class: 'mp-deck' }, bar, h('div', { class: 'mp-row' }, btn('prev', 'Previous', () => step(-1)), playBtn, btn('stop', 'Stop', stop), btn('next', 'Next', () => step(1)), time, h('span', { class: 'spacer' }), flips.shuffle, flips.repeat, mute, vol)));
    win.body.append(root); show('now'); paintSkin(); paintEq(); paintLook();
    playBtn.setAttribute('data-autofocus', '');
    syncVol(); paintList(); ui();
    win.debug = { get state() { return state; }, now, go, seek, track: () => list[at] };
    if (args.songs) openSongs(args.songs); else if (args.file) openNode(args.file);
  },
};
