// How a dancer stands at any moment of a dance. No drawing here. Lengths are in
// units, up is negative, and the floor is at 0.
export const BODY = { leg: 25, arm: 20, hip: 49, chest: 32, neck: 9 };
/** One pose per beat: hip x, dip, lean, head tilt, then the left and right hand from the shoulders, and the feet. */
const P = (hx, dip, lean, head, lx, ly, rx, ry, lf, lu, rf, ru) => ({ hx, dip, lean, head, lx, ly, rx, ry, lf, lu, rf, ru });
const STAND = P(0, 2, 0, 0, -24, 39, 24, 39, -11, 0, 11, 0);
export const DANCES = {
  idle: { name: 'Waiting', poses: [STAND, P(2, 3, 2, 4, -22, 39, 26, 39, -11, 0, 11, 0), STAND, P(-2, 3, -2, -4, -26, 39, 22, 39, -11, 0, 11, 0)] },
  disco: { name: 'Disco', poses: [
    P(4, 5, 6, 8, -22, 20, 24, -30, -16, 0, 12, 0), P(-3, 9, -6, -6, -22, 20, -10, 24, -16, 0, 12, 0), P(4, 5, 6, 8, -22, 20, 26, -28, -16, 0, 12, 0), P(-3, 9, -6, -6, -22, 20, -12, 26, -16, 0, 12, 0),
    P(-4, 5, -6, -8, -24, -30, 22, 20, -12, 0, 16, 0), P(3, 9, 6, 6, 10, 24, 22, 20, -12, 0, 16, 0), P(-4, 5, -6, -8, -26, -28, 22, 20, -12, 0, 16, 0), P(3, 9, 6, 6, 12, 26, 22, 20, -12, 0, 16, 0)] },
  robot: { name: 'Robot', snap: true, poses: [
    P(0, 3, 0, 0, -31, 22, 31, 22, -11, 0, 11, 0), P(0, 3, 0, 16, -34, 2, 31, 22, -11, 0, 11, 0), P(0, 3, 8, 16, -34, 2, 34, 2, -11, 0, 11, 0), P(0, 8, 8, -16, -22, -20, 34, 2, -11, 0, 11, 0),
    P(0, 8, -8, -16, -22, -20, 22, 28, -11, 0, 11, 0), P(0, 3, -8, 0, -30, 25, 33, -20, -11, 0, 11, 10), P(4, 3, 0, 0, -31, 22, 22, -20, -11, 0, 18, 0), P(0, 3, 0, 0, -31, 22, 31, 22, -11, 0, 11, 0)] },
  swing: { name: 'Swing', poses: [
    P(-3, 6, 8, 4, -33, 6, 30, 20, -9, 0, 24, 12), P(0, 3, 0, 0, -31, 16, 31, 16, -9, 0, 9, 0), P(3, 6, -8, -4, -30, 20, 33, 6, -24, 12, 9, 0), P(0, 3, 0, 0, -31, 16, 31, 16, -9, 0, 9, 0),
    P(-6, 10, 10, 8, -26, 26, 26, -14, -20, 0, 6, 6), P(0, 4, 0, 0, -30, -8, 30, -8, -8, 0, 8, 0), P(6, 10, -10, -8, -26, -14, 26, 26, -6, 6, 20, 0), P(0, 4, 0, 0, -30, -8, 30, -8, -8, 0, 8, 0)] },
  shuffle: { name: 'Shuffle', poses: [
    P(-9, 5, -4, -4, -26, 18, 25, 33, -24, 0, 0, 5), P(-10, 9, -4, 4, -25, 33, 24, 18, -22, 0, -6, 0), P(0, 5, 4, 4, -25, 33, 26, 18, -10, 5, 12, 0), P(2, 9, 4, -4, -24, 18, 25, 33, -6, 0, 12, 0),
    P(9, 5, 4, 4, -25, 33, 26, 18, 0, 5, 24, 0), P(10, 9, 4, -4, -24, 18, 25, 33, 6, 0, 22, 0), P(0, 5, -4, -4, -26, 18, 25, 33, -12, 0, 10, 5), P(-2, 9, -4, 4, -25, 33, 24, 18, -12, 0, 6, 0)] },
};
export const STYLES = ['disco', 'robot', 'swing', 'shuffle'];
/** The dance for a beat: a mix changes every sixteen beats. */
export const danceAt = (style, beat) => (style === 'mix' ? STYLES[Math.floor(Math.max(0, beat) / 16) % STYLES.length] : style);

/** The joint between two ends: a knee or an elbow. `side` says which way it bends. */
export function bend(a, b, part, side) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.min(Math.hypot(dx, dy), part * 2 - 0.01) || 0.01, ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1), up = Math.sqrt(Math.max(0, part * part - d * d / 4));
  return { joint: { x: a.x + ux * d / 2 - uy * up * side, y: a.y + uy * d / 2 + ux * up * side }, end: { x: a.x + ux * d, y: a.y + uy * d } };
}
const rad = Math.PI / 180;
/** Every joint of the dancer at a beat. */
export function pose(style, beat) {
  const { poses, snap } = DANCES[style], n = poses.length, at = ((beat % n) + n) % n, i = Math.floor(at), f = at - i, a = poses[i], b = poses[(i + 1) % n];
  const k = snap ? Math.min(1, Math.max(0, (f - 0.55) / 0.25)) : f * f * (3 - 2 * f), p = Object.fromEntries(Object.keys(a).map((key) => [key, a[key] + (b[key] - a[key]) * k]));
  const hop = style === 'idle' || snap ? 0 : Math.sin(f * Math.PI) * 2.5, hip = { x: p.hx, y: -(BODY.hip - p.dip) - hop / 2 }, s = Math.sin(p.lean * rad), c = Math.cos(p.lean * rad);
  const chest = { x: hip.x + s * BODY.chest, y: hip.y - c * BODY.chest }, head = { x: chest.x + s * BODY.neck, y: chest.y - c * BODY.neck };
  const limb = (from, to, part, side) => { const r = bend(from, to, part, side); return [from, r.joint, r.end]; }, off = (x, y) => ({ x: chest.x + c * x - s * y, y: chest.y + s * x + c * y });
  return {
    hip, chest, head, lean: p.lean, tilt: p.lean + p.head,
    arms: [[-1, p.lx, p.ly], [1, p.rx, p.ry]].map(([side, x, y]) => limb(off(side * 11, 3), { x: chest.x + x, y: chest.y + y }, BODY.arm, side)),
    legs: [[-1, p.lf, p.lu], [1, p.rf, p.ru]].map(([side, x, up]) => limb({ x: hip.x + side * 6, y: hip.y }, { x, y: -up }, BODY.leg, -side)),
  };
}
