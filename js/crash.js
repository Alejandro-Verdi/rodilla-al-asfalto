// Simulador de accidentes: cuerpos rígidos resueltos por posiciones (XPBD) con pasos muy cortos.
// Moto con puntos de contacto y piloto articulado de 13 segmentos con límites en cada articulación.
{
  const { clamp, lerp, smooth, noise2, GRAV: g, PART: P, DIM: D } = G;
  const SURF = {                                                 // rozamiento: cuero, moto (metal/carbono)
    asphalt: [.58, .4], kerb: [.55, .38], paint: [.5, .36], grass: [.52, .5], gravel: [1, 1.02], wall: [.5, .45]
  };

  // Corrección de un contacto: s = lo que el punto ya se ha movido hacia fuera en este paso (negativo si entra).
  // Frena la entrada (f = 1 del todo) y separa como mucho a vo m/s, sin acumular empuje de un paso a otro.
  const depen = (pen, s, dt, f, vo) => Math.min(pen, s < 0 ? -s * f + dt * vo * f : Math.max(0, dt * vo - s));

  class Body {
    constructor(m, ix, iy, iz) { this.im = 1 / m; this.m = m; this.ix = 1 / ix; this.iy = 1 / iy; this.iz = 1 / iz; this.px = this.py = this.pz = 0; this.q = [0, 0, 0, 1]; this.vx = this.vy = this.vz = this.wx = this.wy = this.wz = 0; this.ox = this.oy = this.oz = 0; this.oq = [0, 0, 0, 1]; this.sph = []; this.rad = .3; this.k = .003; this.loc = { i: -1 }; this.kind = 0; this.hit = 0; }
    set(a, o) { this.px = a[o]; this.py = a[o + 1]; this.pz = a[o + 2]; this.q[0] = a[o + 3]; this.q[1] = a[o + 4]; this.q[2] = a[o + 5]; this.q[3] = a[o + 6]; }
    write(a, o) { a[o] = this.px; a[o + 1] = this.py; a[o + 2] = this.pz; a[o + 3] = this.q[0]; a[o + 4] = this.q[1]; a[o + 5] = this.q[2]; a[o + 6] = this.q[3]; }
    get speed() { return Math.hypot(this.vx, this.vy, this.vz); }
  }
  const R = [0, 0, 0], R0 = [0, 0, 0], R1 = [0, 0, 0], A0 = [0, 0, 0], A1 = [0, 0, 0];
  const rot = G.Q.rot;
  const rotInv = (q, x, y, z, o) => { const qx = -q[0], qy = -q[1], qz = -q[2], qw = q[3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); o[0] = x + qw * tx + qy * tz - qz * ty; o[1] = y + qw * ty + qz * tx - qx * tz; o[2] = z + qw * tz + qx * ty - qy * tx; };
  const wInv = (b, nx, ny, nz, rx, ry, rz) => { rotInv(b.q, ry * nz - rz * ny, rz * nx - rx * nz, rx * ny - ry * nx, R); return b.im + R[0] * R[0] * b.ix + R[1] * R[1] * b.iy + R[2] * R[2] * b.iz; };
  const wAng = (b, nx, ny, nz) => { rotInv(b.q, nx, ny, nz, R); return R[0] * R[0] * b.ix + R[1] * R[1] * b.iy + R[2] * R[2] * b.iz; };
  const spin = (b, x, y, z) => {                                 // giro pequeño (vector mundial)
    const l = Math.hypot(x, y, z); if (l > .5) { x *= .5 / l; y *= .5 / l; z *= .5 / l; }
    const q = b.q, qx = q[0], qy = q[1], qz = q[2], qw = q[3]; q[0] += .5 * (x * qw + y * qz - z * qy); q[1] += .5 * (y * qw + z * qx - x * qz); q[2] += .5 * (z * qw + x * qy - y * qx); q[3] -= .5 * (x * qx + y * qy + z * qz);
    const n = 1 / Math.hypot(q[0], q[1], q[2], q[3]); q[0] *= n; q[1] *= n; q[2] *= n; q[3] *= n;
  };
  const push = (b, jx, jy, jz, rx, ry, rz) => { b.px += jx * b.im; b.py += jy * b.im; b.pz += jz * b.im; rotInv(b.q, ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx, R); rot(b.q, R[0] * b.ix, R[1] * b.iy, R[2] * b.iz, R); spin(b, R[0], R[1], R[2]); };
  const twist = (b, x, y, z) => { rotInv(b.q, x, y, z, R); rot(b.q, R[0] * b.ix, R[1] * b.iy, R[2] * b.iz, R); spin(b, R[0], R[1], R[2]); };
  // corrección angular entre dos cuerpos: vector rotación c (mundo) que b0 debe girar respecto a b1
  const angCorr = (b0, b1, x, y, z, k) => { const t = Math.hypot(x, y, z); if (t < 1e-6) return; const nx = x / t, ny = y / t, nz = z / t, w = wAng(b0, nx, ny, nz) + wAng(b1, nx, ny, nz); if (w === 0) return; const l = t * k / w; twist(b0, nx * l, ny * l, nz * l); twist(b1, -nx * l, -ny * l, -nz * l); };

  // ---- articulaciones: [padre, hijo, ancla padre, ancla hijo, tipo, límites] ----
  const J = [
    [P.pelvis, P.torso, [0, .07, .0], [0, -.25, 0], 'ball', [0, 1, 0], .75, .55],
    [P.torso, P.head, [0, .25, .03], [0, -.15, -.02], 'ball', [0, 1, .15], .85, 1.0],
    [P.torso, P.uarmL, [D.sh, .195, 0], [0, D.uarm / 2, 0], 'ball', [.62, -.62, .48], 1.75, 1.4], [P.torso, P.uarmR, [-D.sh, .195, 0], [0, D.uarm / 2, 0], 'ball', [-.62, -.62, .48], 1.75, 1.4],
    [P.uarmL, P.farmL, [0, -D.uarm / 2, 0], [0, D.farm / 2, 0], 'hinge', -2.45, .02], [P.uarmR, P.farmR, [0, -D.uarm / 2, 0], [0, D.farm / 2, 0], 'hinge', -2.45, .02],
    [P.pelvis, P.thighL, [D.hip, -.03, 0], [0, D.thigh / 2, 0], 'ball', [.22, -.75, .62], 1.25, .7], [P.pelvis, P.thighR, [-D.hip, -.03, 0], [0, D.thigh / 2, 0], 'ball', [-.22, -.75, .62], 1.25, .7],
    [P.thighL, P.shinL, [0, -D.thigh / 2, 0], [0, D.shin / 2, 0], 'hinge', -.02, 2.4], [P.thighR, P.shinR, [0, -D.thigh / 2, 0], [0, D.shin / 2, 0], 'hinge', -.02, 2.4],
    [P.shinL, P.footL, [0, -D.shin / 2, 0], [0, .055, -.055], 'ball', [0, 1, 0], .5, .3], [P.shinR, P.footR, [0, -D.shin / 2, 0], [0, .055, -.055], 'ball', [0, 1, 0], .5, .3]
  ];
  const cyl = (m, r, L) => [m, m * (3 * r * r + L * L) / 12 + .004, m * r * r / 2 + .004, m * (3 * r * r + L * L) / 12 + .004];
  const SELF = [[P.farmL, P.torso], [P.farmR, P.torso], [P.farmL, P.pelvis], [P.farmR, P.pelvis], [P.shinL, P.shinR], [P.shinL, P.thighR], [P.shinR, P.thighL], [P.farmL, P.farmR]];   // partes del propio cuerpo que chocan entre sí
  const RB = {                                                   // masa/inercia y esferas de contacto [x,y,z,r]
    [P.pelvis]: [cyl(12, .15, .2), [[.09, 0, 0, .11], [-.09, 0, 0, .11]]],
    [P.torso]: [cyl(27, .17, .5), [[.1, .12, 0, .13], [-.1, .12, 0, .13], [0, -.12, 0, .13], [0, .14, -.11, .11]]],
    [P.head]: [cyl(6.2, .14, .26), [[0, 0, 0, .145], [0, -.03, .05, .11]]],
    [P.uarmL]: [cyl(2.6, .06, .29), [[0, .1, 0, .06], [0, -.12, 0, .058]]], [P.farmL]: [cyl(2.2, .05, .33), [[0, .08, 0, .05], [0, -.13, 0, .05]]],
    [P.thighL]: [cyl(8.6, .085, .42), [[0, .1, 0, .09], [0, -.17, .01, .075]]], [P.shinL]: [cyl(4.4, .06, .43), [[0, .1, 0, .06], [0, -.16, 0, .055]]], [P.footL]: [cyl(1.6, .05, .25), [[0, 0, .08, .045], [0, 0, -.08, .045]]]
  };
  for (const [a, b] of [['uarmR', 'uarmL'], ['farmR', 'farmL'], ['thighR', 'thighL'], ['shinR', 'shinL'], ['footR', 'footL']]) RB[P[a]] = RB[P[b]];
  // Moto: origen en el centro de masas (y = .52 sobre el suelo). Tercer dato: 1 rueda, 2 chapa, 3 metal
  const CGY = .52, BS = [];
  for (const [cz, R0r] of [[D.front, D.rf], [D.rear, D.rr]]) for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * Math.PI; BS.push([0, R0r + Math.sin(a) * (R0r - .06) - CGY, cz + Math.cos(a) * (R0r - .06), .06, 1]); }
  for (const e of [1, -1]) BS.push([.33 * e, .87 - CGY, .36, .035, 3], [.25 * e, .42 - CGY, -.38, .03, 3], [.23 * e, .62 - CGY, .34, .06, 2], [.17 * e, .3 - CGY, .06, .07, 2], [.17 * e, .82 - CGY, .1, .06, 2], [.1 * e, .92 - CGY, -.72, .06, 2]);
  BS.push([0, 1.04 - CGY, .5, .06, 2], [0, .93 - CGY, -.02, .09, 2], [-.17, .62 - CGY, -.72, .06, 3]);

  // Pasa de una postura a otra girando las articulaciones: los huesos no se estiran ni se separan por el camino.
  // y0: altura del suelo. Las piezas de la moto (0-4) se mezclan respecto al chasis, para que no encoja al enderezarla
  G.blendBody = (from, to, k, out, oo, y0, bike) => {
    const mixP = (i, f) => { for (let e = 0; e < 3; e++) out[oo + i * 7 + e] = lerp(from[i * 7 + e], to[i * 7 + e], f); }, mixQ = i => G.Q.slerp(from, i * 7 + 3, to, i * 7 + 3, k, out, oo + i * 7 + 3), qa = (a, o) => [a[o + 3], a[o + 4], a[o + 5], a[o + 6]];
    if (bike) { mixP(0, k); mixQ(0); const qf = qa(from, 0), qt = qa(to, 0), qo = qa(out, oo); for (let i = 1; i < 5; i++) { mixQ(i); const c = i * 7, a = [0, 0, 0], b = [0, 0, 0], r = [0, 0, 0]; rotInv(qf, from[c] - from[0], from[c + 1] - from[1], from[c + 2] - from[2], a); rotInv(qt, to[c] - to[0], to[c + 1] - to[1], to[c + 2] - to[2], b); rot(qo, lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k), r); for (let e = 0; e < 3; e++) out[oo + c + e] = out[oo + e] + r[e]; } }
    mixP(P.pelvis, k); mixQ(P.pelvis); const end = smooth(.75, 1, k), sta = smooth(.12, 0, k), a = [0, 0, 0], b = [0, 0, 0];
    for (const j of J) { const p = oo + j[0] * 7, c = j[1] * 7, o = oo + c; mixQ(j[1]); rot(qa(out, p), ...j[2], a); rot(qa(out, o), ...j[3], b); for (let e = 0; e < 3; e++) { const v = out[p + e] + a[e] - b[e]; out[o + e] = v + (to[c + e] - v) * end + (from[c + e] - v) * sta; } }
    let low = 0; for (let i = P.pelvis; i <= P.footR; i++) { const o = oo + i * 7, q = qa(out, o); for (const s of RB[i][1]) { rot(q, s[0], s[1], s[2], a); low = Math.max(low, y0 + s[3] - out[o + 1] - a[1]); } } low *= 1 - Math.max(end, sta); if (low > 0) for (let i = P.pelvis; i <= P.footR; i++) out[oo + i * 7 + 1] += low;
  };
  // Hacia dónde mira al incorporarse desde el suelo por el camino más corto
  G.facing = b => { const u = [0, 0, 0], f = [0, 0, 0]; rot(b.q, 0, 1, 0, u); rot(b.q, 0, 0, 1, f); const l = Math.hypot(u[0], u[2]); if (l > .05) { const a = Math.acos(clamp(u[1], -1, 1)), q = G.Q.axis(-u[2] / l, 0, u[0] / l, a); rot(q, ...f, f); } return Math.atan2(f[0], f[2]); };

  const HULL = [[.62, .42, .36], [-.1, .42, .36], [-.62, .42, .36], [-.12, 1.02, .3]];   // moto en marcha: ruedas, motor y tronco de quien la lleva
  // Dirección de la columna en el suelo: hacia ahí queda la cabeza al ponerse a gatas
  G.spine = b => { const u = [0, 0, 0]; rot(b.q, 0, 1, 0, u); return Math.hypot(u[0], u[2]) > .35 ? Math.atan2(u[0], u[2]) : G.facing(b); };
  G.CrashWorld = class {
    constructor(T, W) { this.sand = T.def && T.def.theme === 'desierto'; this.T = T; this.W = W; this.now = 0; this.groups = []; this.debris = []; this.fx = null; this.movers = []; this.tmp = { h: 0, nx: 0, ny: 1, nz: 0 }; }

    // pose: transformaciones de las 18 piezas; v: velocidad lineal; w: velocidad angular (mundo)
    add(pose, off, v, w, o = {}) {
      const grp = { t: 0, rider: [], bike: null, wheels: [], parts: new Array(18).fill(null), joints: [], owner: o.owner, rest: 0, asleep: false, peakG: 0, hit: new Float32Array(18), slide: 0, maxH: 0, tumble: 0, x0: pose[off], z0: pose[off + 2], airbag: 0, type: o.type, brk: 0, dm: { slide: [0, 0], front: 0, rear: 0, side: 0, top: 0, gravel: 0, wall: 0, roll: 0 }, spinF: 0, spinR: 0, v0: Math.hypot(v[0], v[2]), vn: o.vn || 0, dist: 0, bikeHit: 0, rider0: 0, sk: { asphalt: 0, gravel: 0, grass: 0 }, run: null };
      // referencia de giro: punto de contacto de la moto
      const c = [pose[off], pose[off + 1], pose[off + 2]];
      const vel = (b, extra) => { const x = b.px - c[0], y = b.py - c[1], z = b.pz - c[2]; b.vx = v[0] + w[1] * z - w[2] * y + (extra ? extra[0] : 0); b.vy = v[1] + w[2] * x - w[0] * z + (extra ? extra[1] : 0); b.vz = v[2] + w[0] * y - w[1] * x + (extra ? extra[2] : 0); b.wx = w[0]; b.wy = w[1]; b.wz = w[2]; };
      const bk = new Body(162, 21, 19, 9.5); bk.kind = 1; bk.sph = BS; bk.rad = 1.15; bk.k = .0022; bk.grp = grp;
      const a = [0, 0, 0], q = [pose[off + 3], pose[off + 4], pose[off + 5], pose[off + 6]]; rot(q, 0, CGY, 0, a); bk.px = pose[off] + a[0]; bk.py = pose[off + 1] + a[1]; bk.pz = pose[off + 2] + a[2]; bk.q = q; vel(bk, o.bikeV); grp.bike = bk;
      if (o.bikeW) { bk.wx += o.bikeW[0]; bk.wy += o.bikeW[1]; bk.wz += o.bikeW[2]; }
      // piezas solidarias a la moto: transformación relativa
      grp.rel = []; for (const pt of [P.chassis, P.fork, P.wheelF, P.swing, P.wheelR]) { const oo = off + pt * 7, r = [0, 0, 0]; rotInv(q, pose[oo] - bk.px, pose[oo + 1] - bk.py, pose[oo + 2] - bk.pz, r); const qi = [-q[0], -q[1], -q[2], q[3]], qr = [0, 0, 0, 1]; G.Q.mul(qi, [pose[oo + 3], pose[oo + 4], pose[oo + 5], pose[oo + 6]], qr); grp.rel.push([pt, r, qr]); }
      this.bodies(grp, pose, off, vel, o);
      // evita nacer clavado en el suelo
      for (const set of [[bk], grp.rider]) { let mx = 0; for (const b of set) { this.prep(b); for (const sp of b.sph) { rot(b.q, sp[0], sp[1], sp[2], R0); const dx = b.px + R0[0] - b.cx, dz = b.pz + R0[2] - b.cz; mx = Math.max(mx, this.T.height(b.s0 + dx * b.tx + dz * b.tz, b.d0 + dx * b.nx + dz * b.nz) + sp[3] - b.py - R0[1]); } } mx = Math.min(mx, .45); for (const b of set) b.py += mx; }
      grp.noHit = o.noHit ?? .22; this.groups.push(grp); return grp;
    }
    bodies(grp, pose, off, vel, o = {}) {
      for (let pt = P.pelvis; pt <= P.footR; pt++) { const [mi, sp] = RB[pt], b = new Body(...mi); b.kind = 2; b.part = pt; b.sph = sp; b.rad = .32; b.set(pose, off + pt * 7); vel(b, o.riderV); b.grp = grp; if (o.riderW) { b.wx += o.riderW[0]; b.wy += o.riderW[1]; b.wz += o.riderW[2]; } grp.rider.push(b); grp.parts[pt] = b; }
      for (const j of J) { const b0 = grp.parts[j[0]], b1 = grp.parts[j[1]]; const qi = [-b0.q[0], -b0.q[1], -b0.q[2], b0.q[3]], rq = [0, 0, 0, 1]; G.Q.mul(qi, b1.q, rq); grp.joints.push({ b0, b1, a0: j[2], a1: j[3], hinge: j[4] === 'hinge', ax: j[5], lim: j[6], tw: j[7], rq }); }
    }
    // Le atropellan cuando ya se había levantado: vuelve a ser un cuerpo suelto con la velocidad del golpe
    again(grp, pose, off, v, w) {
      const c = [pose[off + P.pelvis * 7], pose[off + P.pelvis * 7 + 1], pose[off + P.pelvis * 7 + 2]]; grp.rider = []; grp.joints = []; this.bodies(grp, pose, off, b => { const x = b.px - c[0], y = b.py - c[1], z = b.pz - c[2]; b.vx = v[0] + w[1] * z - w[2] * y; b.vy = v[1] + w[2] * x - w[0] * z; b.vz = v[2] + w[0] * y - w[1] * x; b.wx = w[0]; b.wy = w[1]; b.wz = w[2]; });
      grp.t = 0; grp.rest = 0; grp.riderRest = 0; grp.asleep = false; grp.done = false; grp.peakG = 0; grp.hit.fill(0); grp.maxH = 0; grp.tumble = 0; grp.airbag = 1; grp.v0 = Math.hypot(v[0], v[2]) * .6; grp.vn = 0; grp.type = 'golpe';
    }
    remove(grp) { const i = this.groups.indexOf(grp); if (i >= 0) this.groups.splice(i, 1); }
    shard(x, y, z, vx, vy, vz, col, size) {
      if (this.debris.length > 46) this.debris.shift(); const s = size || .06 + Math.random() * .16, b = new Body(.6, .003, .004, .003); b.kind = 3; b.sph = [[s, 0, s * .6, .012], [-s, 0, s * .6, .012], [s * .8, .01, -s * .6, .012], [-s * .7, 0, -s * .6, .012]]; b.k = .02; b.rad = s * 1.3; b.size = s; b.col = col; b.t = 0;
      b.px = x; b.py = y; b.pz = z; b.vx = vx; b.vy = vy; b.vz = vz; b.wx = (Math.random() - .5) * 30; b.wy = (Math.random() - .5) * 30; b.wz = (Math.random() - .5) * 30; this.debris.push(b); return b;
    }

    // Suelo y muros vistos desde un cuerpo: linealiza el circuito alrededor de su posición
    // ¿Ha rozado el suelo hace un momento? (el cuerpo va dando botes, así que se mira la última décima)
    down(gr, bike) { const n = this.now - .11; if (bike) return gr.bike.gt > n; for (const p of gr.rider) if (p.gt > n) return true; return false; }
    prep(b) { const T = this.T; T.locate(b.px, b.pz, b.loc); const i = b.loc.i; b.tx = T.rz[i]; b.tz = -T.rx[i]; b.nx = T.rx[i]; b.nz = T.rz[i]; b.s0 = b.loc.s; b.d0 = b.loc.d; b.gs = (T.height(b.s0 + 1, b.d0) - T.height(b.s0 - 1, b.d0)) / 2; b.gd = (T.height(b.s0, b.d0 + .5) - T.height(b.s0, b.d0 - .5)); b.cx = b.px; b.cz = b.pz; b.sf = T.surface(b.s0, b.d0); b.wR = T.wallR[i]; b.wR2 = T.BR[i]; b.wL = T.BL[i]; b.bump = b.sf === 'gravel' ? .1 : b.sf === 'grass' ? .035 : 0; }

    ground(b, dt, wet) {
      const T = this.T, isBike = b.kind === 1, mf = SURF[b.sf][b.kind === 2 ? 0 : 1] * (b.sf === 'asphalt' || b.sf === 'kerb' || b.sf === 'paint' ? lerp(1, .55, wet) : b.sf === 'grass' ? lerp(1, .6, wet) : 1);
      const up = isBike ? rot(b.q, 0, 1, 0, A0)[1] : 0, upright = isBike && up > .55; let axx = 0, axz = 0; if (upright) { rot(b.q, 1, 0, 0, A1); axx = A1[0]; axz = A1[2]; }
      for (const sp of b.sph) {
        rot(b.q, sp[0], sp[1], sp[2], R0); let x = b.px + R0[0], y = b.py + R0[1], z = b.pz + R0[2]; const r = sp[3];
        const dx = x - b.cx, dz = z - b.cz, s = b.s0 + dx * b.tx + dz * b.tz, d = b.d0 + dx * b.nx + dz * b.nz;
        // muro / airfence
        for (let side = 1; side >= -1; side -= 2) {
          const lim = side > 0 ? b.wR : b.wL, pen = d * side + r - lim; if (pen > 0 && Math.abs(b.d0) < lim + 3) {
            const hG = b.gh ?? b.py - .3; if (y - hG < 3.6) {
              const nx = -b.nx * side, nz = -b.nz * side, rx = R0[0], ry = R0[1], rz = R0[2], w = wInv(b, nx, 0, nz, rx, ry, rz), give = side > 0 && b.wR < b.wR2 ? .1 : .34;   // hormigón o airfence: cuánto se hunde
              // La protección absorbe: frena lo que entra según se comprime y solo devuelve un empujón suave
              rot(b.oq, sp[0], sp[1], sp[2], R1); const sm = (x - b.ox - R1[0]) * nx + (z - b.oz - R1[2]) * nz, vin = Math.max(0, -sm / dt), c = depen(pen, sm, dt, clamp(pen / give, .06, 1), Math.min(.5, pen * 2)), l = c / w; push(b, nx * l, 0, nz * l, rx, ry, rz); this.fric(b, sp, .5, c, nx, 0, nz, 0, 0, 0); b.wall = 1; b.hitN = Math.max(b.hitN || 0, vin); x = b.px + R0[0]; y = b.py + R0[1]; z = b.pz + R0[2];
            }
          }
        }
        let h = T.height(s, d); if (b.bump) h += (noise2(x * 1.7, z * 1.7) - .5) * b.bump * 2; b.gh = h;
        const pen = h + r - y; if (pen > 0) {
          rot(b.q, sp[0], sp[1], sp[2], R0); const rx = R0[0], ry = R0[1] - r, rz = R0[2], w = wInv(b, 0, 1, 0, rx, ry, rz), vn = b.vy + b.wz * rx - b.wx * rz, gr = clamp((b.vx * b.tx + b.vz * b.tz) * b.gs + (b.vx * b.nx + b.vz * b.nz) * b.gd, -9, 9), sm = y - b.oy - rot(b.oq, sp[0], sp[1], sp[2], R1)[1] - Math.max(0, gr) * dt, c = depen(pen, sm, dt, 1, 1.1), l = c / w;   // cuesta arriba el suelo sale al encuentro del cuerpo
          if (vn < -1.2) { b.rest = Math.max(b.rest || 0, -vn); b.rs = sp; }
          push(b, 0, l, 0, rx, ry, rz);
          let mu = sp[4] === 1 && !upright ? mf * 1.7 : mf; const roll = upright && sp[4] === 1;
          if (b.sf === 'grass') { const c = T.gnd && T.gnd.get(b.s0, b.d0); if (c) mu *= 1 - c.m * lerp(.12, .35, wet); } else if (b.sf !== 'gravel') { const p = wet > .35 ? T.puddle(b.s0, b.d0) : 0, c = T.gnd && T.gnd.get(b.s0, b.d0); mu *= (1 - .3 * p) * (c ? 1 - .5 * c.o : 1); }   // en barro, charco o aceite se resbala más
          if (b.sf === 'gravel') mu *= (this.sand ? 1.12 : 1) + Math.min(.5, pen * 8) + Math.min(.35, b.spd * .012);   // cuanto más rápido entra, más se hunde y más frena
          this.fric(b, sp, mu, c, 0, 1, 0, roll ? axx : 0, 0, roll ? axz : 0); b.onG = 1; b.gt = this.now; b.cn = (b.cn || 0) + 1;
          if (this.fx && c > 0 && Math.random() < .06) this.fx.contact(b, sp, x, h, z, s, d);
        }
      }
    }
    // Rozamiento posicional: anula el desplazamiento tangencial hasta el cono mu * normal
    fric(b, sp, mu, cn, nx, ny, nz, ax, ay, az) {
      rot(b.q, sp[0], sp[1], sp[2], R0); rot(b.oq, sp[0], sp[1], sp[2], R1); const r = sp[3];
      let dx = b.px + R0[0] - b.ox - R1[0], dy = b.py + R0[1] - b.oy - R1[1], dz = b.pz + R0[2] - b.oz - R1[2]; const k = dx * nx + dy * ny + dz * nz; dx -= k * nx; dy -= k * ny; dz -= k * nz;
      if (ax || az) { const p = dx * ax + dz * az; const lx = dx - ax * p, lz = dz - az * p; dx = ax * p * 1 + lx * .03; dz = az * p + lz * .03; dy = 0; mu = Math.max(mu, 1.1); }   // la rueda rueda hacia delante pero no de lado
      const t = Math.hypot(dx, dy, dz); if (t < 1e-7) return; const c = Math.min(t, mu * cn), tx = -dx / t, ty = -dy / t, tz = -dz / t, rx = R0[0] - nx * r, ry = R0[1] - ny * r, rz = R0[2] - nz * r, l = c / wInv(b, tx, ty, tz, rx, ry, rz); push(b, tx * l, ty * l, tz * l, rx, ry, rz);
    }

    joint(j, dt) {
      const { b0, b1 } = j;
      // orientación
      if (j.hinge) {
        rot(b0.q, 1, 0, 0, A0); rot(b1.q, 1, 0, 0, A1); angCorr(b0, b1, A0[1] * A1[2] - A0[2] * A1[1], A0[2] * A1[0] - A0[0] * A1[2], A0[0] * A1[1] - A0[1] * A1[0], .5);
        rot(b0.q, 1, 0, 0, A0); rot(b0.q, 0, 1, 0, R0); rot(b1.q, 0, 1, 0, R1); const cx = R0[1] * R1[2] - R0[2] * R1[1], cy = R0[2] * R1[0] - R0[0] * R1[2], cz = R0[0] * R1[1] - R0[1] * R1[0], a = Math.atan2(cx * A0[0] + cy * A0[1] + cz * A0[2], R0[0] * R1[0] + R0[1] * R1[1] + R0[2] * R1[2]);
        const lo = j.ax, hi = j.lim, e = a < lo ? a - lo : a > hi ? a - hi : 0; if (e) angCorr(b0, b1, A0[0] * e, A0[1] * e, A0[2] * e, .6);
      } else {
        const n = j.ax; rot(b0.q, n[0], n[1], n[2], R0); const up = n[1] > .5 ? 1 : -1; rot(b1.q, 0, up, 0, R1); const ln = Math.hypot(n[0], n[1], n[2]); const c = (R0[0] * R1[0] + R0[1] * R1[1] + R0[2] * R1[2]) / ln, a = Math.acos(clamp(c, -1, 1));
        if (a > j.lim) { const cx = R0[1] * R1[2] - R0[2] * R1[1], cy = R0[2] * R1[0] - R0[0] * R1[2], cz = R0[0] * R1[1] - R0[1] * R1[0], l = Math.hypot(cx, cy, cz) || 1, e = (a - j.lim) / l; angCorr(b0, b1, cx * e, cy * e, cz * e, .6); }
        // torsión alrededor del hueso: sin este tope la cabeza, los pies o la cadera podían quedar del revés
        const q = b0.q, p = b1.q, ty = q[3] * p[1] + q[0] * p[2] - q[1] * p[3] - q[2] * p[0], tw = q[3] * p[3] + q[0] * p[0] + q[1] * p[1] + q[2] * p[2]; if (ty * ty + tw * tw > .1) { let w = 2 * Math.atan2(ty, tw); if (w > Math.PI) w -= 2 * Math.PI; else if (w < -Math.PI) w += 2 * Math.PI; if (j.tl === undefined) j.tl = Math.max(j.tw, Math.abs(w)); const e = w > j.tl ? w - j.tl : w < -j.tl ? w + j.tl : 0; if (e) { rot(p, 0, 1, 0, A1); angCorr(b0, b1, A1[0] * e, A1[1] * e, A1[2] * e, .35); } }
      }
      // posición: ancla común
      rot(b0.q, j.a0[0], j.a0[1], j.a0[2], R0); rot(b1.q, j.a1[0], j.a1[1], j.a1[2], R1); const dx = b1.px + R1[0] - b0.px - R0[0], dy = b1.py + R1[1] - b0.py - R0[1], dz = b1.pz + R1[2] - b0.pz - R0[2], L = Math.hypot(dx, dy, dz); if (L < 1e-6) return;
      const nx = dx / L, ny = dy / L, nz = dz / L, r0x = R0[0], r0y = R0[1], r0z = R0[2], r1x = R1[0], r1y = R1[1], r1z = R1[2], l = L / (wInv(b0, nx, ny, nz, r0x, r0y, r0z) + wInv(b1, nx, ny, nz, r1x, r1y, r1z)); push(b0, nx * l, ny * l, nz * l, r0x, r0y, r0z); push(b1, -nx * l, -ny * l, -nz * l, r1x, r1y, r1z);
    }
    pair(a, b, dt) {                                             // esfera contra esfera entre cuerpos distintos
      for (const s0 of a.sph) {
        rot(a.q, s0[0], s0[1], s0[2], R0); let x0 = a.px + R0[0], y0 = a.py + R0[1], z0 = a.pz + R0[2]; if (Math.hypot(x0 - b.px, y0 - b.py, z0 - b.pz) > b.rad + s0[3] + .1) continue;
        for (const s1 of b.sph) {
          rot(b.q, s1[0], s1[1], s1[2], R1); let dx = x0 - b.px - R1[0], dy = y0 - b.py - R1[1], dz = z0 - b.pz - R1[2]; const L = Math.hypot(dx, dy, dz), extra = a.kind === 1 || b.kind === 1 ? .05 : 0, pen = s0[3] + s1[3] + extra - L; if (pen <= 0 || L < 1e-5) continue; dx /= L; dy /= L; dz /= L;
          // lo que se han acercado de verdad en este paso, contando las correcciones ya hechas: así el empuje no se suma varias veces
          rot(a.oq, s0[0], s0[1], s0[2], A0); rot(b.oq, s1[0], s1[1], s1[2], A1); const sm = ((x0 - a.ox - A0[0] - b.px - R1[0] + b.ox + A1[0]) * dx + (y0 - a.oy - A0[1] - b.py - R1[1] + b.oy + A1[1]) * dy + (z0 - a.oz - A0[2] - b.pz - R1[2] + b.oz + A1[2]) * dz);
          const c = depen(pen, sm, dt, 1, Math.min(.9, pen * 6)), r0 = [R0[0] - dx * s0[3], R0[1] - dy * s0[3], R0[2] - dz * s0[3]], r1 = [R1[0] + dx * s1[3], R1[1] + dy * s1[3], R1[2] + dz * s1[3]], l = c / (wInv(a, dx, dy, dz, ...r0) + wInv(b, dx, dy, dz, ...r1)); push(a, dx * l, dy * l, dz * l, ...r0); push(b, -dx * l, -dy * l, -dz * l, ...r1); rot(a.q, s0[0], s0[1], s0[2], R0); x0 = a.px + R0[0]; y0 = a.py + R0[1]; z0 = a.pz + R0[2];
        }
      }
    }

    step(dtF) {
      this.now += dtF; const wet = this.W.wet, act = []; for (const gr of this.groups) { gr.t += dtF; if (gr.t > .02) gr.airbag = Math.min(1, gr.airbag + dtF * 12); if (!gr.asleep) { act.push(gr.bike, ...gr.rider); for (const w of gr.wheels) act.push(w); for (const j of gr.joints) if (j.tl > j.tw) j.tl = Math.max(j.tw, j.tl - dtF * 3); } else gr.riderRest = (gr.riderRest || 0) + dtF; }   // dormido también cuenta como quieto
      for (const b of this.debris) { b.t += dtF; if (!b.still) act.push(b); }
      if (!act.length) return;
      for (const b of act) { this.prep(b); b.spd = b.speed; b.pvx = b.vx; b.pvy = b.vy; b.pvz = b.vz; }
      // parejas candidatas (moto-piloto, piloto-piloto de otro grupo, motos)
      const prs = []; for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) { const a = act[i], b = act[j]; if (a.kind === 3 || b.kind === 3) continue; if (a.kind === 2 && b.kind === 2 && a.grp === b.grp) continue; if (a.grp && a.grp === b.grp && (a.grp.t < a.grp.noHit || a.kind === b.kind)) continue; const r = a.rad + b.rad + .4; if (Math.abs(a.px - b.px) < r && Math.abs(a.pz - b.pz) < r && Math.abs(a.py - b.py) < r) prs.push(a, b); }
      for (const gr of this.groups) if (!gr.asleep && gr.t > .35 && gr.rider.length) for (const [a, b] of SELF) prs.push(gr.parts[a], gr.parts[b]);
      const N = 12, dt = dtF / N; const fz = this.groups.filter(q => !q.asleep);
      for (let it = 0; it < N; it++) {
        for (const b of act) {
          b.ox = b.px; b.oy = b.py; b.oz = b.pz; const q = b.q, o = b.oq; o[0] = q[0]; o[1] = q[1]; o[2] = q[2]; o[3] = q[3];
          const sp = Math.hypot(b.vx, b.vy, b.vz), k = 1 - Math.min(.5, b.k * sp * dt); b.vx *= k; b.vy = b.vy * k - g * dt; b.vz *= k; const wd = 1 - (b.kind === 2 ? .9 : .25) * dt; b.wx *= wd; b.wy *= wd; b.wz *= wd;
          b.px += b.vx * dt; b.py += b.vy * dt; b.pz += b.vz * dt; spin(b, b.wx * dt, b.wy * dt, b.wz * dt); b.onG = 0; b.rest = 0;
        }
        for (const gr of fz) for (const j of gr.joints) this.joint(j, dt);
        for (let k = 0; k < prs.length; k += 2) this.pair(prs[k], prs[k + 1], dt);
        for (const m of this.movers) for (const b of act) if (b.kind !== 3) this.mover(b, m, dt);
        for (const b of act) this.ground(b, dt, wet);
        for (const b of act) {
          let q = b.q, o = b.oq, dx = q[0] * o[3] - q[3] * o[0] - q[1] * o[2] + q[2] * o[1], dy = q[1] * o[3] - q[3] * o[1] - q[2] * o[0] + q[0] * o[2], dz = q[2] * o[3] - q[3] * o[2] - q[0] * o[1] + q[1] * o[0], dw = q[3] * o[3] + q[0] * o[0] + q[1] * o[1] + q[2] * o[2]; const s = (dw < 0 ? -2 : 2) / dt;
          b.vx = (b.px - b.ox) / dt; b.vy = (b.py - b.oy) / dt; b.vz = (b.pz - b.oz) / dt; b.wx = dx * s; b.wy = dy * s; b.wz = dz * s;
          const wl = Math.hypot(b.wx, b.wy, b.wz), wm = b.kind === 1 ? 26 : 38; if (wl > wm) { const e = wm / wl; b.wx *= e; b.wy *= e; b.wz *= e; }
          // rebote: neumáticos y carenado devuelven parte del golpe
          if (b.rest > 1.6) { const e = b.kind === 1 ? (b.rs[4] === 1 ? .42 : .2) : b.kind === 3 ? .35 : .12; if (b.vy < b.rest * e) b.vy += (b.rest * e - Math.max(b.vy, 0)) * (b.kind === 1 ? .55 : 1); b.hitN = Math.max(b.hitN || 0, b.rest); }
        }
        // músculos: amortiguan las articulaciones y tienden a una postura encogida
        for (const gr of fz) { const kd = Math.min(.5, 7 * dt); for (const j of gr.joints) { const a = j.b0, b = j.b1, dx = b.wx - a.wx, dy = b.wy - a.wy, dz = b.wz - a.wz, f = a.im / (a.im + b.im) * kd; b.wx -= dx * (kd - f); b.wy -= dy * (kd - f); b.wz -= dz * (kd - f); a.wx += dx * f; a.wy += dy * f; a.wz += dz * f; } }
      }
      // ---- telemetría, roturas y reposo ----
      for (const gr of fz) {
        if (gr.t > .05) for (let k = 5; k < 18; k++) { const o = gr.parts[k]; if (o && o.pvx !== undefined) { const z = Math.hypot(o.vx - o.pvx, o.vy - o.pvy, o.vz - o.pvz); if (z > gr.hit[k]) gr.hit[k] = z; } } const t = gr.parts[P.torso], h = gr.parts[P.head], b = gr.bike, dv = Math.hypot(t.vx - t.pvx, t.vy - t.pvy + g * dtF, t.vz - t.pvz), G1 = dv / dtF / g; gr.gNow = G1; if (gr.t > .05) gr.peakG = Math.max(gr.peakG, Math.min(90, G1)); gr.maxH = Math.max(gr.maxH, t.py - (t.gh ?? t.py)); gr.dist = Math.hypot(t.px - gr.x0, t.pz - gr.z0); { const pv = gr.parts[P.pelvis], s = t.onG ? t : pv.onG ? pv : null; if (s) { const m = Math.hypot(s.vx, s.vz) * dtF; gr.slide += m; gr.sk[s.sf === 'gravel' || s.sf === 'grass' ? s.sf : 'asphalt'] += m; } }
        gr.tumble += Math.hypot(t.wx, t.wz) * dtF / (2 * Math.PI);
        const bh = Math.hypot(b.vx - b.pvx, b.vy - b.pvy, b.vz - b.pvz); gr.bikeHit = bh; { // golpes en ejes de la moto y metros arrastrados por cada lado: con esto se decide qué piezas se rompen
          const m = gr.dm; if (bh > 1.4) { rotInv(b.q, b.vx - b.pvx, b.vy - b.pvy, b.vz - b.pvz, R0); m.front = Math.max(m.front, -R0[2]) ; m.rear = Math.max(m.rear, R0[2]); m.side = Math.max(m.side, Math.abs(R0[0])); m.top = Math.max(m.top, -R0[1]); if (b.wall) m.wall = Math.max(m.wall, bh); }
          rot(b.q, 1, 0, 0, R0); if (b.onG && Math.abs(R0[1]) > .5) { const st = Math.hypot(b.vx, b.vz) * dtF; m.slide[R0[1] < 0 ? 0 : 1] += st; if (b.sf === 'gravel') m.gravel += st; } m.roll += Math.hypot(b.wx, b.wz) * dtF / (2 * Math.PI); b.wall = 0;
        }
        if (bh > 3.2 && gr.brk < 26) { const n = Math.min(6, 1 + Math.floor(bh * .5)); for (let k = 0; k < n; k++) { gr.brk++; this.shard(b.px + (Math.random() - .5) * .8, b.py + .1, b.pz + (Math.random() - .5) * .8, b.vx * .8 + (Math.random() - .5) * 6, Math.abs(b.vy) * .3 + 1 + Math.random() * 3.5, b.vz * .8 + (Math.random() - .5) * 6, k % 3 ? gr.owner : -1); } }
        if (this.fx && (bh > 2.5 || dv > 3)) this.fx.impact(b, bh, dv, gr);
        if (bh > 14.5 && gr.dm.front > 13 && !gr.wheels.length) this.breakWheel(gr);
        gr.spinF = (gr.spinF || 0); const e = Math.max(t.speed, h.speed, b.speed) + Math.hypot(b.wx, b.wy, b.wz) * .3; gr.rest = e < .55 ? gr.rest + dtF : 0; if (gr.rest > .7 || gr.t > 26) gr.asleep = true;
        gr.riderRest = Math.max(t.speed, h.speed) < .7 ? (gr.riderRest || 0) + dtF : 0;
      }
      for (const b of this.debris) if (b.speed < .25 && b.t > .6) { b.stc = (b.stc || 0) + dtF; if (b.stc > .4) b.still = true; }
    }
    breakWheel(gr) {                                             // la rueda delantera se arranca
      const r = gr.rel.find(q => q[0] === P.wheelF), b = gr.bike, w = new Body(9, .22, .38, .22); w.kind = 4; w.k = .002; w.rad = .32; w.part = P.wheelF; w.grp = gr; w.ix = 1 / .38; w.iy = 1 / .22; w.iz = 1 / .22; w.sph = []; for (let k = 0; k < 10; k++) { const a = k / 10 * 2 * Math.PI; w.sph.push([0, Math.sin(a) * .245, Math.cos(a) * .245, .055, 1]); }
      const o = [0, 0, 0]; rot(b.q, ...r[1], o); w.px = b.px + o[0]; w.py = b.py + o[1] + .05; w.pz = b.pz + o[2]; G.Q.mul(b.q, r[2], w.q); w.vx = b.vx + (Math.random() - .5) * 3; w.vy = Math.max(0, b.vy) + 1.2 + Math.random() * 2.2; w.vz = b.vz + (Math.random() - .5) * 3; w.wx = b.wx; w.wy = b.wy; w.wz = b.wz; gr.wheels.push(w); gr.rel = gr.rel.filter(q => q !== r); gr.parts[P.wheelF] = w; gr.bike.sph = BS.slice(8);
    }
    // Moto en marcha que alcanza un cuerpo o una moto caída. Apunta quién atropella a quién y con qué fuerza
    mover(b, m, dt) {
      const dx0 = b.px - m.x, dz0 = b.pz - m.z; if (dx0 * dx0 + dz0 * dz0 > 6 || b.grp.owner === m.id) return;
      for (const [o, h, r] of HULL) { const cx = m.x + m.fx * o + m.lx * h, cz = m.z + m.fz * o + m.lz * h, cy = m.y + h * m.ly; let dx = b.px - cx, dy = b.py - cy, dz = b.pz - cz; const L = Math.hypot(dx, dy, dz) || 1, pen = r + (b.kind === 1 ? .22 : .09) - L; if (pen > 0) { dx /= L; dy /= L; dz /= L; const rv = Math.max(0, (m.vx - b.vx) * dx + (m.vz - b.vz) * dz), c = Math.min(pen, dt * (2 + rv * .55)); b.px += dx * c; b.py += Math.max(0, dy) * c * .5; b.pz += dz * c; if (b.kind === 1) m.hb = Math.max(m.hb, rv); else if (b.kind === 2) { m.hr = Math.max(m.hr, rv); const g = b.grp; if (!g.run || rv > g.run.v) g.run = { v: rv, by: m.id, p: b.part, t: g.t }; } m.o = b.grp.owner; } }
    }
    // Escribe las 18 piezas en el búfer de dibujo
    write(gr, out, off) {
      const b = gr.bike, o = [0, 0, 0], q = [0, 0, 0, 1]; for (const [pt, r, qr] of gr.rel) { rot(b.q, r[0], r[1], r[2], o); G.Q.mul(b.q, qr, q); const k = off + pt * 7; out[k] = b.px + o[0]; out[k + 1] = b.py + o[1]; out[k + 2] = b.pz + o[2]; out[k + 3] = q[0]; out[k + 4] = q[1]; out[k + 5] = q[2]; out[k + 6] = q[3]; }
      for (const w of gr.wheels) w.write(out, off + w.part * 7); for (const r of gr.rider) r.write(out, off + r.part * 7);
    }
  };
}
