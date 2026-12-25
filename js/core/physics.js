// 投球軌道・打球軌道・球場形状。原点は本塁、+x 一塁側、-z 中堅方向、単位は m と秒
import { clamp, hypot, RAD } from './util.js';

export const BASE_D = 27.43, BH = BASE_D / Math.SQRT2;
export const BASES = [[0, 0], [BH, -BH], [0, -2 * BH], [-BH, -BH], [0, 0]];
export const RUBBER_Z = -18.44, REL_Z = -16.7, G = 9.8, BALL_R = 0.037;
export const ZONE = { hw: 0.25, lo: 0.50, hi: 1.06, cy: 0.78 };
export const FOUL_W = 18;

export const inZone = (x, y) => Math.abs(x) <= ZONE.hw && y >= ZONE.lo - .03 && y <= ZONE.hi + .03;

// theta: 中堅を0、右翼側を+とした角度
export function wallR(st, th) {
  const a = Math.abs(th), q = Math.PI / 4;
  if (a <= q) return st.line + (st.center - st.line) * Math.cos(2 * th) ** .85;
  const d = a - q;
  return d >= Math.PI / 2 ? FOUL_W : Math.min(st.line, FOUL_W / Math.sin(d));
}
export const isFairXZ = (x, z) => z < 0 && Math.abs(x) <= -z + 0.05;

// ---- 投球 ----
// p: {rel:[x,y,z], tgt:[x,y], br:[x,y], T, late, wob, ph}
export function pitchPos(p, t, out = [0, 0, 0]) {
  const s = t / p.T, sc = clamp(s, 0, 1.25), b = Math.pow(sc, p.late), T = p.T;
  const ax = p.tgt[0] - p.br[0], ay = p.tgt[1] - p.br[1];
  out[0] = p.rel[0] + (ax - p.rel[0]) * s + p.br[0] * b;
  out[1] = p.rel[1] + (ay - p.rel[1]) * s + p.br[1] * b + .5 * G * T * T * (sc - sc * sc);
  out[2] = p.rel[2] * (1 - s);
  if (p.wob) { const w = Math.sin(sc * Math.PI); out[0] += Math.sin(sc * 9 + p.ph) * p.wob * w; out[1] += Math.sin(sc * 7 + p.ph * 2) * p.wob * .5 * w; }
  return out;
}
export const flightTime = kmh => -REL_Z / (kmh / 3.6 * .95);

// ---- 打球 ----
const KD = .0056, KL = .0043, DT = 1 / 60;
// 返り値: 1/60秒ごとの点列と、フェア/ファウル・本塁打などの確定情報
export function ballPath(st, p0, v0, spin = 0, opt = {}) {
  let [x, y, z] = p0, [vx, vy, vz] = v0;
  const pts = [], bounces = [];
  let rolling = false, land = -1, foul = null, hr = false, over = -1, wallHit = -1, stopped = -1, apex = y, side = opt.side || 0;
  const N = opt.max || 60 * 13;
  const H = st.wall, passed = { v: false };
  for (let i = 0; i < N; i++) {
    pts.push(x, y, z);
    if (over >= 0 && (y <= standY(st, x, z) || i - over > 240)) { stopped = i; break; }
    for (let s = 0; s < 2; s++) {
      const h = DT / 2;
      if (rolling) {
        const v = hypot(vx, vz), d = (2.2 + v * .13) * h;
        if (v <= d) { vx = vz = 0; } else { vx -= vx / v * d; vz -= vz / v * d; }
        y = BALL_R; vy = 0;
      } else {
        const h2 = vx * vx + vz * vz, v = Math.sqrt(h2 + vy * vy), hv = Math.sqrt(h2) || 1e-6, k = KD * v;
        const L = KL * v * spin, sL = .0022 * v * side;
        const ax = -k * vx - L * vy * vx / hv - sL * vz, az = -k * vz - L * vy * vz / hv + sL * vx, ay = -G - k * vy + L * hv;
        vx += ax * h; vy += ay * h; vz += az * h; y += vy * h;
      }
      const ox = x, oz = z; x += vx * h; z += vz * h;
      const r = Math.sqrt(x * x + z * z);
      if (over < 0 && r > 17.9 && !(isFairXZ(x, z) && r < st.line - .1)) {
        const th = Math.atan2(x, -z), R = wallR(st, th);
        if (r >= R - .05 && !opt.noWall) {
          const fair = Math.abs(th) <= Math.PI / 4 + .001;
          if (y > (fair ? H : 1.6)) {
            over = i; if (foul === null) foul = !fair;
            hr = fair && !foul && land < 0;
          } else {
            // 壁の法線を数値微分で求めて反射
            const e = .01, R2 = wallR(st, th + e), tx = Math.sin(th + e) * R2 - Math.sin(th) * R, tz = -Math.cos(th + e) * R2 + Math.cos(th) * R;
            const tl = hypot(tx, tz) || 1; let nx = tz / tl, nz = -tx / tl; if (nx * x + nz * z > 0) { nx = -nx; nz = -nz; }
            const vn = vx * nx + vz * nz; if (vn < 0) { vx -= 1.42 * vn * nx; vz -= 1.42 * vn * nz; vx *= .72; vz *= .72; }
            x = ox; z = oz; if (wallHit < 0) wallHit = i;
            if (foul === null && land < 0) foul = !fair;
          }
        }
      }
      if (!rolling && y <= BALL_R && over < 0) {
        y = BALL_R;
        if (land < 0) { land = i; if (foul === null && -z >= BH) foul = !isFairXZ(x, z); else if (foul === null && z > .5) foul = true; }
        bounces.push(i);
        const vb = -vy * .46; const gz = clamp(-vy / (hypot(vx, vz) + .1)), f = .955 - .33 * Math.min(1, gz * 1.3); vx *= f; vz *= f; spin *= .3; side *= .2;
        if (vb < 1.0) { rolling = true; vy = 0; } else vy = vb;
      }
      if (foul === null && land >= 0 && -z >= BH) foul = !isFairXZ(x, z);
    }
    if (y > apex) apex = y;
    if (rolling && vx === 0 && vz === 0) { pts.push(x, y, z); stopped = i + 1; break; }
  }
  if (foul === null) foul = !isFairXZ(x, z);
  const n = pts.length / 3;
  if (stopped < 0) stopped = n - 1;
  const li = land < 0 ? stopped : land;
  let foulAt = -1;
  if (foul) { // ファウルが確定する時刻
    if (land < 0) foulAt = over >= 0 ? over : stopped;
    else { foulAt = Math.max(land, 0); for (let i = foulAt; i < n; i++) { foulAt = i; if (-pts[i * 3 + 2] >= BH || pts[i * 3 + 2] > .5 || Math.abs(pts[i * 3]) > -pts[i * 3 + 2] + 3) break; } }
  }
  return { pts, n, dt: DT, land, li, foul, foulAt, hr, over, wallHit, stopped, bounces, apex, dist: hypot(pts[li * 3], pts[li * 3 + 2]) };
}
export function standY(st, x, z) { const th = Math.atan2(x, -z), R = wallR(st, th), r = hypot(x, z); return r < R ? 0 : st.wall + (r - R) * .5; }
export function pathAt(p, t, out) {
  const f = clamp(t / p.dt, 0, p.n - 1), i = Math.min(Math.floor(f), p.n - 2), k = f - i, a = p.pts, j = Math.max(i, 0) * 3;
  out.x = a[j] + (a[j + 3] - a[j]) * k; out.y = a[j + 1] + (a[j + 4] - a[j + 1]) * k; out.z = a[j + 2] + (a[j + 5] - a[j + 2]) * k;
  return out;
}
// 打ち出し: ev km/h, la 仰角deg, sa 方向deg(+が右翼)
export function launch(ev, la, sa) {
  const v = ev / 3.6, c = Math.cos(la * RAD);
  return [v * c * Math.sin(sa * RAD), v * Math.sin(la * RAD), -v * c * Math.cos(sa * RAD)];
}
// 本塁打が柵を越えなかった場合の飛距離(表示用)
export function carry(st, p0, v0, spin) { const p = ballPath(st, p0, v0, spin, { noWall: true }); return Math.round(p.dist); }
