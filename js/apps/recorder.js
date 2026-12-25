// Sound Recorder: up to sixty seconds from the microphone, saved as a .wav file.
import { register, launch } from '../core/registry.js';
import { h, download, pickFiles } from '../core/util.js';
import { channel, decode } from '../core/sound.js';
import { EFFECTS, encodeWav, fromBase64, resample, toBase64 } from '../core/wav.js';

const RATE = 11025, RATE_IN = 44100, MAX = 60, SHAPES = { start: 'M2 4v14h3V4zM21 4L7 11l14 7z', end: 'M2 4l14 7-14 7zM17 4h3v14h-3z', play: 'M6 3l12 8-12 8z', stop: 'M5 5h12v12H5z', record: 'M11 4a7 7 0 1 0 .01 0z' };

register({
  id: 'recorder', name: 'Sound Recorder', icon: 'recorder', category: 'Accessories', width: 340, height: 0, resizable: false, keywords: 'microphone record voice wav',
  open(win, args, os) {
    const { vfs, dialogs } = os, s = win.scope; let data = new Float32Array(0), pos = 0, state = 'stopped', fileId = null, name = 'Sound', dirty = false, job = null;
    const wave = h('canvas', { width: 220, height: 64, class: 'rec-wave', role: 'img', 'aria-label': 'Waveform' }), slider = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Position' });
    const now = h('b'), len = h('b'), note = h('p', { class: 'rec-note', role: 'status' });
    const secs = (n) => `${(n / RATE).toFixed(2)} sec.`, title = () => win.setTitle(`${name} - Sound Recorder`);
    win.unsaved = () => dirty;
    const btn = (k, label, fn) => h('button', { type: 'button', class: 'btn rec-btn', 'aria-label': label, title: label, onclick: fn }, (() => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); v.setAttribute('viewBox', '0 0 22 22'); v.setAttribute('aria-hidden', 'true'); p.setAttribute('d', SHAPES[k]); p.setAttribute('fill', k === 'record' ? '#c4260f' : 'currentColor'); v.append(p); return v; })());
    const B = { start: btn('start', 'Seek To Start', () => seek(0)), end: btn('end', 'Seek To End', () => seek(data.length)), play: btn('play', 'Play', () => playback()), stop: btn('stop', 'Stop', () => stop()), record: btn('record', 'Record', () => record()) };
    function paint(live) {
      const x = wave.getContext('2d'), src = live || data.subarray(Math.max(0, pos - 220), pos + 220); x.fillStyle = '#000'; x.fillRect(0, 0, 220, 64); x.strokeStyle = '#3df04a'; x.beginPath(); x.moveTo(0, 32);
      for (let i = 0; i < 220; i++) { const v = src[Math.floor((i / 220) * src.length)] || 0; x.lineTo(i, 32 - v * 30); } x.stroke();
      now.textContent = secs(pos); len.textContent = secs(state === 'recording' ? MAX * RATE : data.length); slider.value = data.length ? Math.round((pos / data.length) * 1000) : 0;
      const idle = state === 'stopped', had = document.activeElement?.classList.contains('rec-btn') && win.el.contains(document.activeElement); B.start.disabled = B.end.disabled = !idle || !data.length; B.play.disabled = !idle || !data.length; B.stop.disabled = !['playing', 'recording'].includes(state); B.record.disabled = !idle; slider.disabled = !idle || !data.length;
      // A button that switches off would drop the keyboard, so hand it to the next useful one.
      if (had && document.activeElement?.disabled !== false) (!B.stop.disabled ? B.stop : !B.play.disabled ? B.play : !B.record.disabled ? B.record : win.el).focus();
    }
    const seek = (n) => { pos = Math.max(0, Math.min(data.length, Math.round(n))); paint(); };
    let ended = null;
    /** Resolves once a recording that was running is ready to use. */
    function stop() {
      const was = state, j = job; job = null; const ready = was === 'recording' ? new Promise((res) => { ended = res; }) : Promise.resolve();
      state = was === 'recording' ? 'finishing' : 'stopped'; if (was === 'recording') note.textContent = 'Finishing...'; else if (was !== 'stopped') note.textContent = '';
      j?.dispose(); paint(); return ready;
    }
    function playback() {
      if (!data.length || state !== 'stopped') return; if (pos >= data.length - 1) pos = 0;
      const d = s.child('play'), ch = channel(d, 1, 'music'); if (!ch) { d.dispose(); note.textContent = 'This browser cannot play sound.'; return; }
      job = d; state = 'playing'; ch.ctx.resume?.();
      const buf = ch.ctx.createBuffer(1, data.length, RATE); buf.copyToChannel(data, 0); const src = ch.ctx.createBufferSource(); src.buffer = buf; src.connect(ch.node); const from = pos, t0 = ch.ctx.currentTime; src.start(0, from / RATE); d.add(() => { try { src.stop(); } catch { /* already ended */ } });
      d.interval(() => { pos = Math.min(data.length, from + Math.round((ch.ctx.currentTime - t0) * RATE)); if (pos >= data.length) { pos = data.length; stop(); } else paint(); }, 40);
      paint();
    }
    async function record() {
      if (state !== 'stopped') return;
      if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder) { dialogs.error('This browser does not let pages use a microphone here.', 'Sound Recorder', win); return; }
      state = 'asking'; note.textContent = 'Waiting for permission to use the microphone...'; paint();
      let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (err) { if (win.closed) return; state = 'stopped'; note.textContent = ''; paint(); dialogs.error(err.name === 'NotFoundError' ? 'No microphone was found.' : 'The microphone is not available, or permission was not given.', 'Sound Recorder', win); return; }
      const d = s.child('record'); d.add(() => stream.getTracks().forEach((t) => t.stop()));
      if (win.closed || state !== 'asking') { d.dispose(); return; }
      const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext, ctx = new Ctx(), an = ctx.createAnalyser(), look = new Float32Array(1024), parts = []; an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an);
      const head = data.slice(0, pos), tail = data.slice(pos), t0 = performance.now(), tape = new MediaRecorder(stream);
      d.add(() => ctx.close().catch(() => {}));
      // Records over what follows the position, like a tape, and never past a minute.
      const finish = async () => {
        let got; try { got = resample((await decode(await new Blob(parts, { type: tape.mimeType }).arrayBuffer())).getChannelData(0), RATE_IN, RATE); } catch { got = null; }
        if (win.closed) return;
        state = 'stopped'; note.textContent = got ? '' : 'Nothing was recorded.';
        if (got) { const all = [head, got, tail.subarray(Math.min(tail.length, got.length))], out = new Float32Array(Math.min(MAX * RATE, all.reduce((n, a) => n + a.length, 0))); let at = 0; for (const a of all) { const room = out.length - at; if (room <= 0) break; out.set(a.subarray(0, room), at); at += a.length; } data = out; pos = Math.min(out.length, head.length + got.length); dirty = true; } else pos = head.length;
        paint(); ended?.(); ended = null;
      };
      tape.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; tape.onstop = finish;
      d.add(() => { if (win.closed) tape.onstop = null; if (tape.state !== 'inactive') tape.stop(); });
      job = d; state = 'recording'; note.textContent = 'Recording'; tape.start();
      d.interval(() => { an.getFloatTimeDomainData(look); pos = Math.min(MAX * RATE, head.length + Math.round(((performance.now() - t0) / 1000) * RATE)); paint(look); if (pos >= MAX * RATE) stop(); }, 50);
      paint();
    }
    const change = (fn) => { if (state !== 'stopped' || !data.length) return; data = fn(data, RATE).subarray(0, MAX * RATE); pos = Math.min(pos, data.length); dirty = true; paint(); };
    const wav = () => encodeWav(data, RATE);
    async function settle() { await stop(); if (!dirty) return true; win.focus(); const a = await dialogs.saveChanges({ name, title: 'Sound Recorder', owner: win }); return a === 'cancel' ? false : a === 'save' ? save() : true; }
    async function save(as = false) {
      await stop(); let to = !as && fileId && vfs.get(fileId);
      try {
        const content = `data:audio/wav;base64,${toBase64(wav())}`;
        if (to && !vfs.isInside(to.id, 'trash')) vfs.update(to.id, content); else { const r = await dialogs.file({ mode: 'save', owner: win, folder: 'music', name: fileId ? name : '', filters: [{ label: 'Sounds (*.wav)', exts: ['wav'] }], defaultExt: 'wav' }); if (!r || win.closed) return false; to = vfs.write(r.parent, r.name, content); fileId = to.id; name = to.name; }
        dirty = false; title(); return true;
      } catch (err) { await dialogs.error(err.message, 'Sound Recorder', win); return false; }
    }
    async function take(bytes, label, id = null) { try { const b = await decode(bytes.buffer || bytes); if (win.closed) return; data = resample(b.getChannelData(0), b.sampleRate, RATE).subarray(0, MAX * RATE); pos = 0; fileId = id; name = label; dirty = false; title(); paint(); if (b.duration > MAX) note.textContent = 'Only the first 60 seconds were opened.'; } catch { dialogs.error(`Sound Recorder cannot read "${label}".`, 'Sound Recorder', win); } }
    const load = (n) => { const m = /^data:audio\/[^,]*;base64,/.exec(n.content); if (!m) { dialogs.error(`"${n.name}" is not a sound that Sound Recorder can open.`, 'Sound Recorder', win); return; } take(fromBase64(n.content.slice(m[0].length)), n.name, n.id); };
    const fresh = async () => { if (await settle()) { data = new Float32Array(0); pos = 0; fileId = null; name = 'Sound'; dirty = false; title(); paint(); } };
    const open = async () => { if (!(await settle())) return; const r = await dialogs.file({ mode: 'open', owner: win, folder: 'music', filters: [{ label: 'Sounds (*.wav)', exts: ['wav', 'mp3'] }] }); if (r && !win.closed) load(r.node); };
    const upload = async () => { if (!(await settle())) return; const [f] = await pickFiles('audio/*'); if (f && !win.closed) take(await f.arrayBuffer(), f.name); };
    win.setMenu(() => { const none = !data.length || state !== 'stopped', fx = (label, k) => ({ label, disabled: none, action: () => change(EFFECTS[k]) }); return [
      { label: '&File', items: [{ label: '&New', action: fresh }, { label: '&Open...', shortcut: 'Ctrl+O', action: open }, { label: '&Save', shortcut: 'Ctrl+S', disabled: none, action: () => save() }, { label: 'Save &As...', disabled: none, action: () => save(true) }, { sep: true }, { label: 'Open from this &computer...', action: upload }, { label: '&Download a copy', disabled: none, action: () => download(/\.wav$/i.test(name) ? name : `${name}.wav`, new Blob([wav()], { type: 'audio/wav' })) }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: 'Delete &Before Current Position', disabled: none || !pos, action: () => { change((x) => x.slice(pos)); seek(0); } }, { label: 'Delete &After Current Position', disabled: none || pos >= data.length, action: () => change((x) => x.slice(0, pos)) }] },
      { label: 'Effect&s', items: [fx('&Increase Volume (by 25%)', 'louder'), fx('&Decrease Volume', 'softer'), { sep: true }, fx('Increase &Speed (by 100%)', 'faster'), fx('Decrease S&peed', 'slower'), { sep: true }, fx('&Add Echo', 'echo'), fx('&Reverse', 'reverse')] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }, { sep: true }, { label: '&About Sound Recorder', action: () => dialogs.alert({ title: 'Sound Recorder', owner: win, text: 'Records up to 60 seconds. Recordings stay in this browser and are never sent anywhere.' }) }] },
    ]; });
    slider.addEventListener('input', () => seek((slider.value / 1000) * data.length));
    win.keys({ 'Mod+S': () => { if (data.length) save(); }, 'Mod+O': open }); win.beforeClose = settle;
    s.on(vfs, 'change', () => { const n = fileId && vfs.get(fileId); if (n && n.name !== name) { name = n.name; title(); } });
    win.body.append(h('div', { class: 'rec' }, h('div', { class: 'rec-top' }, h('p', null, 'Position:', h('br'), now), wave, h('p', null, 'Length:', h('br'), len)), slider, h('div', { class: 'rec-buttons' }, B.start, B.end, B.play, B.stop, B.record), note));
    title(); paint(); if (args.file && vfs.get(args.file)) load(vfs.get(args.file));
    win.debug = { set(x) { data = Float32Array.from(x); pos = 0; dirty = true; paint(); }, get data() { return data; } };
  },
});
