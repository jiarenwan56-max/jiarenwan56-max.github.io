// 包袱的骨头：每一帧现场算。脚按步态表走，袋子、布结、两只耳朵、布尾巴都是弹簧，所以走、跑、急转、蓄力、起跳、落地，耳朵都会自己反应。
// 单位米、秒、度；自己的坐标：z 朝上，脸朝 -Y，它的左边是 +X，原点在两脚中间的地上。输出每根骨头 3x4 的蒙皮矩阵。
(() => {
const {sin, cos, tanh, exp, abs, min, max, hypot, PI} = Math, R = PI / 180, clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k, soft = (x, L) => L * tanh(x / L), ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// ---- 3x4 矩阵，按行存
const T = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z], rx = d => { const c = cos(d * R), s = sin(d * R); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; }, ry = d => { const c = cos(d * R), s = sin(d * R); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; }, rz = d => { const c = cos(d * R), s = sin(d * R); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; }, sc = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0];
const rot = (a, d) => { const c = cos(d * R), s = sin(d * R), t = 1 - c, [x, y, z] = a; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, 0, t * x * y + s * z, t * y * y + c, t * y * z - s * x, 0, t * x * z - s * y, t * y * z + s * x, t * z * z + c, 0]; };
const m2 = (a, b) => { const o = new Array(12); for (let i = 0; i < 12; i += 4) { const p = a[i], q = a[i + 1], r = a[i + 2]; o[i] = p * b[0] + q * b[4] + r * b[8]; o[i + 1] = p * b[1] + q * b[5] + r * b[9]; o[i + 2] = p * b[2] + q * b[6] + r * b[10]; o[i + 3] = p * b[3] + q * b[7] + r * b[11] + a[i + 3]; } return o; };
const mul = (...a) => a.reduce(m2), pt = (m, p) => [0, 4, 8].map(i => m[i] * p[0] + m[i + 1] * p[1] + m[i + 2] * p[2] + m[i + 3]), about = (p, m) => { const o = m.slice(), q = pt(m, p); for (let i = 0; i < 3; i++) o[i * 4 + 3] += p[i] - q[i]; return o; }, inv3 = m => [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0];
const unscale = m => { let a = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]; for (let n = 0; n < 5; n++) { const [b, c, d, e, f, g, h, i, j] = a, k = [f * j - g * i, g * h - e * j, e * i - f * h, d * i - c * j, b * j - d * h, c * h - b * i, c * g - d * f, d * e - b * g, b * f - c * e], t = b * k[0] + c * k[1] + d * k[2]; a = a.map((v, q) => .5 * (v + k[q] / t)); } return [a[0], a[1], a[2], m[3], a[3], a[4], a[5], m[7], a[6], a[7], a[8], m[11]]; };
class Spring { constructor(f, z) { this.w = 2 * PI * f; this.z = z; this.x = 0; this.v = 0; } to(g, h) { this.v += (this.w * this.w * (g - this.x) - 2 * this.z * this.w * this.v) * h; return this.x += this.v * h; } }
class Acc { constructor() { this.n = 0; } of(p, h) { if (!this.n) { this.a = [...p]; this.b = [...p]; this.v = [0, 0, 0]; this.o = [0, 0, 0]; this.n = 1; return this.o; } const k = 1 - exp(-h / .0075); for (let i = 0; i < 3; i++) { this.a[i] += (p[i] - this.a[i]) * k; const b = this.b[i]; this.b[i] += (this.a[i] - b) * k; const v = (this.b[i] - b) / h; this.o[i] = this.n < 4 ? 0 : (v - this.v[i]) / h; this.v[i] = v; } if (this.n < 4) this.n++; return this.o; } }

window.Rig = function (D, pal) {
  const N = D.N, G = D.gaits, IX = {}, HD = {}, TL = {}; D.bones.forEach((b, i) => { IX[b.n] = i; HD[b.n] = b.h; TL[b.n] = b.t; });
  const tb = (a, ph) => { const f = (ph % 1 + 1) % 1 * N, i = Math.floor(f) % N, k = f - Math.floor(f); return a[i] + (a[(i + 1) % N] - a[i]) * k; };
  const sp = {}, S_ = (n, f, z) => sp[n] || (sp[n] = new Spring(f, z)), A1 = new Acc, A2 = new Acc, A3 = new Acc, st = {t: 0, u: 0, lk: 0, lt: -9, ld: 0, li: 3 + Math.random() * 3, full: 0, aw: 0};
  const LONG = {n: ['长耳1', '长耳2', '长耳3', '长耳4'], f: [6.2, 5.0, 4.1, 3.5], z: .27, gz: [.23, .66, 1.17, 1.70], gx: [.20, .42, .68, .95], gp: [.31, .70, 1.12, 1.5], lim: [11, 20, 28, 36], px: [.08, .20, .32, .44], sg: 1, lead: [3, 6, 8, 9], pk: 1, fk: .72, ca: [2, 5, 8, 10], cb: [-16, -38, -58, -74], ra: [3, 7, 11, 15], rb: [-7, -16, -26, -36], fa: [-7, -15, -23, -29], fb: [3, 5, 7, 9], bw: [12, 30, 48, 60], sw: [6, 16, 24, 28], pw: [3, 6, 8, 8]};
  const SHORT = {n: ['短耳根', '短耳折', '短耳尖'], f: [7.0, 5.6, 4.7], z: .30, gz: [.21, 1.10, 2.02], gx: [.2, .4, .6], gp: [.2, .4, .6], lim: [9, 22, 32], px: [.05, .15, .25], sg: -1, lead: [2, 4, 5], pk: .68, fk: .8, ca: [-12, -34, -46], cb: [-14, -20, -24], ra: [-6, -20, -32], rb: [-5, -10, -14], fa: [12, 44, 62], fb: [2, 4, 6], bw: [14, 34, 46], sw: [5, 12, 16], pw: [6, 14, 18]};
  const FOOT0 = {L: [[.049, -.004], 9, '左鞋', '左藏腿', 1, -13], R: [[-.050, .002], -42, '右鞋', '右藏腿', -1, 24]}, out = {};
  const o33 = [cos(33 * R), sin(33 * R), 0], axT = [o33[1], -o33[0], 0];        // 布尾巴弯的方向 = -(z × o)
  // 一个瞬间的姿势通道：站、走、小跑、大步跑按速度混，再叠蓄力和跳
  function chan(q, h) {
    const {ph, w, v, c, vz, air} = q, a = ss((v - .56) / .5), b = ss((v - 1.22) / .75), g = k => { let x = 0; if (a < 1) x += (1 - a) * tb(G[0][k], ph); if (a > 0 && b < 1) x += a * (1 - b) * tb(G[1][k], ph); if (b > 0) x += b * tb(G[2][k], ph); return x; }, gf = (k, i) => { let x = 0; if (a < 1) x += (1 - a) * tb(G[0][k][i], ph); if (a > 0 && b < 1) x += a * (1 - b) * tb(G[1][k][i], ph); if (b > 0) x += b * tb(G[2][k][i], ph); return x; };
    st.t += h; st.aw += ((air ? 1 : 0) - st.aw) * (1 - exp(-h / (air ? .045 : .03))); const aw = st.aw, u = S_('u', 1, 1), up = air ? clamp(vz / 5, -1, 1) : 0;
    u.w = 2 * PI * (c > 0 ? 5.5 : 4.1); u.z = c > 0 ? .95 : .36; let U = u.to((c > 0 ? -.29 * c : aw * (up > 0 ? .15 * up : -.05 * up)) - .10 * (q.bow || 0) - .13 * (q.sit || 0) + .05 * (q.perk || 0), h); U = U < 0 ? -soft(-U, .34) : soft(U, .24);
    const bo = q.bow || 0, si = S_('sit', 1.5, .8).to(q.sit || 0, h); if (q.fl) { S_('u', 1, 1).v += .9 * q.fl; q.fl = 0; for (const n of LONG.n) { S_(n + 'b', 5, .27).v -= 900; S_(n + 'a', 5, .27).v += 220; } for (const n of SHORT.n) { S_(n + 'b', 5, .3).v -= 700; } }
    const W = w * (1 - aw) * (1 - .85 * clamp(-U / .2, 0, 1)), br = sin(2 * PI * st.t / 3.4) * (1 - W) * (1 - c), P = {W, c, aw, U, up, bo, si, pk: q.perk || 0};
    // 站久了自己朝旁边看一眼
    if (w < .05 && c === 0 && !air) { st.li -= h; if (st.li < 0) { st.li = 5 + Math.random() * 6; st.lt = st.t; st.ld = (Math.random() < .5 ? -1 : 1) * (20 + 8 * Math.random()); } } else st.li = max(st.li, 2.5);
    const lt = st.t - st.lt, q0 = ss(lt / .45) - ss((lt - .9) / .6), keep = st.keep = mix(st.keep ?? 1, w > .2 || c > 0 || air ? 0 : 1, 1 - exp(-h * 9)); P.lk = st.ld * keep * (ss((lt - .10) / .36) - ss((lt - .9) / .6)); P.le = st.ld * keep * (ss(lt / .22) - ss((lt - .98) / .5));
    const tr = st.full = c > .985 ? min(1, st.full + h * 4) : 0, j1 = tr * sin(st.t * 82), j2 = tr * sin(st.t * 69 + 1);      // 蓄满了：憋不住，发抖
    const sq = (1 + W * (g('sq') - 1) + .004 * br) * (1 + U); let hh = .16 + W * (g('h') - .16) + .0012 * br + .28 * U + .012 * aw * max(up, 0);
    hh -= .03 * si; P.br = br; hh = max(hh, (.105 - .03 * si) * sq + .005); P.sq = sq; P.pos = [W * g('x') + .008 * Math.sign(st.ld) * q0 * keep + .0016 * j1, 0, hh]; P.roll = W * g('roll') + .7 * j2 + q.lean * .5; P.pitch = W * g('pitch') + aw * (up > 0 ? 9 * up * q.mv : 7 * up * q.mv) + 5 * c * (.4 + .6 * q.mv) + 27 * bo - 9 * si + 1.6 * si * br; P.yaw = W * g('yaw') + st.ld * .55 * q0 * keep; P.load = .5 + W * (g('load') - .5);
    // 脚：地上按步态表，空中蹬直 → 收起来 → 伸下去够地
    P.F = {}; for (const [f, i] of [['L', 0], ['R', 1]]) { const vv = vz + (i ? .5 : -.1), r = clamp(vv / 3.2, 0, 1), d = clamp(-vv / 3.2, 0, 1), tk = exp(-(vv / 1.7) * (vv / 1.7)); P.F[f] = [mix(W * gf('fy', i), -.030 * r * q.mv + .018 * d * q.mv + .012 * tk, aw), mix(W * gf('fz', i), -.012 * r + .034 * tk + .004 * d, aw), mix(W * gf('fp', i), 34 * r + 8 * tk - 13 * d, aw)]; P.F[f][0] += .055 * si; P.F[f][2] -= 24 * si; }
    return P;
  }
  // 袋子和布结的弹簧；返回布结顶上的点，耳朵从那里长出来
  function bag(P, h, e) {
    const c = HD['袋心'], A = A1.of(P.pos, h), ax = A[0] + e[0], ay = A[1] + e[1], az = A[2] + e[2], sx = Math.pow(P.sq, -.55), M = {};
    const G0 = mul(T(...P.pos), rz(P.yaw), ry(P.roll), rx(P.pitch)); M['袋心'] = mul(G0, sc(sx, sx, P.sq), T(-c[0], -c[1], -c[2]));
    const lx = S_('lgx', 3.4, .32).to(-soft(ax * .55, 6), h), ly = S_('lgy', 3.4, .35).to(soft(ay * .45, 6), h), sag = S_('sag', 4.2, .30).to(-soft(az * .0005, .010), h); P.lx = lx; P.ly = ly; P.sag = sag;
    M['袋肩'] = mul(M['袋心'], about(HD['袋肩'], mul(ry(lx * .9 + P.lk * .27), rx(ly * .6 + abs(P.lk) * .12 - 6 * P.c), rz(P.lk * .45))));
    const kb = HD['布结'], K = M['袋肩'], base = pt(K, kb), B = A2.of(base, h), bz = B[2] + e[2], nod = S_('nod', 4.6, .33).to(soft(bz * .22, 6) + soft((B[1] + e[1]) * .30, 5), h), sw = S_('swy', 4.6, .33).to(-soft((B[0] + e[0]) * .45, 6), h), Kr = unscale(K); Kr[3] = base[0]; Kr[7] = base[1]; Kr[11] = base[2];
    M['布结'] = mul(Kr, ry(sw), rx(nod), rz(P.lk * .30), T(-kb[0], -kb[1], -kb[2] + sag * .35)); P.M = M; const a = A3.of(pt(M['布结'], [-.01, 0, .40]), h); return [a[0] + e[0], a[1] + e[1], a[2] + e[2]];
  }
  function ears(C, P, a, h) {      // 落地往下弯、起跳往后压、往下掉的时候被风掀起来
    const r = P.aw * max(P.up, 0), f = P.aw * max(-P.up, 0); return C.n.map((n, i) => {
      let x = soft(S_(n + 'a', C.f[i], C.z).to(C.sg * C.gz[i] * a[2] - C.gx[i] * a[0], h), C.lim[i]), y = soft(S_(n + 'b', C.f[i] * .92, C.z).to(C.gp[i] * a[1] + C.px[i] * a[2], h), C.lim[i]); x = (x > 0 ? x * C.pk : x) + C.lead[i] * P.le / 24; if (y > 0) y *= C.fk;
      return [x + S_(n + 'c', C.f[i] * .95, .34).to(P.c * C.ca[i] + r * C.ra[i] + f * C.fa[i], h), y + S_(n + 'd', C.f[i] * .95, .34).to(P.c * C.cb[i] + r * C.rb[i] + f * C.fb[i], h) + S_(n + 'e', C.f[i] * .46, .5).to(P.bo * C.bw[i] + P.si * C.sw[i] - P.pk * C.pw[i], h)]; });
  }
  this.cyc = v => { const a = ss((v - .56) / .5), b = ss((v - 1.22) / .75); return (1 - b) * ((1 - a) * G[0].L + a * G[1].L) + b * G[2].L; };   // 这个速度走一圈（两步）是多远
  this.foot = s => [FOOT0[s][0][0], FOOT0[s][0][1] - (this.P ? this.P.F[s][0] : 0)];   // 这只脚现在在哪（自己的坐标）
  const pv = {v: 0, vz: 0}, fg = {L: 0, R: 0};
  // q: {ph 相位, dph 这一帧相位走多少, w 动没动, v 速度, turn 转身角速度(弧度/秒,左为正), c 蓄力 0..1, vz 上下速度, air 在不在空中, hit 落地那一下的速度, mv 有没有往前, gl/gr 左右脚下的地比身子站的地高多少}
  this.step = function (dt, q) {
    const n = max(1, Math.ceil(dt * 300)), h = dt / n, af = clamp((q.v - pv.v) / dt, -14, 14), az = q.air || q.hit ? clamp((q.vz - pv.vz) / dt, -400, 400) : clamp(q.gz || 0, -14, 14), e = [clamp(q.v * q.turn, -9, 9), -af * .8, az]; pv.v = q.v; pv.vz = q.vz; q.lean = clamp(-q.v * q.turn * .9, -7, 7) * -1; if (q.hit) S_('u', 1, 1).v -= min(q.hit, 7) * 1.75;
    let P, E1, E2, tl, ld, dl = {}; for (let k = 0; k < n; k++) {
      P = chan({...q, ph: q.ph - q.dph * (1 - (k + 1) / n)}, h); const a = bag(P, h, e); E1 = ears(LONG, P, a, h); E2 = ears(SHORT, P, a, h); const f = P.aw * max(-P.up, 0);
      tl = [0, 1].map(i => max(soft(S_('t' + i, [6, 4.6][i], .28).to(-[.25, 1.5][i] * a[2] + [.1, .5][i] * abs(a[0]), h), [8, 40][i]), [-1.5, -4][i]) + S_('tw' + i, 4, .4).to(f * [10, 46][i], h)); ld = S_('ld', 5, .3).to((P.load - .5) * 2, h); for (const s of 'LR') { dl[s] = S_('d' + s, 9, .55).to(soft(-P.F[s][0], .11), h); dl['y' + s] = S_('dy' + s, 1.6, 1).to(P.W > .02 ? FOOT0[s][5] : 0, h); }
    }
    const M = P.M, {sag} = P, c0 = HD['袋心'], fall = P.aw * max(-P.up, 0), rise = P.aw * max(P.up, 0); M['总根'] = T(0, 0, 0); const Bt = M['袋底'] = mul(M['袋心'], T(0, 0, sag), about(c0, mul(ry(-P.lx), rx(-P.ly * .7))));
    for (const [s, nm, l] of [[1, '左兜', ld], [-1, '右兜', -ld]]) M[nm] = m2(Bt, T(s * (.004 * max(l, 0) - sag * .5 + .010 * fall + .006 * P.c), 0, -.007 * l + sag * .9 + .006 * fall));
    const fl = 1 + .15 * fall - .05 * rise + .08 * P.c; for (const [s, nm] of [['L', '左摆'], ['R', '右摆']]) M[nm] = mul(Bt, T(0, D.hem * dl[s], .06 * abs(dl[s]) + .010 * fall), about([0, 0, .11], sc(fl, fl, 1)));
    const ch = (C, E) => { let m = M['布结'], p = T(0, 0, 0); C.n.forEach((nm, i) => { const L = m2(ry(E[i][0]), rx(E[i][1])); m = m2(m, about(HD[nm], m2(inv3(p), L))); p = L; M[nm] = m; }); }; ch(LONG, E1); ch(SHORT, E2);
    { let m = M['布结'], p = T(0, 0, 0); ['尾根', '尾梢'].forEach((nm, i) => { const L = rot(axT, tl[i]); m = m2(m, about(HD[nm], m2(inv3(p), L))); p = L; M[nm] = m; }); }
    for (const s of 'LR') { fg[s] += ((q.air ? 0 : clamp((s === 'L' ? q.gl : q.gr) || 0, -.17, .17)) - fg[s]) * (1 - exp(-24 * dt)); const [o, yw, sh, lg, sg] = FOOT0[s], [fy, fz0, fp] = P.F[s], fz = fz0 + fg[s], sy = sin(yw * R), cy = cos(yw * R), k = fp > 0 ? .046 : -.016, pv_ = [o[0] + sy * k, o[1] - cy * k, 0]; M[sh] = mul(T(0, -fy, fz), about([o[0], o[1], 0], rz(dl['y' + s])), about(pv_, rot([cy, sy, 0], fp)));
      const an = HD[lg], q0 = pt(M[sh], an), q1 = pt(Bt, [sg * .046, .002, .150]), d = q1.map((v, i) => v - q0[i]), ln = hypot(...d), [x, y, z] = d.map(v => v / ln), ax = [-y, x, 0], l = hypot(-y, x), Ra = l < 1e-5 ? T(0, 0, 0) : rot([ax[0] / l, ax[1] / l, 0], Math.atan2(l, z) / R); M[lg] = mul(T(...q0), Ra, rz(dl['y' + s]), sc(1, 1, clamp(ln / (TL[lg][2] - an[2]), .3, 2.6)), T(-an[0], -an[1], -an[2])); }
    for (const nm in IX) pal.set(M[nm], IX[nm] * 12); this.P = P; return P;
  };
  this.st = st; this.sp = sp;
};
})();
