// The bulletin board HyperTerminal calls. It lives in this page: it is given
// what to show, and takes and gives text as a modem would. No DOM.
const E = '\x1b[', C = { off: `${E}0m`, red: `${E}1;31m`, green: `${E}1;32m`, amber: `${E}1;33m`, blue: `${E}1;34m`, pink: `${E}1;35m`, cyan: `${E}1;36m`, white: `${E}1;37m`, dim: `${E}1;30m` };
const NL = '\r\n', CLEAR = `${E}2J${E}H`, POSTS = 40, TEXT = 300, NAME = 20;
const clean = (s) => s.replace(/[\x00-\x1f\x7f]/g, '');
/** Breaks text at spaces so that it fits. */
export function fold(text, width, indent = '') {
  const out = []; for (const para of text.split(/\r?\n/)) { let line = ''; for (let w of para.split(' ')) { while (w.length > width - indent.length) { if (line) { out.push(line); line = ''; } out.push((out.length ? indent : '') + w.slice(0, width - indent.length)); w = w.slice(width - indent.length); } if (line && line.length + 1 + w.length > width) { out.push(line); line = indent + w; } else line = line ? `${line} ${w}` : w; } out.push(line); }
  return out;
}

/** The landing game. Speeds are down toward the ground; each turn is ten seconds. */
export class Lander {
  constructor() { Object.assign(this, { height: 500, speed: 50, fuel: 120, turn: 0, over: null }); }
  burn(n) {
    const b = Math.max(0, Math.min(30, this.fuel, n)), next = this.speed + 5 - b, mid = (this.speed + next) / 2; this.turn++; this.fuel -= b;
    if (this.height - mid > 0) { this.height -= mid; this.speed = next; return this; }
    // It reaches the ground during this turn. v*v = u*u + 2as
    const a = 5 - b; this.speed = Math.sqrt(Math.max(0, this.speed ** 2 + 2 * a * this.height)); this.height = 0; this.over = this.speed <= 2 ? 'perfect' : this.speed <= 10 ? 'good' : this.speed <= 25 ? 'rough' : 'crash'; return this;
  }
  get score() { return this.over === 'crash' ? 0 : Math.round({ perfect: 1000, good: 700, rough: 300 }[this.over] + this.fuel * 5); }
}

export class Bbs {
  /** `site` is { person, links, projects, resume }, `box` is { get(), set(v) } for the board's own memory. */
  constructor({ cols = 80, rows = 24, site, box, now = Date.now, when = (t) => new Date(t).toLocaleString() }) { Object.assign(this, { cols: Math.max(30, cols), rows, site, box, now, when, closed: false, name: 'Guest', from: now() }); this.key = null; this.line = null; }
  #save(part) { this.box.set({ ...this.box.get(), ...part }); }
  #rule(ch = '-', color = C.blue) { return `${color}${ch.repeat(Math.min(this.cols - 1, 72))}${C.off}${NL}`; }
  #ask(prompt, fn, max = 60) { this.key = null; this.line = { text: '', fn, max }; return prompt; }
  #press(fn) { this.line = null; this.key = fn; return ''; }
  #pause(then) { return `${NL}${C.dim}Press any key...${C.off}${this.#press(() => then())}`; }

  connect() {
    const memory = this.box.get(); this.#save({ calls: memory.calls + 1 }); const wide = this.cols >= 60, art = wide
      ? [' ____    _    ____  _  ______   ___   ___  __  __ ', '|  _ \\  / \\  |  _ \\| |/ /  _ \\ / _ \\ / _ \\|  \\/  |', '| | | |/ _ \\ | |_) | \' /| |_) | | | | | | | |\\/| |', '| |_| / ___ \\|  _ <| . \\|  _ <| |_| | |_| | |  | |', '|____/_/   \\_\\_| \\_\\_|\\_\\_| \\_\\\\___/ \\___/|_|  |_|']
      : [' D A R K R O O M'];
    return `${CLEAR}${art.map((l, i) => `${[C.red, C.red, C.amber, C.amber, C.white][i]}${l}`).join(NL)}${C.off}${NL}${this.#rule('=')}${fold(`The bulletin board of ${this.site.person.name}'s desktop.`, this.cols - 1).join(NL)}${NL}${fold('It runs inside this page. No call leaves your computer.', this.cols - 1).join(NL)}${NL}${NL}You are caller number ${C.cyan}${memory.calls + 1}${C.off} on this computer.${NL}${NL}`
      + this.#ask('What is your name? (Enter for Guest) ', (t) => { this.name = t || memory.name || 'Guest'; if (t) this.#save({ name: t }); return `${NL}Welcome, ${C.green}${this.name}${C.off}.${NL}${this.#pause(() => this.menu())}`; }, NAME);
  }
  menu() {
    const items = [['A', `About ${this.site.person.name.split(' ')[0]}`], ['R', 'Resume'], ['P', 'Projects'], ['L', 'Links'], ['M', `Message wall (${this.box.get().posts.length})`], ['W', 'Write on the wall'], ['D', 'Door game: Lander'], ['T', 'Time on line'], ['G', 'Goodbye']];
    const go = { A: () => this.#about(), R: () => this.#pages(this.site.resume, () => this.menu()), P: () => this.#projects(), L: () => this.#links(), M: () => this.#wall(), W: () => this.#write(), D: () => this.#intro(), T: () => `${this.#time()}${this.#pause(() => this.menu())}`, G: () => this.#bye() };
    return `${CLEAR}${C.amber}MAIN MENU${C.off}${NL}${this.#rule()}${items.map(([k, t]) => ` ${C.white}[${C.cyan}${k}${C.white}]${C.off} ${t}`).join(NL)}${NL}${this.#rule()}Your choice: ${this.#press((k) => { const f = go[k.toUpperCase()]; return f ? `${k.toUpperCase()}${NL}${f()}` : ''; })}`;
  }
  #heads(t) { return `${CLEAR}${C.amber}${t}${C.off}${NL}${this.#rule()}`; }
  #about() { const p = this.site.person; return `${this.#heads(p.name)}${C.green}${p.title}, ${p.company}${C.off}${NL}${NL}${fold(p.summary, this.cols - 2).join(NL)}${NL}${NL}Email: ${p.email}${NL}${this.#pause(() => this.menu())}`; }
  #links() { return `${this.#heads('LINKS')}${this.site.links.map((l) => `${C.white}${l.label}${C.off}${NL}  ${l.text}`).join(NL)}${NL}${this.#pause(() => this.menu())}`; }
  /** A long text, a screen at a time. */
  #pages(text, then) {
    const lines = fold(text, this.cols - 1, '  '), step = this.rows - 2; let at = 0;
    const more = () => { const part = lines.slice(at, at + step); at += step; const last = at >= lines.length; return `${CLEAR}${part.join(NL)}${NL}${last ? `${C.dim}-- End. Press any key --${C.off}` : `${C.dim}-- More: any key. Q to stop --${C.off}`}${this.#press((k) => (last || k.toUpperCase() === 'Q' ? then() : more()))}`; };
    return more();
  }
  #projects() {
    const list = this.site.projects; return `${this.#heads('PROJECTS')}${list.map((p, i) => ` ${C.white}[${C.cyan}${i + 1}${C.white}]${C.off} ${p.name}`).join(NL)}${NL} ${C.white}[${C.cyan}Q${C.white}]${C.off} Back${NL}${this.#rule()}Your choice: ${this.#press((k) => { if (k.toUpperCase() === 'Q') return this.menu(); const p = list[+k - 1]; return p ? this.#pages(`${p.name}\n${p.site}\n\n${p.blurb}\n\n${p.detail}\n\n${p.tags.join(', ')}`, () => this.#projects()) : ''; })}`;
  }
  #wall() { const posts = this.box.get().posts; return this.#pages(`MESSAGE WALL\nThese messages are kept in this browser only.\n\n${posts.length ? posts.map((p) => `${p.who}, ${this.when(p.at)}\n${p.text}\n`).join('\n') : 'Nobody has written yet. Press W in the main menu to be first.'}`, () => this.menu()); }
  #write() { return `${this.#heads('WRITE ON THE WALL')}${fold('Type one message and press Enter. An empty line goes back. It is kept in this browser only, and nobody else can read it.', this.cols - 1).join(NL)}${NL}${NL}${this.#ask('> ', (t) => { if (!t) return this.menu(); this.#save({ posts: [{ who: this.name, at: this.now(), text: t }, ...this.box.get().posts].slice(0, POSTS) }); return `${NL}${C.green}Posted.${C.off}${NL}${this.#pause(() => this.menu())}`; }, TEXT)}`; }
  #time() { const s = Math.round((this.now() - this.from) / 1000); return `${this.#heads('TIME ON LINE')}You have been connected for ${Math.floor(s / 60)} minutes and ${s % 60} seconds.${NL}`; }
  #intro() {
    const best = this.box.get().best; return `${this.#heads('LANDER')}${fold('Bring the lander down softly. Each turn, gravity adds 5 to your speed, and every unit of fuel you burn takes 1 away. Burn 0 to 30 a turn. Touch down at 10 or less.', this.cols - 1).join(NL)}${NL}${best ? `${NL}Best landing: ${C.green}${best.score}${C.off} by ${best.who}${NL}` : ''}${this.#pause(() => this.#fly(new Lander(), true))}`;
  }
  #fly(g, first = false) {
    const col = (v, n) => String(Math.round(v)).padStart(n), row = `${col(g.turn, 4)} ${col(g.height, 7)} ${col(g.speed, 6)} ${col(g.fuel, 5)}  `, top = first ? `${CLEAR}${C.cyan}TURN  HEIGHT  SPEED  FUEL  BURN${C.off}${NL}` : '';
    const turn = (n) => { g.burn(n); return g.over ? this.#landed(g) : this.#fly(g); };
    if (g.fuel <= 0) { let out = `${top}${row}${C.red}out of fuel${C.off}${NL}`; while (!g.over) g.burn(0); return out + this.#landed(g); }
    return `${top}${row}${this.#ask('', (t) => (/^\d{1,3}$/.test(t) ? `${NL}${turn(+t)}` : t.toUpperCase() === 'Q' ? this.menu() : `${NL}${C.dim}Type a number from 0 to 30, or Q to leave.${C.off}${NL}${this.#fly(g)}`), 3)}`;
  }
  #landed(g) {
    const said = { perfect: [C.green, 'A perfect landing. The camera on your leg did not even shake.'], good: [C.green, 'A good landing. Everyone walks out.'], rough: [C.amber, 'A rough landing. You are down, but the lander stays here.'], crash: [C.red, 'You hit the ground too fast. There is a new crater with your name on it.'] }[g.over], best = this.box.get().best, record = g.score > (best?.score || 0); if (record) this.#save({ best: { who: this.name, score: g.score } });
    return `${NL}${said[0]}${fold(said[1], this.cols - 1).join(NL)}${C.off}${NL}Speed at the ground: ${g.speed.toFixed(1)}. Score: ${g.score}.${record ? ` ${C.pink}A new best!${C.off}` : ''}${NL}${NL}Play again? (Y/N) ${this.#press((k) => (k.toUpperCase() === 'Y' ? this.#fly(new Lander(), true) : 'N\r\x1b'.includes(k.toUpperCase()) ? this.menu() : ''))}`;
  }
  #bye() { this.closed = true; return `${NL}Thank you for calling, ${this.name}.${NL}${NL}${C.red}NO CARRIER${C.off}${NL}`; }

  /** Takes what was typed, and gives back what the board sends. */
  input(text) {
    let out = '';
    for (const ch of text.replace(/\r\n/g, '\r').replace(/\x1b\[[0-9;]*[A-Za-z~]/g, '')) {
      if (this.closed) break;
      if (this.key) { out += this.key(ch === '\n' ? '\r' : ch); continue; }
      const l = this.line; if (!l) continue;
      if (ch === '\r' || ch === '\n') { this.line = null; out += l.fn(clean(l.text).trim()); } else if (ch === '\b' || ch === '\x7f') { if (l.text) { l.text = [...l.text].slice(0, -1).join(''); out += '\b \b'; } } else if (ch >= ' ' && l.text.length < l.max) { l.text += ch; out += ch; }
    }
    return out;
  }
}
export const isMemory = (v) => !!v && typeof v === 'object' && Number.isInteger(v.calls) && v.calls >= 0 && typeof v.name === 'string' && v.name.length <= NAME && Array.isArray(v.posts) && v.posts.length <= POSTS && v.posts.every((p) => p && typeof p.who === 'string' && p.who.length <= NAME && Number.isFinite(p.at) && typeof p.text === 'string' && p.text.length <= TEXT) && (v.best === null || (typeof v.best === 'object' && typeof v.best.who === 'string' && v.best.who.length <= NAME && Number.isFinite(v.best.score)));
