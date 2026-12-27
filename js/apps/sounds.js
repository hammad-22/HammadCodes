// Sounds and Audio Devices: volume, sound schemes, and which speakers and microphone to use.
import { launch } from '../core/registry.js';
import { settings } from '../core/settings.js';
import { play, channel, decode, SOUND_EVENTS } from '../core/sound.js';
import { userSounds, MAX_BYTES } from '../core/user-sounds.js';
import { canChooseSpeaker, findDevices, listDevices, microphone } from '../core/devices.js';
import { h, pickFiles, formatBytes } from '../core/util.js';
import { icon } from '../core/icons.js';
import { btn, group, listKeys, sheet } from './control.js';
import { wanted } from './narrator.js';

/** The pages about devices. They share one list, which grows when the browser gives the names away. */
function devicePages(win, os, { draft, set }) {
  let found = []; const draws = new Set(), s = win.scope;
  const load = async () => { const got = await listDevices(); if (win.closed) return; found = got; for (const d of draws) d(); };
  if (navigator.mediaDevices?.addEventListener) s.on(navigator.mediaDevices, 'devicechange', load);
  // The computer's own choice is listed a second time under these names.
  const same = (d) => d.id === 'default' || d.id === 'communications', named = () => found.some((d) => d.id && d.name);
  const say = h('p', { role: 'status' }), ask = btn('Find Devices', async () => { ask.disabled = true; say.textContent = 'Waiting for permission to use the microphone...'; const why = await findDevices(); if (win.closed) return; ask.disabled = false; say.textContent = why; load(); });
  function choice(kind, key, label, can = true) {
    const el = h('select', { class: 'field device', id: `${key}-${win.id}` }); el.addEventListener('change', () => set(key, el.value));
    draws.add(() => { const list = can ? found.filter((d) => d.kind === kind && d.id && !same(d)) : [], gone = draft[key] && !list.some((d) => d.id === draft[key]); el.disabled = !can; el.replaceChildren(...[['', can ? 'Default device of your computer' : 'This browser uses the default device'], ...list.map((d) => [d.id, d.name || 'Unnamed device']), ...(gone && can ? [[draft[key], 'The device you chose (not connected)']] : [])].map(([v, t]) => h('option', { value: v, selected: v === draft[key] }, t))); });
    return h('div', { class: 'saver-row' }, h('label', { for: el.id }, label), el);
  }
  const finder = h('fieldset', null, h('legend', null, 'Device names'), h('p', null, 'Your browser lists the devices after you let this page use the microphone. Nothing is recorded.'), h('div', { class: 'button-row' }, ask)); draws.add(() => { finder.hidden = named(); if (named()) say.textContent = ''; });

  // ---- Voice: is the microphone heard? ----
  const bar = h('i'), meter = h('div', { class: 'mic-meter', role: 'meter', 'aria-label': 'Microphone level', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, bar), heard = h('p', { role: 'status' }), test = btn('Test Microphone', () => (job ? stop('') : start())); let job = null;
  const level = (v) => { bar.style.width = `${v}%`; meter.setAttribute('aria-valuenow', Math.round(v)); };
  function stop(text) { job?.dispose(); job = null; test.textContent = 'Test Microphone'; level(0); heard.textContent = text; }
  async function start() {
    const d = job = s.child('mic'); test.textContent = 'Stop'; heard.textContent = 'Waiting for permission to use the microphone...';
    let stream; try { stream = await microphone({}, draft.micId); } catch (e) { if (job === d) stop(e.message); return; }
    d.add(() => stream.getTracks().forEach((t) => t.stop())); if (win.closed || job !== d) { d.dispose(); stream.getTracks().forEach((t) => t.stop()); return; }
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext, ctx = new Ctx(), an = ctx.createAnalyser(), look = new Float32Array(1024); an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an); d.add(() => ctx.close().catch(() => {})); ctx.resume?.().catch(() => {});
    heard.textContent = 'Speak into the microphone.'; let ok = false, was = 0; load();
    d.interval(() => { an.getFloatTimeDomainData(look); let top = 0; for (const x of look) top = Math.max(top, Math.abs(x)); was = Math.max(Math.min(100, Math.sqrt(top) * 100), was * 0.8); level(was); if (!ok && was > 30) { ok = true; heard.textContent = 'The microphone works.'; } }, 60);
  }

  // ---- Hardware ----
  const KINDS = { audiooutput: ['Speakers', 'sounds'], audioinput: ['Microphone', 'recorder'], videoinput: ['Camera', 'camera'] }; let at = 0;
  const rows = h('div', { class: 'pick-list tall', role: 'listbox', tabIndex: 0, 'aria-label': 'Devices' }), about = h('div', { class: 'hw-about' }), pick = (i) => { at = i; hardware(); };
  const all = () => { const l = found.filter((d) => KINDS[d.kind] && !same(d)); return l.length ? l : [{ kind: 'audiooutput', id: '', name: 'Default sound device' }]; };
  function hardware() {
    const l = all(); at = Math.min(at, l.length - 1); const nameOf = (d) => d.name || KINDS[d.kind][0], used = (d) => (d.kind === 'audiooutput' ? settings.get('speakerId') : d.kind === 'audioinput' ? settings.get('micId') : null);
    rows.replaceChildren(...l.map((d, i) => h('div', { role: 'option', id: `hw${win.id}-${i}`, class: 'pick', 'aria-selected': String(i === at), onclick: () => pick(i) }, icon(KINDS[d.kind][1], 16), h('span', null, nameOf(d)), h('small', null, KINDS[d.kind][0])))); rows.setAttribute('aria-activedescendant', `hw${win.id}-${at}`);
    const d = l[at], u = used(d); about.replaceChildren(h('p', null, `Type: ${KINDS[d.kind][0]}`), h('p', null, `Status: ${u && u === d.id ? 'Chosen for this page' : 'Connected'}`));
  }
  draws.add(hardware); listKeys(rows, all, () => all()[at], (d) => pick(all().findIndex((x) => x.id === d.id && x.kind === d.kind)));
  load(); for (const d of draws) d();
  const playback = choice('audiooutput', 'speakerId', 'Default device:', canChooseSpeaker()), recording = choice('audioinput', 'micId', 'Default device:', !!navigator.mediaDevices?.getUserMedia); for (const d of draws) d();
  const v = wanted();
  return [
    { id: 'audio', label: 'Audio', build: () => h('div', { class: 'display-tab' }, group('Sound playback', playback, h('div', { class: 'button-row' }, btn('Volume...', () => launch('volume'), { 'aria-label': 'Playback volume' }))), group('Sound recording', recording, h('p', null, 'Used by Sound Recorder and Analog Recorder.')), finder, say) },
    { id: 'voice', label: 'Voice', build: () => h('div', { class: 'display-tab' }, group('Voice playback', h('p', null, v ? `Narrator speaks with ${v.name}.` : 'This browser has no voice of its own.'), h('div', { class: 'button-row' }, btn('Speech...', () => launch('speech'), { 'aria-label': 'Speech Properties' }))), group('Voice recording', h('p', null, 'Test the microphone chosen on the Audio page. What you say is not kept.'), meter, heard, h('div', { class: 'button-row' }, test))) },
    { id: 'hardware', label: 'Hardware', build: () => h('div', { class: 'display-tab' }, h('div', null, h('span', null, 'Devices:'), rows), group('Device Properties', about, h('div', { class: 'button-row' }, btn('Troubleshoot...', () => launch('help', { topic: 'sound' }), { 'aria-label': 'Troubleshoot sound' }), btn('Properties', () => launch('devmgr'), { 'aria-label': 'Open Device Manager' })))) },
  ];
}

export const app = {
  open(win, args, os) {
    let sel = SOUND_EVENTS[0].id;
    // A rising pair of notes from one side only.
    const side = (pan, name) => btn(name, () => { const ch = channel(win.scope, 0.8, 'events'); if (!ch) return; ch.ctx.resume?.().catch(() => {}); [660, 880].forEach((f, i) => ch.tone({ f, t: i * 0.18, d: 0.3, v: 0.2, pan })); }, { 'aria-label': `Test the ${name.toLowerCase()} speaker` });
    function volumeTab(check) {
      const range = h('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': 'Device volume' }), mute = h('input', { type: 'checkbox' }), out = h('output');
      const sync = () => { range.value = Math.round(settings.get('volume') * 100); out.textContent = `${range.value}%`; mute.checked = settings.get('muted'); };
      range.addEventListener('input', () => settings.set('volume', range.value / 100)); range.addEventListener('change', () => play('ding', { always: true })); mute.addEventListener('change', () => settings.set('muted', mute.checked));
      win.scope.on(settings, 'volume', sync); win.scope.on(settings, 'muted', sync); sync();
      return h('div', { class: 'display-tab' }, group('Device volume', h('div', { class: 'cp-volume' }, icon('sounds', 32), h('span', null, 'Low'), range, h('span', null, 'High'), out), h('label', { class: 'check-row' }, mute, ' Mute'), check('trayVolume', 'Place volume icon in the taskbar'), h('div', { class: 'button-row' }, btn('Advanced...', () => launch('volume'), { 'aria-label': 'Volume of each program' }))), group('Speaker settings', h('p', null, 'Use these settings to test the speakers and to change how loud each one is.'), h('div', { class: 'speaker-row' }, side(-1, 'Left'), side(1, 'Right'), h('div', { class: 'button-row' }, btn('Speaker Volume...', () => launch('volume'))))), h('p', null, 'Volume changes take effect right away, for system sounds, music and games.'));
    }
    const build = (all) => {
      const { draft, set, check } = all;
      const list = h('div', { class: 'pick-list tall', role: 'listbox', 'aria-label': 'Program events', tabIndex: 0 }), name = h('output', { class: 'cp-sound' });
      const silent = (id) => draft.silentSounds.includes(id);
      const event = () => SOUND_EVENTS.find((e) => e.id === sel);
      const bPlay = btn('Play', () => play(sel, { always: true, as: userSounds.files.has(sel) ? null : draft.soundMap[sel] || sel }), { 'aria-label': 'Play the selected sound' }), use = h('select', { class: 'field', 'aria-label': 'Sound for the selected event' });
      const scheme = h('select', { class: 'field', id: `sch-${win.id}` }), saved = () => settings.get('soundSchemes');
      const sameSet = (x) => x.silent.length === draft.silentSounds.length && x.silent.every((id) => draft.silentSounds.includes(id)) && JSON.stringify(Object.entries(x.map).sort()) === JSON.stringify(Object.entries(draft.soundMap).sort());
      const saveAs = btn('Save As...', async () => {
        const n = (await os.dialogs.prompt({ title: 'Save Scheme As', owner: win, text: 'Save this sound scheme as:', value: scheme.value.startsWith('own:') ? scheme.value.slice(4) : '', validate: (x) => (!x.trim() ? 'Type a name for the scheme.' : ['windows default', 'no sounds', 'custom'].includes(x.trim().toLowerCase()) ? 'That name belongs to Windows. Choose another.' : '') }))?.trim().slice(0, 40); if (!n || win.closed) return;
        if (!Object.hasOwn(saved(), n) && Object.keys(saved()).length >= 12) { os.dialogs.error('There is no room for another scheme. Delete one first.', 'Sounds and Audio Devices', win); return; }
        settings.set('soundSchemes', { ...saved(), [n]: { silent: [...draft.silentSounds], map: { ...draft.soundMap } } }); draw(`own:${n}`);
      }, { 'aria-label': 'Save this sound scheme as' }), drop = btn('Delete', async () => { const n = scheme.value.slice(4); if (!(await os.dialogs.confirm({ title: 'Sounds and Audio Devices', owner: win, icon: 'question', text: `Are you sure you want to delete the sound scheme "${n}"?` })) || win.closed) return; const rest = { ...saved() }; delete rest[n]; settings.set('soundSchemes', rest); draw(); }, { 'aria-label': 'Delete this sound scheme' });
      const pick = (e) => { sel = e.id; draw(); };
      function draw(want = scheme.value) {
        list.replaceChildren(...SOUND_EVENTS.map((e) => h('div', { role: 'option', class: 'pick', 'aria-selected': String(e.id === sel), onclick: () => pick(e) }, silent(e.id) ? h('span', { class: 'no-icon' }) : icon('volume', 16), e.name)));
        const own = userSounds.files.get(sel);
        const other = draft.soundMap[sel]; use.replaceChildren(h('option', { value: 'none', selected: silent(sel) }, '(None)'), h('option', { value: 'built', selected: !silent(sel) && !own && !other }, `${event().name} (built in)`), h('optgroup', { label: 'Sounds of other events' }, SOUND_EVENTS.filter((e) => e.id !== sel).map((e) => h('option', { value: `as:${e.id}`, selected: !silent(sel) && !own && other === e.id }, e.name))), own ? h('option', { value: 'own', selected: !silent(sel) }, own.name) : null);
        bPlay.disabled = silent(sel);
        const n = draft.silentSounds.length, mine = Object.entries(saved()).filter(([, x]) => !userSounds.files.size && sameSet(x)).map(([k]) => `own:${k}`), now = mine.includes(want) ? want : n === SOUND_EVENTS.length ? 'none' : mine[0] || (n || userSounds.files.size || Object.keys(draft.soundMap).length ? 'custom' : 'default');
        scheme.replaceChildren(...[['default', 'Windows Default'], ['none', 'No Sounds'], ...Object.keys(saved()).sort().map((k) => [`own:${k}`, k]), ...(now === 'custom' ? [['custom', 'Custom']] : [])].map(([v, t]) => h('option', { value: v, selected: v === now }, t))); drop.disabled = !now.startsWith('own:'); saveAs.disabled = !!userSounds.files.size;
        name.textContent = own ? `Your file: ${own.name}` : '';
      }
      use.addEventListener('change', () => { const v = use.value; set('silentSounds', v === 'none' ? [...new Set([...draft.silentSounds, sel])] : draft.silentSounds.filter((x) => x !== sel)); if (v !== 'none' && v !== 'own') { const rest = { ...draft.soundMap }; delete rest[sel]; set('soundMap', v === 'built' ? rest : { ...rest, [sel]: v.slice(3) }); } if (v !== 'none' && v !== 'own' && userSounds.files.has(sel)) userSounds.remove(sel); else draw(); });
      scheme.addEventListener('change', () => { if (scheme.value === 'none') set('silentSounds', SOUND_EVENTS.map((e) => e.id)); else if (scheme.value !== 'custom') { const v = scheme.value, x = v === 'default' ? { silent: [], map: {} } : saved()[v.slice(4)]; set('silentSounds', [...x.silent]); set('soundMap', { ...x.map }); for (const id of [...userSounds.files.keys()]) userSounds.remove(id); draw(v); return; } draw(); });
      const browse = async () => {
        const files = await pickFiles('audio/*,.wav,.mp3,.ogg', true); if (!files.length || win.closed) return;
        let done = 0, last = null, kept = true; const bad = [];
        for (const f of files) {
          // One file goes to the selected event. Several are matched to events by their names.
          const to = files.length === 1 ? event() : SOUND_EVENTS.find((e) => e.file.test(f.name));
          if (!to) { bad.push(`${f.name}: no matching event`); continue; }
          if (f.size > MAX_BYTES) { bad.push(`${f.name}: larger than ${formatBytes(MAX_BYTES)}`); continue; }
          try { const bytes = await f.arrayBuffer(); await decode(bytes); kept = (await userSounds.set(to.id, f.name.slice(0, 120), bytes)) && kept; done++; last = to; } catch { bad.push(`${f.name}: not a sound this browser can play`); }
        }
        if (win.closed) return;
        if (last) { set('silentSounds', draft.silentSounds.filter((x) => x !== last.id)); if (files.length === 1) play(last.id, { always: true }); }
        draw();
        if (bad.length) os.dialogs.error(`${done ? `${done} added. ` : ''}These files were left out:\n\n${bad.slice(0, 8).join('\n')}`, 'Sounds and Audio Devices', win); else if (files.length > 1 || !kept) os.dialogs.alert({ title: 'Sounds and Audio Devices', owner: win, text: kept ? `${done} sounds are now in use.` : 'The sound is in use, but this browser could not save it for your next visit.' });
      };
      win.scope.on(userSounds, 'change', () => draw());
      listKeys(list, () => SOUND_EVENTS, event, pick);
      draw();
      return [{ id: 'volume', label: 'Volume', build: () => volumeTab(check) }, { id: 'sounds', label: 'Sounds', build: () => h('div', { class: 'display-tab' }, h('p', null, 'A sound scheme is a set of sounds applied to events in Windows. Pick an event to hear it, silence it, or use a sound file from your computer.'), h('div', { class: 'saver-row' }, h('label', { for: scheme.id }, 'Sound scheme:'), scheme, saveAs, drop), h('div', null, h('span', null, 'Program events:'), list), h('div', { class: 'saver-row' }, use, bPlay, btn('Browse...', browse)), name, h('small', null, 'Pick several files at once and Windows matches them to events by name. Your files stay in this browser.')) }, ...devicePages(win, os, all)];
    };
    const t = sheet(win, ['silentSounds', 'soundMap', 'trayVolume', 'speakerId', 'micId'], build);
    t.show(args.tab || 'sounds'); win.on('args', (a) => a.tab && t.show(a.tab));
  },
};
