// Analog Recorder, after the one in Plus! Digital Media Edition: a record or a tape
// comes in through the microphone or from a file, and leaves as clean, named tracks.
import { register, launch } from '../core/registry.js';
import { h, download, pickFiles } from '../core/util.js';
import { wizard, radio } from '../core/wizard.js';
import { channel, decode } from '../core/sound.js';
import { encodeWav, resample, toBase64 } from '../core/wav.js';
import { clean, findTracks, joinTracks, levels, splitTrack } from '../core/analog.js';
import { cleanName } from '../core/zip-files.js';

const RATE = 22050, SMALL = 11025, LONGEST = 600, KEEPS = 120; // Hz, and seconds
const clock = (n) => { const s = Math.round(n / RATE); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

register({
  id: 'analog', name: 'Analog Recorder', icon: 'analog', category: 'Accessories', width: 580, height: 470, minWidth: 300, minHeight: 400, single: true, keywords: 'plus record tape vinyl cassette tracks hiss clicks wav',
  open(win, args, os) {
    const { vfs, dialogs } = os, s = win.scope, uid = (k) => `${k}-${win.id}`;
    let from = 'mic', data = new Float32Array(0), tracks = [], sel = 0, pos = 0, job = null, tape = null, saved = null, first = null, where = 'music';
    const fix = { clicks: true, hiss: true, even: true };
    const err = h('p', { class: 'field-error', role: 'alert' }), btn = (label, fn, props = {}) => h('button', { type: 'button', class: 'btn', onclick: fn, ...props }, label);
    const field = (k, value) => h('input', { type: 'text', class: 'field', id: uid(k), maxLength: 60, autocomplete: 'off', value }), label = (el, text) => h('label', { for: el.id }, text), album = field('ana', 'My Recording'), artist = field('anp', '');

    // ---- Playing ----
    const hush = () => { const j = job; job = null; j?.dispose(); };
    /** Plays samples, and says where it is until it ends. */
    function play(x, told, over) {
      hush(); const d = s.child('play'), ch = channel(d, 1, 'music'); if (!ch) { d.dispose(); err.textContent = 'This browser cannot play sound.'; return false; }
      job = d; ch.ctx.resume?.(); const buf = ch.ctx.createBuffer(1, Math.max(1, x.length), RATE); buf.copyToChannel(x, 0); const src = ch.ctx.createBufferSource(); src.buffer = buf; src.connect(ch.node); const t0 = ch.ctx.currentTime; src.start(); d.add(() => { try { src.stop(); } catch { /* already ended */ } });
      d.interval(() => { const at = (ch.ctx.currentTime - t0) * RATE; if (at >= x.length) { hush(); over?.(); } else told?.(at); }, 50); d.add(() => over?.()); return true;
    }

    // ---- The picture of the sound ----
    const wave = h('canvas', { class: 'an-wave', width: 520, height: 90, tabIndex: 0, role: 'slider', 'aria-label': 'Place in the recording', 'aria-valuemin': 0 }), x = wave.getContext('2d'); let shape = null;
    function paint() {
      const w = wave.width, t = wave.height, n = data.length || 1; if (!shape && data.length) { const l = levels(data, RATE, data.length / RATE / w); let top = 0.02; for (const v of l) top = Math.max(top, v); shape = Array.from(l, (v) => v / top); }
      x.fillStyle = '#04140a'; x.fillRect(0, 0, w, t); tracks.forEach((k, i) => { x.fillStyle = i === sel ? '#1d5c8f' : '#123a2a'; x.fillRect((k.from / n) * w, 0, ((k.to - k.from) / n) * w, t); });
      x.fillStyle = '#5fe07a'; shape?.forEach((v, i) => { const y = Math.max(1, v * (t - 8)); x.fillRect(i, (t - y) / 2, 1, y); }); x.fillStyle = '#ffd23a'; for (const k of tracks) x.fillRect((k.from / n) * w, 0, 1.5, t); x.fillStyle = '#fff'; x.fillRect((pos / n) * w - 1, 0, 2, t);
      wave.setAttribute('aria-valuemax', String(Math.round(data.length / RATE))); wave.setAttribute('aria-valuenow', String(Math.round(pos / RATE))); wave.setAttribute('aria-valuetext', `${clock(pos)} of ${clock(data.length)}`);
    }
    const seek = (n) => { pos = Math.max(0, Math.min(data.length, Math.round(n))); const i = tracks.findIndex((k) => pos >= k.from && pos < k.to); if (i >= 0 && i !== sel) { sel = i; list(); } paint(); };
    s.on(wave, 'pointerdown', (e) => { if (e.button) return; hush(); const r = wave.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * data.length); });
    s.on(wave, 'keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, PageDown: 10, PageUp: -10 }[e.key], to = e.key === 'Home' ? 0 : e.key === 'End' ? data.length : d ? pos + d * RATE : null; if (to === null) return; e.preventDefault(); hush(); seek(to); });

    // ---- Bringing it in ----
    const time = h('output', { class: 'led', 'aria-label': 'Length' }, '0:00'), meter = h('meter', { min: 0, max: 1, low: 0.05, high: 0.85, optimum: 0.5, 'aria-label': 'Recording level' }), note = h('p', { class: 'hint', role: 'status' });
    const rec = btn('Start Recording', () => (tape ? tape.stop() : record())), choose = btn('Choose File...', openFile);
    const take = (got, title) => { data = got.subarray(0, LONGEST * RATE); shape = null; pos = 0; tracks = []; time.textContent = clock(data.length); note.textContent = `${title}, ${clock(data.length)}.${got.length > data.length ? ` Only the first ${LONGEST / 60} minutes are used.` : ''}`; err.textContent = ''; };
    async function openFile() {
      const [f] = await pickFiles('audio/*'); if (!f || win.closed) return; note.textContent = 'Reading the file...';
      try { const b = await decode(await f.arrayBuffer()), l = Float32Array.from(b.getChannelData(0)); if (b.numberOfChannels > 1) { const r = b.getChannelData(1); for (let i = 0; i < l.length; i++) l[i] = (l[i] + r[i]) / 2; } if (!win.closed) { take(resample(l, b.sampleRate, RATE), f.name); album.value = f.name.replace(/\.\w+$/, '').slice(0, 60) || album.value; } } catch { if (!win.closed) { note.textContent = ''; err.textContent = `"${f.name}" is not a sound that can be read here.`; } }
    }
    async function record() {
      if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder) { err.textContent = 'This browser does not let pages record here. Go back and choose a file instead.'; return; }
      const d = s.child('tape'); err.textContent = ''; note.textContent = 'Waiting for permission to use the microphone...'; rec.disabled = true; let stream;
      // The browser would take music for noise and filter it out, so its own cleaning is off.
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch (e) { d.dispose(); if (win.closed) return; rec.disabled = false; note.textContent = ''; err.textContent = e.name === 'NotFoundError' ? 'No microphone or line in was found.' : 'The microphone is not available, or permission was not given.'; return; }
      d.add(() => stream.getTracks().forEach((t) => t.stop())); if (win.closed || !rec.isConnected) { d.dispose(); stream.getTracks().forEach((t) => t.stop()); rec.disabled = false; return; }
      const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext, ctx = new Ctx(), an = ctx.createAnalyser(), look = new Float32Array(1024), parts = [], box = new MediaRecorder(stream), t0 = performance.now(); an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an); d.add(() => ctx.close().catch(() => {}));
      let ready; const done = new Promise((ok) => { ready = ok; }); box.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      box.onstop = async () => { d.dispose(); let got = null; try { const b = await decode(await new Blob(parts, { type: box.mimeType }).arrayBuffer()); got = resample(b.getChannelData(0), b.sampleRate, RATE); } catch { /* nothing usable came in */ } tape = null; if (!win.closed) { rec.disabled = false; rec.textContent = 'Record Again'; meter.value = 0; if (got?.length) take(got, 'Your recording'); else { note.textContent = ''; err.textContent = 'Nothing was recorded.'; } } ready(); };
      d.add(() => { if (box.state !== 'inactive') box.stop(); }); tape = { stop: () => { if (box.state !== 'inactive') { rec.disabled = true; note.textContent = 'Finishing...'; box.stop(); } return done; } };
      rec.disabled = false; rec.textContent = 'Stop Recording'; note.textContent = 'Recording. Play your record or tape now.'; box.start(); rec.focus();
      d.interval(() => { an.getFloatTimeDomainData(look); let top = 0; for (const v of look) top = Math.max(top, Math.abs(v)); meter.value = top; const secs = (performance.now() - t0) / 1000; time.textContent = clock(secs * RATE); if (secs >= LONGEST) tape?.stop(); }, 100);
    }

    // ---- The tracks ----
    const rows = h('div', { class: 'an-list scroll', role: 'group', 'aria-label': 'Tracks' }), sense = h('input', { type: 'range', id: uid('ans'), min: 0, max: 100, value: 50 }), playBtn = btn('Play', () => { if (job) { hush(); return; } const k = tracks[sel], end = k && pos >= k.from && pos < k.to ? k.to : data.length, at = pos >= data.length - RATE / 10 ? 0 : pos; if (play(data.subarray(at, end), (n) => { pos = at + n; paint(); }, () => { playBtn.textContent = 'Play'; })) playBtn.textContent = 'Stop'; });
    const split = btn('Split Here', () => { const n = tracks.length; tracks = splitTrack(tracks, pos, RATE); err.textContent = tracks.length === n ? 'Click inside a track first, at least a second from its ends.' : ''; list(); paint(); }), join = btn('Join Next', () => { tracks = joinTracks(tracks, sel); list(); paint(); });
    function find() { hush(); tracks = findTracks(data, RATE, { sense: sense.value / 100 }).map((k) => ({ ...k, name: '' })); if (!tracks.length && data.length) tracks = [{ from: 0, to: data.length, name: '' }]; sel = 0; pos = tracks[0]?.from || 0; list(); paint(); }
    function list() {
      rows.replaceChildren(...tracks.map((k, i) => { const el = h('input', { type: 'text', class: 'field', maxLength: 60, placeholder: `Track ${i + 1}`, value: k.name, 'aria-label': `Name of track ${i + 1}`, autocomplete: 'off' }); el.addEventListener('input', () => { k.name = el.value; }); el.addEventListener('focus', () => { if (sel === i) return; hush(); sel = i; pos = k.from; rows.querySelectorAll('.an-row').forEach((r, j) => r.classList.toggle('on', j === i)); join.disabled = !tracks[i + 1]; paint(); }); return h('div', { class: `an-row${i === sel ? ' on' : ''}` }, h('b', { 'aria-hidden': 'true' }, i + 1), el, h('span', null, clock(k.to - k.from))); }));
      join.disabled = !tracks[sel + 1]; split.disabled = !data.length; note.textContent = `${tracks.length} track${tracks.length === 1 ? '' : 's'} found.`;
    }
    sense.addEventListener('change', find);

    // ---- Cleaning and saving ----
    const heard = h('p', { class: 'hint', role: 'status' }), sample = () => { const k = tracks[sel] || tracks[0]; return data.subarray(k.from, Math.min(k.to, k.from + 15 * RATE)); };
    const before = btn('Play Before', () => { heard.textContent = 'Playing it as it came in.'; play(sample(), null, () => { heard.textContent = ''; }); }), after = btn('Play After', () => { const c = clean(sample(), RATE, fix); const text = `Playing it cleaned.${fix.clicks ? ` ${c.clicks} click${c.clicks === 1 ? '' : 's'} removed.` : ''}`; if (play(c.samples, null, () => { heard.textContent = ''; })) heard.textContent = text; });
    const bar = h('progress', { max: 1, value: 0, 'aria-label': 'Saving the tracks', hidden: true }), total = () => tracks.reduce((n, k) => n + k.to - k.from, 0) / RATE, titleOf = (k, i) => cleanName(`${String(i + 1).padStart(2, '0')} ${artist.value.trim() ? `${artist.value.trim()} - ` : ''}${k.name.trim() || `Track ${i + 1}`}`);
    async function save() {
      const title = album.value.trim(); err.textContent = ''; if (!title) { err.textContent = 'Type a name for the album.'; album.focus(); return false; }
      if (where === 'music' && total() > KEEPS) { err.textContent = `My Music has room for ${KEEPS / 60} minutes from here, and these tracks last ${clock(total() * RATE)}. Save them to your own computer, or go back and choose less.`; return false; }
      bar.hidden = false; bar.max = tracks.length; bar.value = 0; saved = null; first = null; let folder = null;
      try {
        if (where === 'music') folder = vfs.mkdir('music', cleanName(title), { unique: true });
        for (const [i, k] of tracks.entries()) {
          await new Promise((ok) => setTimeout(ok, 20)); if (win.closed) { if (folder) vfs.remove(folder.id); return false; }
          const { samples } = clean(data.subarray(k.from, k.to), RATE, fix);
          if (folder) { const n = vfs.create(folder.id, { name: `${titleOf(k, i)}.wav`, content: `data:audio/wav;base64,${toBase64(encodeWav(resample(samples, RATE, SMALL), SMALL))}` }); first ||= n.id; } else download(`${titleOf(k, i)}.wav`, new Blob([encodeWav(samples, RATE, 16)], { type: 'audio/wav' }));
          bar.value = i + 1;
        }
      } catch (e) { if (folder && vfs.has(folder.id)) vfs.remove(folder.id); if (e.name !== 'VfsError') console.error(e); err.textContent = e.name === 'VfsError' ? e.message : 'The tracks could not be saved.'; return false; } finally { bar.hidden = true; }
      saved = folder?.id || 'downloaded'; return true;
    }

    let open = true; const box = (k, text) => { const c = h('input', { type: 'checkbox', checked: fix[k], onchange: () => { fix[k] = c.checked; } }); return h('label', { class: 'check-row' }, c, ` ${text}`); }, leave = () => { hush(); return true; };
    wizard(win, [
      () => { leave(); tape?.stop(); return [h('h2', null, 'Welcome to Analog Recorder'), h('p', null, 'Turn your records and tapes into tracks on this computer. Analog Recorder finds where each song starts, and takes off clicks and hiss.'), h('fieldset', { class: 'plain' }, h('legend', null, 'Where is your music?'), [['mic', 'On a record player or tape deck, through the microphone or line in'], ['file', 'In a sound file on your computer']].map(([v, t]) => radio(uid('anf'), v, t, from === v, (w) => { if (w === from) return; from = w; data = new Float32Array(0); shape = null; time.textContent = '0:00'; rec.textContent = 'Start Recording'; }))), h('p', { class: 'cam-note' }, 'The sound stays in this browser. It is not sent anywhere.')]; },
      () => { leave(); err.textContent = ''; if (!data.length) note.textContent = ''; return { body: [h('h2', null, from === 'mic' ? 'Record Your Music' : 'Choose Your Music'), h('p', null, from === 'mic' ? `Click Start Recording, and then play your record or tape. Up to ${LONGEST / 60} minutes at a time.` : `Any sound that this browser can play will do. The first ${LONGEST / 60} minutes are used.`), h('div', { class: 'an-deck' }, time, from === 'mic' ? [meter, rec] : choose), note, err],
        ok: async () => { if (tape) await tape.stop(); if (win.closed) return false; if (!data.length) { err.textContent = from === 'mic' ? 'Record something first.' : 'Choose a file first.'; return false; } return true; } }; },
      () => { leave(); err.textContent = ''; const body = [h('h2', null, 'Review and Name Your Tracks'), wave, h('div', { class: 'an-tools' }, playBtn, split, join, h('span', { class: 'an-sense' }, label(sense, 'Find:'), h('small', { 'aria-hidden': 'true' }, 'fewer'), sense, h('small', { 'aria-hidden': 'true' }, 'more'))), rows, h('div', { class: 'an-who' }, label(artist, 'Artist:'), artist, label(album, 'Album:'), album), note, err]; if (tracks.length) { list(); paint(); } else find(); return { body, ok: leave }; },
      () => { leave(); heard.textContent = ''; return { body: [h('h2', null, 'Clean Your Tracks'), h('p', null, 'Choose what to do to every track. Listen to the difference with the track you selected last.'), box('clicks', 'Remove clicks and pops'), box('hiss', 'Reduce hiss between the notes'), box('even', 'Make every track equally loud'), h('div', { class: 'pw-row an-hear' }, before, after, btn('Stop', hush)), heard], ok: leave }; },
      () => { err.textContent = ''; return { body: [h('h2', null, 'Save Your Tracks'), h('p', null, `${tracks.length} track${tracks.length === 1 ? '' : 's'}, ${clock(total() * RATE)} in all.`), h('fieldset', { class: 'plain' }, h('legend', null, 'Where do you want to keep them?'), radio(uid('anw'), 'music', `In My Music, in a folder with the name of the album (up to ${KEEPS / 60} minutes)`, where === 'music', (v) => { where = v; }), radio(uid('anw'), 'own', 'On your own computer, as downloads in full quality', where === 'own', (v) => { where = v; })), bar, err], ok: save }; },
      () => { const c = h('input', { type: 'checkbox', checked: open, onchange: () => { open = c.checked; } }), here = saved !== 'downloaded'; return [h('h2', null, 'Your tracks are saved'), h('p', null, here ? 'They are in:' : 'Your browser has put them with your other downloads.'), here ? h('p', { class: 'selectable' }, h('b', null, vfs.path(saved))) : null, here ? h('label', { class: 'check-row' }, c, ' Play the first track now') : null].filter(Boolean); },
    ], () => { if (open && first && vfs.has(first)) launch('media', { file: first }); });
    win.unsaved = () => data.length > 0 && !saved;
    win.beforeClose = async () => saved || !data.length || !!(await dialogs.confirm({ title: 'Analog Recorder', owner: win, icon: 'question', text: 'Close Analog Recorder without saving the tracks?', buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] }));
    win.debug = { set(v, title = 'Test') { take(Float32Array.from(v), title); }, get tracks() { return tracks; }, get playing() { return !!job; } };
  },
});
