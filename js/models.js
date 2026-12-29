// Modelo 3D de la moto y del piloto, generado por código y dibujado con instancias (22 motos en pocas llamadas).
{
  const { clamp, lerp, PART: P, DIM: D } = G; const TH = THREE;
  const hex = h => { const c = new TH.Color(h); return [c.r, c.g, c.b]; };    // a espacio lineal

  // ---- constructor de mallas ----
  class Geo {
    constructor(det) { this.det = det; this.p = []; this.n = []; this.c = []; this.k = []; this.i = []; }
    add(P3, I, m) {
      const b = this.p.length / 3, n = new Float32Array(P3.length); let cx = 0, cy = 0, cz = 0; for (let i = 0; i < P3.length; i += 3) { cx += P3[i]; cy += P3[i + 1]; cz += P3[i + 2]; } const q = P3.length / 3; cx /= q; cy /= q; cz /= q;
      for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, e = I[t + 1] * 3, f = I[t + 2] * 3, ux = P3[e] - P3[a], uy = P3[e + 1] - P3[a + 1], uz = P3[e + 2] - P3[a + 2], vx = P3[f] - P3[a], vy = P3[f + 1] - P3[a + 1], vz = P3[f + 2] - P3[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const v of [a, e, f]) { n[v] += nx; n[v + 1] += ny; n[v + 2] += nz; } }
      for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
      const col = m.c ? hex(m.c) : [1, 1, 1]; for (let i = 0; i < P3.length; i++) { this.p.push(P3[i]); this.n.push(n[i]); } for (let i = 0; i < q; i++) { this.c.push(...col); this.k.push(m.m || 0, m.mt || 0, m.r ?? .5); } for (const v of I) this.i.push(v + b); return this;
    }
    // Recubrimiento de secciones superelípticas a lo largo de un eje. s: [t, cx, cy, rx, ry, exponente]
    loft(S, m, ax = 'z', seg = 20) {
      const N = Math.max(6, Math.round(seg * this.det)), Q = [], I = []; const put = (a, b, t) => ax === 'z' ? Q.push(a, b, t) : ax === 'y' ? Q.push(a, t, b) : Q.push(t, a, b);
      for (const [t, cx, cy, rx, ry, e = 2] of S) for (let k = 0; k < N; k++) { const a = k / N * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); put(cx + rx * Math.sign(c) * Math.pow(Math.abs(c), 2 / e), cy + ry * Math.sign(s) * Math.pow(Math.abs(s), 2 / e), t); }
      const R = S.length; for (let r = 0; r < R - 1; r++) for (let k = 0; k < N; k++) { const a = r * N + k, b = r * N + (k + 1) % N; I.push(a, b, a + N, b, b + N, a + N); }
      const c0 = Q.length / 3; put(S[0][1], S[0][2], S[0][0]); put(S[R - 1][1], S[R - 1][2], S[R - 1][0]); for (let k = 0; k < N; k++) { I.push(c0, (k + 1) % N, k); I.push(c0 + 1, (R - 1) * N + k, (R - 1) * N + (k + 1) % N); }
      // orientación hacia fuera
      let v = 0; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; v += Q[a] * (Q[b + 1] * Q[c + 2] - Q[b + 2] * Q[c + 1]) - Q[a + 1] * (Q[b] * Q[c + 2] - Q[b + 2] * Q[c]) + Q[a + 2] * (Q[b] * Q[c + 1] - Q[b + 1] * Q[c]); } if (v < 0) for (let t = 0; t < I.length; t += 3) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; }
      return this.add(Q, I, m);
    }
    caps(y0, y1, r0, r1, m, ex = 1, cx = 0, cz = 0) { const S = [], K = this.det > .7 ? 4 : 2; for (let i = 0; i <= K; i++) { const a = i / K * Math.PI / 2; S.push([y0 - r0 * .8 * Math.cos(a), cx, cz, Math.max(.002, r0 * Math.sin(a)), Math.max(.002, r0 * ex * Math.sin(a))]); } for (let i = 1; i < 4; i++) { const t = i / 4, r = lerp(r0, r1, t) * (1 + .08 * Math.sin(t * Math.PI)); S.push([lerp(y0, y1, t), cx, cz, r, r * ex]); } for (let i = 0; i <= K; i++) { const a = i / K * Math.PI / 2; S.push([y1 + r1 * .8 * Math.sin(a), cx, cz, Math.max(.002, r1 * Math.cos(a)), Math.max(.002, r1 * ex * Math.cos(a))]); } return this.loft(S, m, 'y', 14); }
    tube(pts, r, m, seg = 8) {                                    // tubo por puntos
      const N = Math.max(4, Math.round(seg * this.det)), Q = [], I = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); d = d.map(v => v / l); let u = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let x = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; l = Math.hypot(...x); x = x.map(v => v / l); const y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]], R = Array.isArray(r) ? r[i] : r; for (let k = 0; k < N; k++) { const t = k / N * 2 * Math.PI, c = Math.cos(t) * R, s = Math.sin(t) * R; Q.push(p[0] + x[0] * c + y[0] * s, p[1] + x[1] * c + y[1] * s, p[2] + x[2] * c + y[2] * s); } });
      const R = pts.length; for (let j = 0; j < R - 1; j++) for (let k = 0; k < N; k++) { const a = j * N + k, b = j * N + (k + 1) % N; I.push(a, b, a + N, b, b + N, a + N); } const c0 = Q.length / 3; Q.push(...pts[0], ...pts[R - 1]); for (let k = 0; k < N; k++) I.push(c0, (k + 1) % N, k, c0 + 1, (R - 1) * N + k, (R - 1) * N + (k + 1) % N); return this.add(Q, I, m);
    }
    box(x, y, z, w, h, d, m, sx = 0, sy = 0, tp = 1) {            // caja con desvíos opcionales (caras planas)
      const Q = [], I = [], v = (a, b, c) => [x + a * w * (c > 0 ? tp : 1) + sx * c, y + b * h * (c > 0 ? tp : 1) + sy * c, z + c * d], F = [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]];
      for (const f of F) { const b = Q.length / 3; for (const q of f) Q.push(...v(...q)); I.push(b, b + 1, b + 2, b, b + 2, b + 3); } return this.add(Q, I, m);
    }
    lathe(pr, m, seg = 40, a0 = 0, a1 = 2 * Math.PI) {            // revolución alrededor del eje x. pr: [x, r]
      const N = Math.max(10, Math.round(seg * this.det)), full = a1 - a0 > 6.28, Q = [], I = [], R = pr.length; for (let k = 0; k < (full ? N : N + 1); k++) { const a = a0 + (a1 - a0) * k / N; for (const [x, r] of pr) Q.push(x, Math.sin(a) * r, Math.cos(a) * r); }
      for (let k = 0; k < N; k++) for (let j = 0; j < R - 1; j++) { const a = k * R + j, b = ((k + 1) % (full ? N : N + 2)) * R + j; I.push(a, a + 1, b, b, a + 1, b + 1); } return this.add(Q, I, m);
    }
    build() { const g = new TH.BufferGeometry(); g.setAttribute('position', new TH.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new TH.Float32BufferAttribute(this.n, 3)); g.setAttribute('aCol', new TH.Float32BufferAttribute(this.c, 3)); g.setAttribute('aMat', new TH.Float32BufferAttribute(this.k, 3)); g.setIndex(this.i); return g; }
  }
  G.Geo = Geo;
  // Materiales: m = máscara (0 fijo, 1-3 colores de equipo, 4 decoración lateral, 5 espalda, 6 compuesto, 7-8 casco, 9 pantalla)
  const LIV = { m: 4, mt: .12, r: .24 }, C1 = { m: 1, mt: .05, r: .35 }, C2 = { m: 2, mt: .05, r: .35 }, C3 = { m: 3, mt: .05, r: .35 }, CARB = { c: '#15161a', mt: .25, r: .38 }, BLK = { c: '#0d0e10', mt: 0, r: .72 }, RUB = { c: '#141416', mt: 0, r: .88 }, ALU = { c: '#9aa0a8', mt: .9, r: .34 }, GOLD = { c: '#b98a2e', mt: .95, r: .28 }, TITA = { c: '#8d8172', mt: .95, r: .3 }, DISC = { c: '#5a5d62', mt: .8, r: .4 }, GLASS = { c: '#0a0f16', mt: .55, r: .06 };
  const WG3 = { m: 13, mt: .05, r: .35 }, WGC = { c: '#15161a', m: 14, mt: .25, r: .38 };   // alerones: pueden arrancarse
  const RIM = { m: 15, mt: .7, r: .36 }, GLV = { m: 16, mt: 0, r: .7 }, BOT = { m: 17, mt: .02, r: .45 };   // llantas, guantes y botas: colores propios
  const SUIT1 = { m: 21, mt: 0, r: .55 }, SUIT2 = { m: 22, mt: 0, r: .55 }, SUIT3 = { m: 23, mt: 0, r: .55 }, STRETCH = { c: '#17181c', mt: 0, r: .85 };

  function chassis(q) {
    const g = new Geo(q), hi = q > .7;
    // carenado principal
    g.loft([[.815, 0, .775, .022, .028], [.79, 0, .775, .075, .062, 2.2], [.73, 0, .775, .125, .105, 2.4], [.64, 0, .775, .168, .14, 2.5], [.53, 0, .755, .2, .18, 2.6], [.42, 0, .715, .218, .215, 2.8], [.29, 0, .655, .232, .262, 3], [.14, 0, .615, .234, .285, 3], [0, 0, .59, .222, .27, 3], [-.1, 0, .575, .196, .235, 2.8], [-.17, 0, .565, .15, .18, 2.5]], LIV, 'z', 26);
    // quilla
    g.loft([[.375, 0, .345, .03, .07, 2.4], [.33, 0, .335, .1, .115, 2.6], [.2, 0, .32, .15, .135, 2.8], [0, 0, .31, .162, .13, 2.8], [-.2, 0, .305, .14, .105, 2.6], [-.34, 0, .3, .07, .06, 2.4]], LIV, 'z', 18);
    // toma de aire y cúpula
    g.loft([[.826, 0, .742, .03, .016], [.80, 0, .735, .058, .03, 2.6], [.74, 0, .73, .07, .04, 2.6]], BLK, 'z', 12);
    g.loft([[.71, 0, .868, .03, .018], [.65, 0, .885, .092, .045, 2.2], [.56, 0, .92, .128, .07, 2.2], [.47, 0, .95, .142, .083, 2.2], [.39, 0, .966, .14, .082, 2.2], [.345, 0, .962, .118, .06, 2.2]], GLASS, 'z', 20); for (const e of [1, -1]) g.tube([[e * .1, 1.0, .44], [e * .128, .962, .39], [e * .13, .92, .37]], .006, CARB, 5);
    // depósito, asiento y colín
    g.loft([[.36, 0, .85, .1, .08, 2.4], [.26, 0, .87, .15, .105, 2.6], [.1, 0, .872, .168, .11, 2.8], [-.06, 0, .85, .15, .1, 2.6], [-.2, 0, .81, .1, .075, 2.4], [-.27, 0, .785, .07, .05]], LIV, 'z', 18);
    g.loft([[-.2, 0, .8, .085, .04], [-.32, 0, .81, .125, .038, 2.6], [-.5, 0, .835, .13, .036, 2.6], [-.58, 0, .86, .1, .035]], BLK, 'z', 14);
    g.loft([[-.3, 0, .755, .09, .045, 2.6], [-.46, 0, .79, .128, .06, 2.8], [-.58, 0, .87, .13, .085, 2.8], [-.7, 0, .925, .12, .082, 2.6], [-.84, 0, .955, .092, .058, 2.4], [-.98, 0, .985, .05, .028], [-1.03, 0, .995, .015, .01]], LIV, 'z', 18);
    // aletas aerodinámicas: delanteras dobles y traseras
    for (const e of [1, -1]) {
      g.box(e * .262, .69, .60, .1, .006, .075, WGC, 0, -.008); g.box(e * .27, .80, .57, .1, .006, .065, WGC, 0, -.008); g.box(e * .368, .745, .585, .005, .066, .082, WG3, 0, 0, .85);
      if (hi) { g.box(e * .24, .46, .27, .045, .005, .06, CARB); g.box(e * .058, 1.022, -.88, .003, .026, .045, C3, 0, .008, .7); g.box(e * .03, 1.03, -.80, .003, .02, .036, CARB, 0, .008, .7); }
      // chasis de aluminio, estriberas
      g.tube([[e * .075, .84, .41], [e * .135, .76, .24], [e * .148, .62, .02], [e * .12, .46, -.17]], hi ? [.03, .036, .038, .042] : .036, ALU, 8);
      g.box(e * .15, .44, -.34, .02, .035, .035, ALU); g.tube([[e * .16, .43, -.36], [e * .25, .425, -.37]], .013, ALU, 6); if (hi) g.box(e * .165, .49, -.42, .004, .06, .05, CARB);
    }
    // motor, radiador, colectores y escape
    g.loft([[.2, 0, .46, .13, .12, 4], [.02, 0, .45, .165, .15, 4], [-.16, 0, .44, .15, .14, 4], [-.24, 0, .46, .1, .1, 3]], { c: '#26282d', mt: .7, r: .5 }, 'z', 14); if (hi) { for (const e of [1, -1]) g.loft([[e * .15, .44, -.04, .09, .09], [e * .172, .44, -.04, .078, .078], [e * .177, .44, -.04, .03, .03]], ALU, 'x', 16); g.box(0, .52, .4, .15, .13, .012, BLK, 0, 0); }
    g.tube([[-.05, .25, .1], [-.1, .3, -.2], [-.17, .42, -.42], [-.165, .56, -.66], [-.155, .6, -.8]], [.03, .034, .036, .042, .046], TITA, 10); g.tube([[-.155, .6, -.8], [-.154, .604, -.815]], .036, BLK, 10);
    if (hi) { g.tube([[.04, .74, -.56], [.07, .82, -.78], [.06, .87, -.93]], [.03, .034, .036], TITA, 10); g.box(0, .925, -1.0, .022, .012, .012, { c: '#ff2a1a', m: 10, r: .4 }); }
    return g.build();
  }
  function fork(q) {
    const g = new Geo(q), hi = q > .7, ax = [0, D.rf - .86, D.front - .44];
    for (const e of [1, -1]) { const x = e * .098; g.tube([[x, .035, -.018], [x, ax[1] * .45, ax[2] * .45]], .029, GOLD, 10); g.tube([[x, ax[1] * .4, ax[2] * .4], [x, ax[1] - .02, ax[2] + .008]], [.022, .025], BLK, 10); g.box(x * 1.08, ax[1] + .06, ax[2] - .115, .016, .05, .026, { c: '#c9a227', mt: .8, r: .35 }); if (hi) g.tube([[x, ax[1], ax[2]], [e * .06, ax[1], ax[2]]], .018, ALU, 8);
      // semimanillares, puños, manetas y protector
      g.tube([[e * .1, .0, -.01], [e * .2, .012, -.028], [e * .345, .013, -.052]], .0115, ALU, 7); g.tube([[e * .235, .013, -.034], [e * .345, .014, -.053]], .0185, RUB, 8); if (hi) { g.tube([[e * .21, .018, -.01], [e * .27, .02, .032], [e * .37, .015, .022]], .0065, ALU, 5); g.tube([[e * .355, .013, -.052], [e * .375, .01, -.0], [e * .33, .005, .06]], .008, CARB, 5); } }
    g.box(0, .012, -.006, .115, .012, .036, CARB); g.box(0, -.16, .075, .11, .014, .032, CARB);
    // cuadro de instrumentos
    g.box(0, .065, .035, .062, .036, .007, BLK, 0, 0); g.box(0, .066, .026, .056, .031, .002, { c: '#7fd4ff', m: 9, r: .3 });
    // guardabarros
    const f = new Geo(q); const pr = [[-.072, .305], [-.064, .327], [-.03, .338], [.03, .338], [.064, .327], [.072, .305]]; f.lathe(pr, C1, 22, .45, 2.7); for (let i = 0; i < f.p.length; i += 3) { f.p[i + 1] += ax[1]; f.p[i + 2] += ax[2]; } const b = g.p.length / 3; g.p.push(...f.p); g.n.push(...f.n); g.c.push(...f.c); g.k.push(...f.k); for (const i of f.i) g.i.push(i + b); return g.build();
  }
  function wheel(q, front) {
    const g = new Geo(q), hi = q > .7, R = front ? D.rf : D.rr, w = front ? .06 : .098, ri = .208, n = hi ? 9 : 5, pr = [];
    pr.push([-w * .82, ri + .004]); for (let i = 0; i <= n; i++) { const a = Math.PI * (1 - i / n); pr.push([Math.cos(a) * w, R - w * (front ? .95 : .62) + Math.sin(a) * w * (front ? .95 : .62)]); } pr.push([w * .82, ri + .004]); g.lathe(pr, RUB, 44);
    for (const e of [1, -1]) { g.lathe(e > 0 ? [[e * w * .905, ri + .034], [e * w * .93, ri + .044], [e * w * .955, ri + .05]] : [[e * w * .955, ri + .05], [e * w * .93, ri + .044], [e * w * .905, ri + .034]], { m: 6, r: .8 }, 44); }
    g.lathe([[-w * .84, ri - .008], [-w * .84, ri + .008], [-w * .5, ri - .012], [w * .5, ri - .012], [w * .84, ri + .008], [w * .84, ri - .008], [w * .5, ri - .026], [-w * .5, ri - .026], [-w * .84, ri - .008]], RIM, 36);
    for (let k = 0; k < 5; k++) for (const s of [-.13, .13]) { const a = k / 5 * 2 * Math.PI + s * .55, b = k / 5 * 2 * Math.PI + s * 1.2; g.tube([[0, Math.sin(a) * .035, Math.cos(a) * .035], [0, Math.sin(b) * (ri - .018), Math.cos(b) * (ri - .018)]], [.013, .009], RIM, 5); }
    g.lathe([[-.05, .001], [-.05, .034], [.05, .034], [.05, .001]], ALU, 14);
    if (front) for (const e of [1, -1]) g.lathe([[e * .072, .095], [e * .078, .095], [e * .078, .165], [e * .072, .165], [e * .072, .095]], { c: '#4b4d52', m: 11, mt: .75, r: .42 }, 30); else { g.lathe([[.085, .05], [.09, .05], [.09, .105], [.085, .105], [.085, .05]], DISC, 22); g.lathe([[-.1, .06], [-.106, .06], [-.106, .098], [-.1, .098], [-.1, .06]], { c: '#8a7a52', mt: .8, r: .4 }, 22); }
    // sin hueco interior visible
    return g.build();
  }
  function swing(q) { const g = new Geo(q), z = D.rear + .19, y = D.rr - .4; for (const e of [1, -1]) { g.tube([[e * .09, 0, 0], [e * .12, .03, z * .45], [e * .118, y, z - .02]], [.042, .04, .028], CARB, 8); g.box(e * .126, y, z, .006, .03, .04, ALU); } g.box(0, .01, -.09, .09, .035, .045, CARB); g.tube([[-.105, .045, .03], [-.106, y + .098, z]], .008, { c: '#7d6b3a', mt: .8, r: .5 }, 5); g.tube([[-.105, -.03, .03], [-.106, y - .098, z]], .008, { c: '#7d6b3a', mt: .8, r: .5 }, 5); const f = [[-.1, .33], [.1, .33]]; return g.build(); }

  function riderParts(q) {
    const hi = q > .7, o = {};
    let g = new Geo(q); g.loft([[-.13, 0, 0, .05, .05], [-.1, 0, -.005, .125, .1, 2.4], [-.02, 0, -.01, .162, .125, 2.5], [.06, 0, -.005, .15, .115, 2.4], [.13, 0, 0, .125, .1, 2.3], [.16, 0, 0, .06, .05]], SUIT1, 'y', 16); g.loft([[-.09, 0, -.09, .09, .045], [0, 0, -.105, .12, .04], [.08, 0, -.09, .07, .035]], STRETCH, 'y', 10); o.pelvis = g.build();
    g = new Geo(q); g.loft([[-.29, 0, 0, .09, .07], [-.25, 0, 0, .132, .1, 2.3], [-.12, 0, 0, .145, .11, 2.4], [.02, 0, .002, .168, .125, 2.5], [.13, 0, .0, .182, .125, 2.6], [.2, 0, -.005, .175, .105, 2.5], [.25, 0, -.01, .11, .085, 2.2], [.29, 0, -.005, .06, .06]], { m: 5, mt: 0, r: .5 }, 'y', 20);
    g.loft([[-.02, 0, -.11, .02, .015], [.04, 0, -.13, .06, .04, 2.4], [.13, 0, -.145, .078, .06, 2.4], [.22, 0, -.14, .072, .062, 2.4], [.3, 0, -.115, .05, .045], [.33, 0, -.1, .02, .02]], { m: 5, mt: 0, r: .45 }, 'y', 12);
    for (const e of [1, -1]) g.loft([[.1, e * .175, 0, .02, .03], [.15, e * .19, 0, .045, .062], [.21, e * .185, 0, .046, .06], [.245, e * .165, 0, .02, .03]], SUIT2, 'y', 10); o.torso = g.build();
    // casco: calota, visera ahumada, mentonera y alerón
    g = new Geo(q); g.loft([[-.158, 0, .006, .05, .06], [-.14, 0, .008, .092, .108, 2.2], [-.09, 0, .012, .118, .142, 2.2], [-.02, 0, .008, .128, .15, 2.1], [.05, 0, 0, .124, .146], [.1, 0, -.008, .104, .122], [.14, 0, -.014, .066, .08], [.158, 0, -.018, .02, .025]], { m: 7, mt: .1, r: .2 }, 'y', 26);
    g.loft([[-.045, 0, .062, .105, .096, 2.3], [-.02, 0, .066, .115, .1, 2.3], [.03, 0, .058, .113, .1, 2.3], [.066, 0, .044, .098, .092, 2.3]], { c: '#1b1420', mt: .85, r: .08, m: 12 }, 'y', 22);
    g.loft([[-.13, 0, .1, .045, .05], [-.1, 0, .108, .072, .062, 2.3], [-.06, 0, .1, .092, .066, 2.3]], { m: 8, mt: .1, r: .25 }, 'y', 14); g.loft([[.02, 0, -.13, .05, .02], [.06, 0, -.145, .07, .05], [.1, 0, -.12, .06, .045], [.13, 0, -.08, .03, .03]], { m: 8, mt: .1, r: .25 }, 'y', 12); g.caps(-.2, -.13, .06, .062, STRETCH); o.head = g.build();
    const L1 = D.uarm / 2, L2 = D.farm / 2, L3 = D.thigh / 2, L4 = D.shin / 2;
    g = new Geo(q); g.caps(-L1, L1, .05, .062, SUIT1); g.loft([[-.03, 0, 0, .045, .045], [-.02, 0, 0, .065, .065], [.05, 0, 0, .071, .071], [.12, 0, 0, .071, .071], [.165, 0, 0, .04, .04]], SUIT2, 'y', 14); o.uarm = g.build();
    g = new Geo(q); g.caps(-L2 + .1, L2, .036, .051, SUIT1); g.caps(L2 - .05, L2 + .015, .05, .052, STRETCH); g.loft([[-L2 + .08, 0, 0, .034, .034], [-L2 + .09, 0, 0, .05, .05], [-L2 + .17, 0, 0, .054, .054], [-L2 + .18, 0, 0, .036, .036]], SUIT2, 'y', 14); g.loft([[-L2 - .03, 0, .01, .03, .025], [-L2 - .01, 0, .012, .046, .04, 2.6], [-L2 + .04, 0, .008, .047, .042, 2.6], [-L2 + .09, 0, 0, .04, .038]], GLV, 'y', 12); o.farm = g.build();
    g = new Geo(q); g.caps(-L3, L3, .064, .09, SUIT1, 1.05); g.loft([[-.14, 0, 0, .05, .052], [-.13, 0, 0, .076, .08], [0, 0, 0, .09, .094], [.1, 0, 0, .097, .101], [.125, 0, 0, .06, .062]], SUIT2, 'y', 14); o.thigh = g.build();
    g = new Geo(q); g.caps(-L4 + .02, L4, .043, .062, BOT, 1.08); g.loft([[.0, 0, 0, .045, .048], [.012, 0, .002, .063, .068], [.12, 0, .004, .069, .075], [.215, 0, .004, .066, .072], [.25, 0, .002, .03, .035]], SUIT1, 'y', 14); for (const e of [1, -1]) g.loft([[.09, e * .06, .02, .012, .026], [.13, e * .072, .022, .018, .04], [.18, e * .07, .022, .018, .038], [.21, e * .06, .02, .01, .022]], SUIT3, 'y', 8); g.loft([[-.18, 0, 0, .04, .044], [-.17, 0, 0, .053, .058], [-.05, 0, 0, .062, .069], [.02, 0, 0, .058, .064]], { c: '#1d1f24', r: .45 }, 'y', 14); o.shin = g.build();
    g = new Geo(q); g.loft([[-.105, 0, .0, .025, .035], [-.09, 0, .002, .036, .048, 2.6], [-.03, 0, .012, .041, .062, 2.6], [.04, 0, -.004, .045, .046, 2.6], [.11, 0, -.012, .043, .034, 2.6], [.15, 0, -.014, .024, .02]], BOT, 'z', 12); g.box(0, -.047, .02, .04, .008, .12, BLK); g.loft([[.075, 0, -.006, .048, .034, 2.6], [.12, 0, -.012, .045, .03, 2.6]], SUIT3, 'z', 10); o.foot = g.build();
    return o;
  }

  // ---- Decoraciones ----
  const SP = ['ORBITA', 'LUMO', 'CIERZO', 'KAIRO', 'TREVO', 'NIMBO', 'VELTIS', 'ARDEN', 'SOLANA', 'QUANTA'];
  function atlas(riders, big) {
    const W = big ? 512 : 256, H = W / 2, cols = 3, cell = W * 2 + H, rows = Math.ceil(riders.length / cols), cv = document.createElement('canvas'); cv.width = cell * cols; cv.height = H * rows; const x = cv.getContext('2d'); const F = (s, w = 800) => `italic ${w} ${Math.round(s * W / 512)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    const lum = h => { const c = parseInt(h.slice(1), 16); return ((c >> 16) * .3 + ((c >> 8) & 255) * .59 + (c & 255) * .11) / 255; }, on = h => lum(h) > .5 ? '#101114' : '#ffffff';
    // Dorsal: s es la forma de la placa, c los colores [placa, número, borde] y f la letra
    const NF = ['', 'italic 900 {}px Georgia,"Times New Roman",serif', 'bold {}px "Courier New",monospace', '900 {}px Impact,"Arial Black",sans-serif'];
    const plate = (nf, num, a, w, h, fs, U) => {
      const s = nf ? nf.s : 0, lt = on(a) === '#ffffff', C = nf && nf.c || [lt ? '#ffffff' : '#101114', lt ? '#101114' : '#ffffff'], f = nf && nf.f ? NF[nf.f].replace('{}', Math.round(fs * W / 512 * (nf.f === 3 ? .9 : 1))) : F(fs); x.fillStyle = C[0]; x.beginPath();
      if (s === 0) x.ellipse(0, 0, w, h, 0, 0, 7); else if (s === 1) x.rect(-w, -h, w * 2, h * 2); else if (s === 2) x.arc(0, 0, h * 1.2, 0, 7); else if (s === 3) { x.moveTo(-w * 1.15, h); x.lineTo(-w * .8, -h); x.lineTo(w * 1.15, -h); x.lineTo(w * .8, h); } else if (s === 5) for (let k = 0; k < 12; k++) x[k ? 'lineTo' : 'moveTo'](Math.cos(k * .5236) * w * (k % 2 ? .86 : 1.2), Math.sin(k * .5236) * h * (k % 2 ? 1 : 1.35));
      if (s !== 4) { x.fill(); if (C[2]) { x.lineWidth = 3.5 * U; x.strokeStyle = C[2]; x.closePath(); x.stroke(); } } x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle'; if (s === 4) { x.lineWidth = 9 * U; x.lineJoin = 'round'; x.strokeStyle = C[0]; x.strokeText(num, -2 * U, 2 * U); } x.fillStyle = C[1]; x.fillText(num, -2 * U, 2 * U);
    };
    const draw = (r, i) => {
      const T = G.TEAMS[r.team], [a, b, c] = r.paint ? r.paint.c : T.c, ox = (i % cols) * cell, oy = Math.floor(i / cols) * H, U = W / 512;
      for (const L of [1, 0]) {
        x.save(); x.beginPath(); x.rect(ox + (L ? 0 : W), oy, W, H); x.clip(); x.translate(ox + (L ? 0 : W), oy); x.fillStyle = a; x.fillRect(0, 0, W, H); const X = z => (L ? (1 - z) / 2 : (1 + z) / 2) * W, Y = y => H * (1 - (y - .1) / 1.1); const poly = (p, col) => { x.fillStyle = col; x.beginPath(); p.forEach(([z, y], k) => k ? x.lineTo(X(z), Y(y)) : x.moveTo(X(z), Y(y))); x.fill(); };
        const st = r.paint ? r.paint.st : T.st ?? r.team % 4;
        if (st === 0) { poly([[1, .1], [1, .5], [.3, .42], [-.4, .56], [-1, .7], [-1, .1]], b); poly([[.62, .5], [.3, .46], [-.35, .6], [-1, .78], [-1, .72], [-.35, .55], [.3, .41]], c); }
        else if (st === 1) { poly([[.7, .1], [.36, 1.2], [.08, 1.2], [.42, .1]], b); poly([[.4, .1], [.06, 1.2], [.01, 1.2], [.35, .1]], c); poly([[-.55, .1], [-.55, 1.2], [-1, 1.2], [-1, .1]], b); }
        else if (st === 2) { poly([[1, .7], [.45, .8], [-.05, .98], [-1, .96], [-1, .1], [-.2, .1], [.1, .45]], b); poly([[1, .67], [.45, .77], [-.05, .95], [-.05, .9], [.45, .72], [1, .63]], c); }
        else if (st === 4) { for (let i2 = 0; i2 < 14; i2++) for (let j = 0; j < 14; j++) if ((i2 + j) % 2) { const z = -.02 - i2 * .07, y = .1 + j * .08; poly([[z, y], [z - .07, y], [z - .07, y + .08], [z, y + .08]], b); } poly([[.06, .1], [-.02, .1], [-.02, 1.2], [.06, 1.2]], c); }
        else if (st === 5) { const fl = (o, amp, col) => { const p = [[1, .1]]; for (let k = 0; k <= 22; k++) { const z = 1 - k * .09; p.push([z, .36 + o - k * .012 + (k % 2 ? amp : 0) * (1 + .5 * Math.sin(k * 2.3))]); } p.push([-1, .1]); poly(p, col); }; fl(.16, .3, c); fl(.06, .24, b); }
        else if (st === 6) { const q = G.rng(7); for (let k = 0; k < 46; k++) { const z = q() * 2 - 1, y = .15 + q() * 1, R = .02 + q() * q() * .13, n = 9, p = []; for (let j = 0; j < n; j++) { const an = j / n * 6.283, rr = R * (.55 + q() * .8); p.push([z + Math.cos(an) * rr, y + Math.sin(an) * rr * .55]); } poly(p, k % 3 ? b : c); } }
        else if (st === 7) { for (let k = 0; k < 11; k++) { const z = .95 - k * .19; poly([[z, .1], [z - .35, 1.2], [z - .44, 1.2], [z - .09, .1]], k % 2 ? b : c); } }
        else if (st === 8) { poly([[1, .1], [1, .62], [-1, .74], [-1, .1]], b); poly([[1, .62], [-1, .74], [-1, .77], [1, .65]], c); poly([[1, .67], [-1, .79], [-1, .8], [1, .68]], c); }
        else if (st === 9) { const q = G.rng(11); for (let k = 0; k < 30; k++) { const z = q() * 2 - 1, y = .1 + q() * 1.1, p = []; for (let j = 0; j < 8; j++) { const an = j / 8 * 6.283, rr = (.1 + q() * .12); p.push([z + Math.cos(an) * rr * 1.4, y + Math.sin(an) * rr * .5]); } poly(p, k % 2 ? b : c); } }
        else if (st === 10) { poly([[1, .52], [.5, .72], [.56, .56], [.1, .84], [.17, .64], [-.3, .98], [-.2, .74], [-1, 1.08], [-1, .92], [-.05, .52], [-.12, .7], [.3, .42], [.24, .58], [.66, .4], [.6, .52], [1, .4]], b); poly([[1, .3], [.4, .34], [-.2, .2], [-1, .42], [-1, .34], [-.2, .12], [.4, .26], [1, .22]], c); }
        else if (st === 11) { for (let k = 0; k < 9; k++) poly([[1, .1 + k * .125], [-1, .02 + k * .125], [-1, .06 + k * .125], [1, .14 + k * .125]], k % 2 ? b : c); poly([[-.45, .1], [-.7, 1.2], [-1, 1.2], [-1, .1]], b); }
        else { for (let k = 0; k < 6; k++) poly([[.55 - k * .11, .1], [.35 - k * .11, .52 - k * .03], [.31 - k * .11, .52 - k * .03], [.51 - k * .11, .1]], k % 2 ? c : b); poly([[-.4, .7], [-.55, 1.2], [-1, 1.2], [-1, .7]], b); }
        // salidas de aire y juntas
        x.fillStyle = 'rgba(8,9,11,.92)'; for (let k = 0; k < 3; k++) { x.beginPath(); const z = .3 - k * .07; x.moveTo(X(z), Y(.5)); x.lineTo(X(z - .11), Y(.385)); x.lineTo(X(z - .135), Y(.385)); x.lineTo(X(z - .03), Y(.5)); x.fill(); } x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1.5 * U; x.beginPath(); x.moveTo(X(.62), Y(.62)); x.quadraticCurveTo(X(.3), Y(.4), X(-.12), Y(.42)); x.stroke();
        // patrocinador y dorsal
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.save(); x.translate(X(.12), Y(.665)); x.rotate((L ? 1 : -1) * -.06); x.font = F(62); x.lineWidth = 7 * U; x.strokeStyle = a; x.lineJoin = 'round'; const wd = x.measureText(T.sp).width, k = Math.min(1, 172 * U / wd); x.scale(k, 1); x.strokeText(T.sp, 0, 0); x.fillStyle = lum(a) > .5 && lum(b) > .5 ? c : on(a) === '#ffffff' ? '#ffffff' : lum(b) < .5 ? b : '#101114'; x.fillText(T.sp, 0, 0); x.restore();
        x.save(); x.translate(X(.6), Y(.785)); plate(r.nf, r.num, a, 40 * U, 27 * U, 50, U); x.restore();
        x.fillStyle = on(lum(b) > .5 ? '#ffffff' : '#000000'); x.font = F(20, 700); x.fillStyle = on(b); x.fillText(SP[(i + 2) % SP.length], X(-.72), Y(.93)); x.fillStyle = on(a); x.font = F(18, 700); x.fillText(SP[(i + 5) % SP.length], X(.02), Y(.3)); x.fillText(SP[(i + 7) % SP.length], X(.06), Y(.89)); x.restore();
      }
      // nombre del equipo para el pecho, en un hueco del carenado que nadie ve (blanco sobre negro)
      x.save(); x.beginPath(); x.rect(ox + W * .69, oy + H * .78, W * .31, H * .22); x.clip(); x.fillStyle = '#000'; x.fillRect(ox + W * .69, oy + H * .78, W * .31, H * .22); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.translate(ox + W * .845, oy + H * .895); x.font = F(52); x.scale(Math.min(1, W * .295 / Math.max(1, x.measureText(T.sp).width)), 1); x.fillText(T.sp, 0, 0); x.restore();
      // espalda del mono
      { const S = r.suit ? r.suit.c : [a, b, c], [sa, sb, sc] = S; x.save(); x.beginPath(); x.rect(ox + 2 * W, oy, H, H); x.clip(); x.translate(ox + 2 * W, oy); x.fillStyle = sa; x.fillRect(0, 0, H, H); x.fillStyle = sb; x.beginPath(); x.moveTo(0, 0); x.lineTo(H, 0); x.lineTo(H, H * .3); x.lineTo(H / 2, H * .52); x.lineTo(0, H * .3); x.fill(); x.fillStyle = sc; x.beginPath(); x.moveTo(0, H * .3); x.lineTo(H / 2, H * .52); x.lineTo(H, H * .3); x.lineTo(H, H * .35); x.lineTo(H / 2, H * .58); x.lineTo(0, H * .35); x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle'; if (r.nf) { x.save(); x.translate(H / 2, H * .25); plate(r.nf, r.num, sb, 68 * U, 44 * U, 82, U); x.restore(); } else { x.fillStyle = on(sb); x.font = F(92); x.fillText(r.num, H / 2, H * .25); } x.fillStyle = on(sa); const nm = (r.name.split(' ').slice(-1)[0] || '').toUpperCase(); x.font = F(38); x.save(); x.translate(H / 2, H * .7); x.scale(Math.min(1, 190 * U / x.measureText(nm).width), 1); x.fillText(nm, 0, 0); x.restore(); x.font = F(22, 700); x.fillText(T.sp, H / 2, H * .86); x.restore(); }
    }; riders.forEach(draw);
    const t = new TH.CanvasTexture(cv); t.colorSpace = TH.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = TH.LinearMipmapLinearFilter; t.flipY = false; return { t, W: W / cv.width, H: H / cv.height, cell: cell / cv.width, B: H / cv.width, cols, draw };
  }

  const HELM = [['#ffffff', '#d3122a'], ['#14161a', '#46c3c9'], ['#f7d23e', '#1d3fa8'], ['#e8432f', '#ffffff'], ['#1597d4', '#ffd400'], ['#ff4f6d', '#ffffff'], ['#0f7a5a', '#f2efe4'], ['#6b1fa0', '#bfe4f2']];

  // Las mallas se calculan una sola vez; cada conjunto crea sus propios búferes
  const cache = {}, geos = q => {
    if (!cache[q]) { const R = riderParts(q); cache[q] = [[chassis(q), [P.chassis]], [fork(q), [P.fork]], [wheel(q, true), [P.wheelF]], [swing(q), [P.swing]], [wheel(q, false), [P.wheelR]], [R.pelvis, [P.pelvis]], [R.torso, [P.torso]], [R.head, [P.head]], [R.uarm, [P.uarmL, P.uarmR]], [R.farm, [P.farmL, P.farmR]], [R.thigh, [P.thighL, P.thighR]], [R.shin, [P.shinL, P.shinR]], [R.foot, [P.footL, P.footR]]].map(([g, parts]) => [{ a: ['position', 'normal', 'aCol', 'aMat'].map(k => [k, g.attributes[k].array]), i: g.index.array }, parts]); }
    return cache[q].map(([d, parts]) => { const g = new TH.BufferGeometry(); for (const [k, a] of d.a) g.setAttribute(k, new TH.BufferAttribute(a, 3)); g.setIndex(new TH.BufferAttribute(d.i, 1)); return [g, parts]; });
  };

  // ---- Conjunto de 22 motos con dos niveles de detalle ----
  G.Fleet = class {
    constructor(scene, riders, q) {
      this.riders = riders; const n = riders.length; this.n = n; this.nr = riders.filter(r => r.team !== G.STAFF).length; this.group = new TH.Group(); scene.add(this.group); const A = this.atlas = atlas(riders, q > 0);
      const dt = this.data = new Uint8Array(32 * 24 * 4); const px = (c, r, h, lin) => { const k = new TH.Color(h), o = (r * 32 + c) * 4; dt[o] = Math.sqrt(k.r) * 255; dt[o + 1] = Math.sqrt(k.g) * 255; dt[o + 2] = Math.sqrt(k.b) * 255; dt[o + 3] = 0; }; this.px = px;
      riders.forEach((r, i) => this.paint(i, r)); 
      const tex = this.tex = new TH.DataTexture(dt, 32, 24, TH.RGBAFormat); tex.magFilter = tex.minFilter = TH.NearestFilter; tex.needsUpdate = true;
      const U = this.U = { uData: { value: tex }, uAtlas: { value: A.t }, uA: { value: new TH.Vector4(A.W, A.H, A.cell, A.B) }, uCols: { value: A.cols }, uWet: { value: 0 }, uTm: { value: 0 } };
      const mk = (mir) => { const m = new TH.MeshStandardMaterial({ roughness: 1, metalness: 1 }); m.onBeforeCompile = s => {
        Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aCol; attribute vec3 aMat; attribute vec2 aId; uniform sampler2D uData; varying vec3 vCol; varying vec3 vMat; varying vec3 vLP; varying vec2 vId; varying vec4 vDirt; varying vec3 vHarm; vec3 dt(float r){ vec4 t=texelFetch(uData, ivec2(int(aId.x+.5), int(r)),0); return t.rgb*t.rgb; }`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>\nvDirt=texelFetch(uData, ivec2(int(aId.x+.5),6),0); vDirt.rgb*=vDirt.rgb; vec4 hm=texelFetch(uData, ivec2(int(aId.x+.5),7),0); vHarm=vec3(hm.rg,hm.a); if(aMat.x>12.5&&aMat.x<14.5){ float cut=position.x>0.?hm.g:hm.b; if(cut>.5) transformed=vec3(0.,.6,.4); } vLP=position; vMat=aMat; vId=aId; vCol=aCol; float mm=aMat.x; if(mm>.5&&mm<3.5) vCol=dt(mm-1.); else if(mm>5.5&&mm<6.5) vCol=dt(3.); else if(mm>6.5&&mm<8.5) vCol=dt(mm-3.); else if(mm>12.5&&mm<13.5) vCol=dt(2.); else if(mm>20.5&&mm<23.5) vCol=dt(mm-13.); else if(mm>14.5&&mm<17.5) vCol=dt(mm-2.);`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uAtlas; uniform vec4 uA; uniform float uCols; uniform float uWet; varying vec3 vCol; varying vec3 vMat; varying vec3 vLP; varying vec2 vId; varying vec4 vDirt; varying vec3 vHarm; uniform sampler2D uData; uniform float uTm; float gDr;
          float hs2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); } float ns2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs2(i),hs2(i+vec2(1.,0.)),f.x),mix(hs2(i+vec2(0.,1.)),hs2(i+vec2(1.,1.)),f.x),f.y); }
          float suitH(vec3 p,float m){ vec3 fp=fwidth(p); float px=max(fp.x,max(fp.y,fp.z)); float w=ns2(vec2(p.y*21.+p.x*13.,p.z*17.-p.x*9.)); float cr=sin(p.y*88.+ns2(p.xz*31.+p.y*12.)*7.)*smoothstep(.5,.78,w)*.0011; float gr=(ns2(p.xy*330.+p.z*211.)-.5)*.00016*smoothstep(.0016,.0006,px); float pf=0.; if(m>4.5&&m<5.5&&px<.0022){ vec2 q=fract(vec2(p.x,p.y)*vec2(125.))-.5; pf=-smoothstep(.3,.16,length(q))*.0005*smoothstep(.0021,.0009,px)*step(abs(p.x),.085)*step(-.048,p.y)*step(p.y,.022); } float sm=(-smoothstep(.0035,.0012,abs(abs(p.x)-.098))*step(4.5,m)*step(m,5.5)-smoothstep(.003,.001,abs(p.y+.062)))*.0011; return cr+gr+pf+sm; }
          vec3 dq(float i,float r){ vec4 t=texelFetch(uData, ivec2(int(i+.5), int(r)),0); return t.rgb*t.rgb; }
          float aa(float v){ float w=max(fwidth(v),1e-4); return smoothstep(-w,w,v); }
          vec3 helm(vec3 c1,float id,vec3 p){ vec4 k=texelFetch(uData, ivec2(int(id+.5),12),0); float t=floor(k.r*255.+.5); vec3 c2=dq(id,5.),c3=dq(id,11.); float an=atan(p.x,p.z); if(t<.5) return mix(c1,c1*.12,aa(sin(p.y*26.+abs(p.x)*18.-p.z*14.)-.55)*step(p.z,.05));
            if(t<1.5) return c1; if(t<2.5) return mix(mix(c1,c2,aa(p.x)),c3,aa(.008-abs(p.x)));
            if(t<3.5){ vec3 c=mix(c1,c2,aa(.032-abs(p.x))); return mix(c,c3,aa(.012-abs(abs(p.x)-.048))); }
            if(t<4.5){ float f=p.y+.05-.05*sin(an*7.+sin(p.y*30.)*.6)-.03*sin(an*13.); vec3 c=mix(c2,c1,aa(f)); return mix(c,c3,aa(.012-abs(f))); }
            if(t<5.5){ float q=mod(floor(p.y*28.+.5)+floor(an*6.366+.5),2.); return mix(c1,mix(c1,c2,q),aa(.09-abs(p.y+.01))); }
            if(t<6.5){ float z=p.y-.02+.045*(abs(fract(an*1.9)*2.-1.)*2.-1.); vec3 c=mix(c1,c2,aa(.026-abs(z))); return mix(c,c3,aa(.008-abs(abs(z)-.034))); }
            if(t<7.5){ float n=ns2(p.zy*24.+p.x*9.)+.5*ns2(p.zy*52.+p.x*21.); return mix(mix(c1,c2,aa(n-.72)),c3,aa(n-1.04)); }
            if(t<8.5){ float r=length(vec2(p.x,p.z+.02)); float s=sin(an*4.+r*42.); return mix(mix(c1,c2,aa(s)),c3,aa(.25-abs(s))*.9); }
            if(t>9.5){ float h=p.y;
              if(t<10.5){ vec2 g=vec2(an*3.2,h*24.); g.x+=.5*mod(floor(g.y),2.); vec2 q=fract(g)-.5; float a2=atan(q.x,q.y), r=length(q); return mix(c1,mix(c2,c3,step(.5,hs2(floor(g)))),aa(.2+.1*cos(a2*5.)-r)); }
              if(t<11.5){ float s=sin(atan(p.x,p.z+.02)*9.); vec3 c=mix(c1,c2,aa(s)); return mix(c,c3,aa(.052-length(vec2(p.x,p.z+.02)))*step(0.,h)); }
              if(t<12.5){ vec2 g=vec2(an*3.6+h*13.,an*3.6-h*13.); vec2 q=abs(fract(g)-.5); return mix(mix(c1,c2,smoothstep(.02,.12,h)),c3,aa(.045-min(q.x,q.y))); }
              if(t<13.5){ float w1=.018*sin(an*6.), w2=.018*sin(an*6.+2.), w3=.018*sin(an*6.+4.); vec3 c=c1; c=mix(c,mix(c1,c2,.5),aa(.055-h+w1)); c=mix(c,c2,aa(.005-h+w2)); c=mix(c,c3,aa(.007-abs(.058-h+w1))); return mix(c,c2*.55,aa(-.05-h+w3)); }
              if(t<14.5){ vec2 g=floor(vec2(an*5.2,h*34.)); float n=hs2(g); float k2=smoothstep(-.12,.13,h); return n>k2*1.1+.1?c2:(n>k2*.95?c3:c1); }
              if(t<15.5){ vec3 c=mix(c2,c1,smoothstep(-.11,.12,h)); return mix(c,c3,aa(.004-abs(h-.012+.02*sin(an*2.)))); }
              if(t<16.5){ vec2 g=vec2(an*4.4,h*26.); float rw=floor(g.y); g.x+=.5*mod(rw,2.); vec2 q=vec2(fract(g.x)-.5,fract(g.y)); float r=length(q*vec2(1.,.8)); vec3 c=mix(c1,c2,smoothstep(0.,1.,q.y)); return mix(c,c3,aa(.05-abs(r-.56))*step(q.y,.75)); }
              float z=abs(fract(an*2.9)*2.-1.); vec3 c=mix(c1,c2,aa(h-.07+.03*abs(sin(an*1.))));
              float band=step(-.115,h)*step(h,-.04)*aa(cos(an)-.05); float tt=aa((h+.115)-.075*z); c=mix(c,mix(vec3(.02),c3,1.-tt),band); vec2 ey=vec2(abs(an)-1.75,(h-.03)*9.); return mix(c,mix(vec3(.02),c3,aa(length(ey)-.13)),aa(.27-length(ey))); }
            vec2 g=vec2(an*4.4,p.y*30.); g.x+=.5*mod(floor(g.y),2.); vec2 q=fract(g)-.5; return mix(mix(c1,c2,smoothstep(-.12,.14,p.y)),c3,aa(.27-length(q))*(1.-smoothstep(-.1,.13,p.y))); }
          vec3 suitc(vec3 c1,float id,vec3 p){ vec4 k=texelFetch(uData, ivec2(int(id+.5),12),0); float t=floor(k.g*255.+.5); if(t<.5) return c1; vec3 c2=dq(id,9.),c3=dq(id,10.); if(t<1.5) return mix(c1,c2,aa(sin(p.y*52.+p.x*30.)-.72)); if(t<2.5){ float n=ns2(p.xy*26.+p.z*17.)+.5*ns2(p.zy*56.); return mix(mix(c1,c2,aa(n-.74)),c3,aa(n-1.08)); } if(t<3.5) return mix(c1,c2,smoothstep(-.02,.17,p.y)); if(t>4.5){ if(t<5.5) return mix(c1,mix(c2,c3,step(.5,fract(p.y*5.))),aa(sin(p.y*62.)-.35)); if(t<6.5) return mix(mix(c1,c2,aa(p.x*1.+.012)),c3,aa(.006-abs(p.x+.012))); if(t<7.5){ float n=hs2(floor(vec2(p.y*42.,(p.x+p.z)*42.))); return n>.74?c3:(n>.42?c2:c1); } if(t<8.5){ vec2 g=vec2((p.x+p.z)*17.,p.y*17.); vec2 q=fract(g)-.5; return mix(c1,c2,aa(.17+.09*cos(atan(q.x,q.y)*5.)-length(q))); } float f=p.y+.04-.05*sin(p.x*60.+p.z*40.)-.03*sin(p.x*110.); return mix(mix(c2,c1,aa(f)),c3,aa(.01-abs(f))); } return mix(c1,c2,mod(floor(p.y*30.)+floor((p.x+p.z)*30.),2.)); }`)
          .replace('#include <color_fragment>', `vec3 lc=vCol; float mk=vMat.x; vec2 gz=vec2(vLP.z*.5*uA.x, vLP.y/1.1*uA.y), gx=dFdx(gz), gy=dFdy(gz); float rid=floor(vId.x+.5); vec2 cell=vec2(mod(rid,uCols)*uA.z, floor(rid/uCols)*uA.y); if(mk>3.5&&mk<4.5){ float lf=step(0.,vLP.x); vec2 q=vec2(mix(1.+vLP.z,1.-vLP.z,lf)*.5, 1.-(vLP.y-.1)/1.1); q=clamp(q,.004,.996); lc=textureGrad(uAtlas, cell+vec2(q.x*uA.x+(1.-lf)*uA.x, q.y*uA.y), gx, gy).rgb; } else if(mk>4.5&&mk<5.5){ vec2 q=clamp(vec2(.5-vLP.x/.44, 1.-(vLP.y+.29)/.62),.01,.99); vec3 bk=texture2D(uAtlas, cell+vec2(uA.x*2.+q.x*uA.w, q.y*uA.y)).rgb; vec3 fr=suitc(dq(rid,8.),rid,vLP), s2=dq(rid,9.), s3=dq(rid,10.); float yk=vLP.y-.205+abs(vLP.x)*.62; fr=mix(fr,s2,aa(yk)); fr=mix(fr,s3,aa(.0045-abs(yk+.012))); fr=mix(fr,s2,aa(.013-abs(vLP.y+.055))); vec2 cq=vec2((vLP.x+.115)/.23,(.112-vLP.y)/.081); vec3 cs=textureGrad(uAtlas, cell+vec2((.69+clamp(cq.x,.01,.99)*.31)*uA.x,(.78+clamp(cq.y,.02,.98)*.22)*uA.y), vec2(dFdx(cq.x)*.31*uA.x,dFdx(cq.y)*.22*uA.y), vec2(dFdy(cq.x)*.31*uA.x,dFdy(cq.y)*.22*uA.y)).rgb; if(cq.x>0.&&cq.x<1.&&cq.y>0.&&cq.y<1.) fr=mix(fr,s2,smoothstep(.35,.65,cs.r)); lc=mix(fr,bk,smoothstep(.012,-.004,vLP.z)); } else if(mk>6.5&&mk<7.5) lc=helm(lc,rid,vLP); else if(mk>20.5&&mk<21.5) lc=suitc(lc,rid,vLP);\n if(vDirt.a>.02){ float dn=.5+.17*sin(vLP.x*31.+sin(vLP.y*27.+vId.x)*2.)+.15*sin(vLP.z*29.+vLP.y*19.+sin(vLP.x*43.))+.12*sin(vLP.x*97.+vLP.z*71.+sin(vLP.y*113.)*1.5)+.1*sin(vLP.y*151.+vLP.z*137.+vLP.x*61.); float sc=step(.86,fract(vLP.y*31.+sin(vLP.z*9.)*.6))*step(.4,dn); lc=mix(lc,vDirt.rgb,smoothstep(1.02-vDirt.a*.95,1.32-vDirt.a*.8,dn)*.88); lc=mix(lc,vec3(.33),sc*vDirt.a*.45); }\n if(vHarm.r>.02&&mk>3.5&&mk<4.6){ float hn=.5+.22*sin(vLP.z*17.+sin(vLP.y*23.+vId.x*3.)*1.6)+.16*sin(vLP.y*41.+vLP.z*29.+vId.x)+.12*sin(vLP.z*83.-vLP.y*67.); float brk=smoothstep(.02,.0,hn-vHarm.r*.6*smoothstep(-.9,-.1,vLP.z)); float rs=step(.72,fract(vLP.y*46.+sin(vLP.z*11.)*.35))*step(1.-vHarm.r*.9,hn+.35); lc=mix(lc,vec3(.42),rs*.75); lc=mix(lc,vec3(.022,.023,.026),brk); }
 gDr=0.; if(vHarm.b>.03){ float wt=vHarm.b, cl=(mk>20.5&&mk<23.5||mk>4.5&&mk<5.5)?1.:.35; float pt=smoothstep(.75-wt*.9,1.05-wt*.75,ns2(vLP.xy*13.+vLP.z*9.)*.7+ns2(vLP.zy*37.)*.3+.12*wt); lc*=mix(1.,mix(.8,.5,cl),max(pt,wt*wt)*min(1.,wt*1.6)); vec2 rp=vec2((vLP.x+vLP.z)*44.,vLP.y*9.+uTm*(.5+hs2(vec2(floor((vLP.x+vLP.z)*44.),3.))*1.4)); float rn=smoothstep(.8,.95,hs2(floor(rp)))*smoothstep(.5,.1,abs(fract(rp.x)-.5))*smoothstep(0.,.5,fract(rp.y)); gDr=max(rn*wt,pt*wt*.7); }
 diffuseColor.rgb*=lc;`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
            { bool su=mk>20.5&&mk<23.5||mk>4.5&&mk<5.5; float dz=smoothstep(9.,3.,vViewPosition.z); if(su&&dz>.01){ float hh=suitH(vLP,mk)*dz*2.2; vec3 sx=dFdx(vViewPosition), sy=dFdy(vViewPosition); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float dt2=dot(sx,r1); vec3 gd=sign(dt2)*(dFdx(hh)*r1+dFdy(hh)*r2); normal=normalize(abs(dt2)*normal-gd); } }`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vMat.z*(1.-uWet*.35); roughnessFactor=mix(roughnessFactor,.14,gDr*.85);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMat.y;')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nif(mk>8.5&&mk<9.5) totalEmissiveRadiance+=vec3(.12,.42,.6)*(.5+.5*step(.0,sin(vLP.x*160.)*sin(vLP.y*120.))); if(mk>9.5&&mk<10.5) totalEmissiveRadiance+=vec3(4.,.12,.05)*(uWet>.12?1.:.0); if(mk>10.5&&mk<11.5) totalEmissiveRadiance+=vec3(5.,.9,.12)*vId.y*vId.y; if(mk>11.5&&mk<12.5) { vec3 vz=dq(rid,16.); diffuseColor.rgb=mix(vz*.1+vec3(.004),vz,smoothstep(-.05,.06,vLP.y)); }`);
      }; return m; };
      this.mat = mk(); this.lods = [];
      for (const [dq, max] of [[1, Math.min(n, q > 1 ? 5 : q > 0 ? 3 : 2)], [.42, n]]) {
        const gs = geos(dq);
        const L = { max, sets: [] }; for (const [geo, parts] of gs) { const c = max * parts.length, im = new TH.InstancedMesh(geo, this.mat, c); im.frustumCulled = false; im.castShadow = dq === 1 || q > 1; im.receiveShadow = dq === 1; const id = new TH.InstancedBufferAttribute(new Float32Array(c * 2), 2); id.setUsage(TH.DynamicDrawUsage); geo.setAttribute('aId', id); im.instanceMatrix.setUsage(TH.DynamicDrawUsage); im.count = 0; this.group.add(im); L.sets.push({ im, id, parts }); } this.lods.push(L);
      }
      let tr = 0; for (const s of this.lods[0].sets) tr += s.im.geometry.index.count / 3 * s.parts.length; this.tris = tr;
    }
    // colores de una persona y su moto; r puede llevar look propio: { helm: [c1,c2,c3], hp, suit: {c, p}, paint: {c, st} }
    paint(i, r) { const px = this.px, T = G.TEAMS[r.team], c = r.paint ? r.paint.c : T.c, s = r.suit ? r.suit.c : T.c, h = r.helm || HELM[(r.num * 7 + i) % HELM.length], o = (12 * 32 + i) * 4; px(i, 0, c[0]); px(i, 1, c[1]); px(i, 2, c[2]); px(i, 3, '#f5c518'); px(i, 4, h[0]); px(i, 5, h[1]); px(i, 8, s[0]); px(i, 9, s[1]); px(i, 10, s[2]); px(i, 11, h[2] || '#101114'); px(i, 13, r.rim || '#1a1b1f'); px(i, 14, r.glv ? r.glv[0] : '#0d0e10'); px(i, 15, r.glv ? r.glv[1] : '#141518'); px(i, 16, r.vis || '#c07a3c'); this.data[o] = r.helm ? r.hp || 0 : (r.num * 5 + i) % 3 === 0 ? 0 : (r.num * 3 + i) % 18; this.data[o + 1] = r.suit ? r.suit.p || 0 : 0; }
    repaint(i, r) { this.riders[i] = r; this.paint(i, r); this.tex.needsUpdate = true; this.atlas.draw(r, i); this.atlas.t.needsUpdate = true; }
    dirt(i, col, a) { this.px(i, 6, col); this.data[(6 * 32 + i) * 4 + 3] = clamp(a, 0, 1) * 255; this.tex.needsUpdate = true; }
    // carenado roto (0..1) y alerón izquierdo / derecho arrancado
    harm(i, f, l, r) { const o = (7 * 32 + i) * 4, d = this.data; d[o] = clamp(f, 0, 1) * 255; d[o + 1] = l ? 255 : 0; d[o + 2] = r ? 255 : 0; this.tex.needsUpdate = true; }
    soak(i, w) { this.data[(7 * 32 + i) * 4 + 3] = clamp(w, 0, 1) * 255; this.tex.needsUpdate = true; }
    tyre(i, id) { this.px(i, 3, G.TYRES[id].col); this.tex.needsUpdate = true; }
    // poses: búfer general; show(i): visible; cam: posición; hot: temperatura de frenos 0..1; hide: pieza oculta (cámara a bordo)
    update(poses, count, cam, show, hot, hideHead) {
      const near = [], far = []; const ds = []; for (let i = 0; i < count; i++) { if (!show(i)) continue; const o = i * G.STRIDE + P.torso * 7, dx = poses[o] - cam.x, dy = poses[o + 1] - cam.y, dz = poses[o + 2] - cam.z; ds.push([dx * dx + dy * dy + dz * dz, i]); } ds.sort((a, b) => a[0] - b[0]); for (const [d, i] of ds) (near.length < this.lods[0].max && d < 1100 ? near : d < 640000 ? far : []).push(i);
      this.fill(this.lods[0], near, poses, hot, hideHead); this.fill(this.lods[1], far, poses, hot, hideHead);
    }
    fill(L, ids, poses, hot, hh) {
      for (const s of L.sets) { const m = s.im.instanceMatrix.array, a = s.id.array; let k = 0; for (const i of ids) for (const pt of s.parts) { if (hh === i && (pt === P.head) || pt < P.pelvis && (i >= this.nr || this.nb && this.nb[i])) continue; const o = i * G.STRIDE + pt * 7, x = poses[o + 3], y = poses[o + 4], z = poses[o + 5], w = poses[o + 6], e = k * 16, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2; const sc = this.puff && this.puff[i] && pt === P.torso ? 1 + .1 * this.puff[i] : 1; m[e] = (1 - yy - zz) * sc; m[e + 1] = (xy + wz) * sc; m[e + 2] = (xz - wy) * sc; m[e + 3] = 0; m[e + 4] = xy - wz; m[e + 5] = 1 - xx - zz; m[e + 6] = yz + wx; m[e + 7] = 0; m[e + 8] = (xz + wy) * sc; m[e + 9] = (yz - wx) * sc; m[e + 10] = (1 - xx - yy) * sc; m[e + 11] = 0; m[e + 12] = poses[o]; m[e + 13] = poses[o + 1]; m[e + 14] = poses[o + 2]; m[e + 15] = 1; a[k * 2] = i; a[k * 2 + 1] = hot ? hot[i] || 0 : 0; k++; } s.im.count = k; s.im.instanceMatrix.needsUpdate = true; s.id.needsUpdate = true; }
    }
    dispose() { this.group.parent && this.group.parent.remove(this.group); for (const L of this.lods) for (const s of L.sets) { s.im.geometry.dispose(); s.im.dispose(); } this.mat.dispose(); this.atlas.t.dispose(); this.tex.dispose(); }
  };
}
