// DirectX Diagnostic Tool: what this browser really has for pictures, sound and
// input, and tests that use it. The 3D test draws with WebGL.
import { register } from '../core/registry.js';
import { h, reducedMotion } from '../core/util.js';
import { tabs } from '../core/tabs.js';
import { channel, soundState } from '../core/sound.js';
import { dateTimeText } from '../core/region.js';

const MANY = 'Not shared by this browser';
const results = {}; // what each test ended with, until the page is reloaded

/** Asks a throwaway context about the graphics hardware. */
function graphics() {
  const c = h('canvas', { width: 8, height: 8 }), two = c.getContext('webgl2'), gl = two || c.getContext('webgl');
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const got = {
    version: two ? 'WebGL 2.0' : 'WebGL 1.0', name: String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || MANY), maker: String(gl.getParameter(info ? info.UNMASKED_VENDOR_WEBGL : gl.VENDOR) || MANY),
    texture: gl.getParameter(gl.MAX_TEXTURE_SIZE), samples: two ? gl.getParameter(gl.MAX_SAMPLES) : 0,
  };
  got.software = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(got.name);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return got;
}

const VERTEX = 'attribute vec3 p;attribute vec3 n;attribute vec2 t;uniform mat4 m;uniform mat3 r;varying float l;varying vec2 v;void main(){l=.35+.65*max(0.,dot(normalize(r*n),normalize(vec3(.4,.6,1.))));v=t;gl_Position=m*vec4(p,1.);}';
const PIXEL = 'precision mediump float;varying float l;varying vec2 v;uniform sampler2D s;void main(){gl_FragColor=vec4(texture2D(s,v).rgb*l,1.);}';
/** The side of the cube: a yellow panel with a cross and a black rim. */
function face() {
  const c = h('canvas', { width: 128, height: 128 }), g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 128, 128);
  k.addColorStop(0, '#ffe25a'); k.addColorStop(1, '#f0a818'); g.fillStyle = '#1b1b1b'; g.fillRect(0, 0, 128, 128); g.fillStyle = k; g.fillRect(7, 7, 114, 114);
  g.strokeStyle = '#1b1b1b'; g.lineWidth = 17; g.lineCap = 'round'; g.beginPath(); g.moveTo(37, 37); g.lineTo(91, 91); g.moveTo(91, 37); g.lineTo(37, 91); g.stroke();
  return c;
}
/** Sets up the cube. Returns draw(angle), or throws when the graphics cannot do it. */
function cube(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true }); if (!gl) throw new Error('This browser does not offer 3D drawing (WebGL).');
  const prog = gl.createProgram();
  for (const [kind, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, PIXEL]]) { const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('The graphics hardware refused the test program.'); gl.attachShader(prog, s); }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('The graphics hardware refused the test program.'); gl.useProgram(prog);
  const data = [];
  for (let axis = 0; axis < 3; axis++) for (const d of [1, -1]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[axis] = n[axis] = d; p[(axis + 1) % 3] = a; p[(axis + 2) % 3] = b; data.push(...p, ...n, (a + 1) / 2, (b + 1) / 2); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  for (const [name, size, at] of [['p', 3, 0], ['n', 3, 12], ['t', 2, 24]]) { const i = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 32, at); }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, face()); gl.generateMipmap(gl.TEXTURE_2D);
  gl.enable(gl.DEPTH_TEST); gl.clearColor(0.05, 0.09, 0.32, 1);
  const um = gl.getUniformLocation(prog, 'm'), ur = gl.getUniformLocation(prog, 'r');
  return { end: () => gl.getExtension('WEBGL_lose_context')?.loseContext(), draw(angle) {
    const [a, b] = [angle, angle * 0.7 + 0.5], [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    const r = [ca, sb * sa, -cb * sa, 0, cb, sb, sa, -sb * ca, cb * ca], f = 2.4, near = 1, far = 12, z = -5.2, w = canvas.height / canvas.width, A = (far + near) / (near - far), B = 2 * far * near / (near - far);
    const row = (i) => [f * w * r[i], f * r[i + 1], A * r[i + 2], -r[i + 2]];
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(um, false, [...row(0), ...row(3), ...row(6), 0, 0, A * z + B, -z]); gl.uniformMatrix3fv(ur, false, r); gl.drawArrays(gl.TRIANGLES, 0, 36);
  } };
}

register({
  id: 'dxdiag', name: 'DirectX Diagnostic Tool', icon: 'dxdiag', category: null, width: 620, height: 470, minWidth: 310, minHeight: 330, single: true, keywords: 'dxdiag graphics sound test webgl gamepad joystick cube',
  open(win, args, os) {
    const { dialogs, vfs } = os, any = (q) => matchMedia(q).matches, gpu = graphics();
    const PAGES = {
      system: () => [['Current Date/Time', dateTimeText(Date.now())], ['Operating System', 'Microsoft Windows XP (a tribute that runs in your browser)'], ['Browser', navigator.userAgent], ['Processor', navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} logical processors` : MANY], ['Memory', navigator.deviceMemory ? `About ${navigator.deviceMemory} GB` : MANY], ['Language', navigator.language]],
      display: () => [['Name', gpu?.name || 'No 3D graphics'], ['Manufacturer', gpu?.maker || MANY], ['Drawing library', gpu?.version || 'None'], ['Largest texture', gpu ? `${gpu.texture} x ${gpu.texture}` : 'None'], ['Smoothing samples', gpu?.samples ? `Up to ${gpu.samples}` : MANY], ['Current Display Mode', `${screen.width} x ${screen.height} (${screen.colorDepth} bit)`], ['WebGPU', navigator.gpu ? 'Offered' : 'Not offered']],
      sound: () => { const s = soundState(); return [['Sound', s.available ? 'Web Audio' : 'None'], ['State', { none: 'Not started yet', running: 'Running', suspended: 'Waiting for a click' }[s.state] || s.state], ['Volume', os.settings.get('muted') ? 'Muted' : `${Math.round(os.settings.get('volume') * 100)}%`], ...heard]; },
      input: () => [['Mouse or trackpad', any('(any-pointer: fine)') ? 'Attached' : 'Not found'], ['Touch screen', navigator.maxTouchPoints ? `${navigator.maxTouchPoints} touch points` : 'Not found'], ...pads().flatMap((p) => [[`Game controller ${p.index + 1}`, p.id.slice(0, 70)]])],
    };
    let heard = []; // sample rate and outputs, known once sound has started
    const pads = () => [...(navigator.getGamepads?.() || [])].filter(Boolean);
    const TESTS = { flat: 'DirectDraw test', cube: 'Direct3D test', sound: 'DirectSound test' };
    const notes = {
      system: () => ['Nothing on these pages is sent anywhere.'],
      display: () => [!gpu ? 'This browser offers no 3D graphics, so the Direct3D test cannot run.' : gpu.software ? 'The processor draws the graphics here, not a graphics card. 3D may be slow.' : 'No problems found.', ...said('flat', 'To test drawing, click "Test DirectDraw".'), ...said('cube', 'To test 3D, click "Test Direct3D". It draws with WebGL.')],
      sound: () => [!soundState().available ? 'This browser cannot play sound.' : os.settings.get('muted') ? 'The sound is muted, so the test cannot be heard.' : 'No problems found.', ...said('sound', 'To test sound, click "Test DirectSound".')],
      input: () => ['No problems found.', 'Press a key, a mouse button or a button of a game controller here to see it arrive.'],
    };
    const said = (k, hint) => [results[k] ? `${TESTS[k]} results: ${results[k]}` : hint];

    const table = (rows) => h('dl', { class: 'dx-facts' }, rows.flatMap(([k, v]) => [h('dt', null, `${k}:`), h('dd', null, v)]));
    const box = (title, ...kids) => h('fieldset', null, h('legend', null, title), kids);
    const parts = {}; // id -> what is drawn again after a test
    const page = (id, title, ...more) => () => { const facts = h('div'), says = h('ul', { class: 'dx-notes', role: 'status' }); parts[id] = () => { facts.replaceChildren(table(PAGES[id]())); says.replaceChildren(...notes[id]().map((t) => h('li', null, t))); }; parts[id](); return h('div', { class: 'display-tab' }, box(title, facts), ...more, box('Notes', says)); };
    const again = () => Object.values(parts).forEach((f) => f());

    async function ask(k, text) { const ok = await dialogs.confirm({ title: 'DirectX Diagnostic Tool', owner: win, icon: 'question', text }); if (win.closed) return; results[k] = ok ? 'All tests were successful.' : 'The test ended, but you did not see or hear it.'; again(); }
    const failed = async (k, why) => { results[k] = `Failed. ${why}`; again(); await dialogs.error(why, 'DirectX Diagnostic Tool', win); };
    /** Shows a picture for a few seconds. paint(canvas) returns { draw(seconds), end } . */
    const stage = (title, text, secs, paint) => dialogs.modal({ title, owner: win, width: 372, className: 'dx-stage', build(w, done) {
      const c = h('canvas', { width: 680, height: 440, role: 'img', 'aria-label': text }), t0 = performance.now(), p = paint(c); let shown = 0;
      w.body.append(c, h('p', null, text), h('div', { class: 'button-row' }, dialogs.button('Stop', () => done('stopped'), { 'data-autofocus': '' })));
      w.scope.add(() => p.end?.()); w.scope.loop(() => { const t = (performance.now() - t0) / 1000; p.draw(t); shown++; if (t > secs && shown > 5) { done('done'); return false; } return true; });
    } });
    async function testFlat() {
      if (!(await dialogs.confirm({ title: 'DirectX Diagnostic Tool', owner: win, text: 'This will test drawing. Black and white boxes appear first, then a white box that moves around. Continue?' })) || win.closed) return;
      const still = reducedMotion();
      const got = await stage('DirectDraw Test', 'Black and white boxes, then a moving box', 5, (c) => { const g = c.getContext('2d'), tri = (v) => Math.abs((v % 2) - 1); return { draw(t) {
        g.fillStyle = '#000'; g.fillRect(0, 0, 680, 440); g.fillStyle = '#fff';
        if (t < 2) for (let i = 0; i < 5; i++) { if (i % 2) continue; g.fillRect(i * 34, i * 22, 680 - i * 68, 440 - i * 44); g.fillStyle = '#000'; g.fillRect((i + 1) * 34, (i + 1) * 22, 680 - (i + 1) * 68, 440 - (i + 1) * 44); g.fillStyle = '#fff'; } else { const u = still ? 0.5 : t; g.fillRect(tri(u * 0.9) * 600, tri(u * 1.3) * 360, 80, 80); }
      } }; });
      if (got === 'done') await ask('flat', still ? 'Did you see the boxes?' : 'Did you see the boxes, and then the moving box?');
    }
    async function testCube() {
      const still = reducedMotion();
      if (!(await dialogs.confirm({ title: 'DirectX Diagnostic Tool', owner: win, text: `This will test 3D drawing. You should see a ${still ? '' : 'spinning '}cube. Continue?` })) || win.closed) return;
      try { cube(h('canvas', { width: 8, height: 8 })).end(); } catch (err) { await failed('cube', err.message); return; }
      const got = await stage('Direct3D Test', still ? 'A cube' : 'A spinning cube', 6, (c) => { const q = cube(c); return { end: q.end, draw: (t) => q.draw(still ? 0.7 : t * 1.2 + 0.4) }; });
      if (got === 'done') await ask('cube', still ? 'Did you see the cube?' : 'Did you see the spinning cube?');
    }
    async function testSound() {
      const RATES = [8000, 22050, 44100], SIDES = [['left', -1], ['right', 1], ['both', 0]];
      if (!(await dialogs.confirm({ title: 'DirectX Diagnostic Tool', owner: win, text: 'This will test sound. You should hear nine short notes: left, right and both speakers, three times, each time clearer. Continue?' })) || win.closed) return;
      const got = await dialogs.modal({ title: 'DirectSound Test', owner: win, width: 330, build(w, done) {
        const line = h('p', { role: 'status', class: 'dx-now' }, 'Starting...'), ch = channel(w.scope, 0.35, 'music');
        w.body.append(h('div', { class: 'tool-pad' }, line), h('div', { class: 'button-row' }, dialogs.button('Stop', () => done('stopped'), { 'data-autofocus': '' })));
        if (!ch) { done('none'); return; }
        const c = ch.ctx; c.resume?.().catch(() => {}); heard = [['Sample rate', `${c.sampleRate} Hz`], ['Speakers', `Up to ${c.destination.maxChannelCount}`], ['Delay', c.baseLatency ? `${Math.round(c.baseLatency * 1000)} ms` : MANY]];
        let i = 0;
        const next = () => {
          if (i === 9) { done('done'); return; }
          const rate = RATES[Math.floor(i / 3)], [side, pan] = SIDES[i % 3], b = c.createBuffer(1, rate * 0.4, rate), d = b.getChannelData(0), steps = rate < 10000 ? 128 : 32768;
          for (let k = 0; k < d.length; k++) { const t = k / rate, v = [1, 2, 3, 5, 9].reduce((a, n) => a + Math.sin(2 * Math.PI * 440 * n * t) / (n * 1.9), 0) * Math.min(1, t * 60) * Math.exp(-t * 5); d[k] = Math.round(v * steps) / steps; }
          const src = c.createBufferSource(), p = c.createStereoPanner?.(); src.buffer = b; if (p) { p.pan.value = pan; src.connect(p).connect(ch.node); } else src.connect(ch.node); src.start();
          line.textContent = `${rate} Hz, ${rate < 10000 ? 8 : 16} bit: ${side === 'both' ? 'both speakers' : `${side} speaker`}`; i++; w.scope.timeout(next, 520);
        };
        next();
      } });
      if (win.closed) return; again();
      if (got === 'none') await failed('sound', 'This browser cannot play sound.'); else if (got === 'done') await ask('sound', 'Did you hear the notes from the left, the right and then both?');
    }

    // ---- Input arrives live ----
    const last = h('p', { class: 'dx-last' }, 'Nothing yet.'), saw = (t) => { last.textContent = t; };
    win.scope.on(win.el, 'keydown', (e) => { if (t.current === 'input') saw(`Keyboard: ${e.key === ' ' ? 'Space' : e.key}`); }, true);
    win.scope.on(win.body, 'pointerdown', (e) => { if (t.current === 'input') saw(`${{ mouse: 'Mouse', touch: 'Touch', pen: 'Pen' }[e.pointerType] || 'Pointer'}: ${e.pointerType === 'mouse' ? `${['left', 'middle', 'right'][e.button] || 'another'} button` : 'contact'}`); }, true);
    for (const k of ['gamepadconnected', 'gamepaddisconnected']) win.scope.on(window, k, () => parts.input?.());
    win.scope.interval(() => { if (t.current !== 'input') return; for (const p of pads()) { const b = p.buttons.findIndex((x) => x.pressed), a = p.axes.findIndex((x) => Math.abs(x) > 0.5); if (b >= 0) saw(`Game controller ${p.index + 1}: button ${b + 1}`); else if (a >= 0) saw(`Game controller ${p.index + 1}: stick ${Math.floor(a / 2) + 1}`); } }, 100);

    const btn = (label, fn, extra) => h('button', { type: 'button', class: 'btn', onclick: fn, ...extra }, label), row = (...kids) => h('div', { class: 'dx-tests' }, kids);
    const DEFS = [
      { id: 'system', label: 'System', build: page('system', 'System Information', h('p', null, 'This tool reports what your browser offers for graphics, sound and input. If something looks or sounds wrong here, the tests can show which part it is.')) },
      { id: 'display', label: 'Display', build: page('display', 'Device', row(btn('Test DirectDraw', testFlat), btn('Test Direct3D', testCube, { disabled: !gpu }))) },
      { id: 'sound', label: 'Sound', build: page('sound', 'Device', row(btn('Test DirectSound', testSound, { disabled: !soundState().available }))) },
      { id: 'input', label: 'Input', build: page('input', 'Devices', box('Last input', last)) },
    ];
    const next = btn('Next Page', () => { const i = DEFS.findIndex((d) => d.id === t.current); t.show(DEFS[(i + 1) % DEFS.length].id); });
    const t = tabs(DEFS, { label: 'DirectX Diagnostic Tool', onShow: () => again() });
    async function save() {
      const r = await dialogs.file({ mode: 'save', owner: win, name: 'DxDiag', folder: 'documents', filters: [{ label: 'Text Documents (*.txt)', exts: ['txt'] }], defaultExt: 'txt' }); if (!r || win.closed) return;
      const text = DEFS.map((d) => `------------------\n${d.label}\n------------------\n${PAGES[d.id]().map(([k, v]) => `${k}: ${v}`).join('\n')}\nNotes:\n${notes[d.id]().map((x) => `  ${x}`).join('\n')}`).join('\n\n');
      try { vfs.write(r.parent, r.name, `${text}\n`); } catch (err) { dialogs.error(err.message, 'DirectX Diagnostic Tool', win); }
    }
    win.scope.on(os.settings, 'muted', again); win.scope.on(os.settings, 'volume', again);
    win.body.append(h('div', { class: 'dx' }, t.strip, t.panel), h('div', { class: 'button-row' }, next, btn('Save All Information...', save), btn('Exit', () => win.close())));
    t.strip.firstChild.dataset.autofocus = '';
  },
});
