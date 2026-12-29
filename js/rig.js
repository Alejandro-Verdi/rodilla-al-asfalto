// Esqueleto del conjunto moto + piloto: piezas, medidas, postura de pilotaje y cinemática inversa.
// Cada pieza se guarda como 7 números: posición (x, y, z) y orientación (qx, qy, qz, qw).
{
  const { clamp, lerp, smooth } = G;
  const P = G.PART = { chassis: 0, fork: 1, wheelF: 2, swing: 3, wheelR: 4, pelvis: 5, torso: 6, head: 7, uarmL: 8, uarmR: 9, farmL: 10, farmR: 11, thighL: 12, thighR: 13, shinL: 14, shinR: 15, footL: 16, footR: 17 };
  G.NPART = 18; G.STRIDE = 18 * 7;
  // Longitudes (m). Ejes locales: +y hacia la articulación superior, +z al frente, +x izquierda.
  const D = G.DIM = { front: .74, rear: -.70, rf: .30, rr: .32, torso: .50, uarm: .285, farm: .33, thigh: .42, shin: .43, foot: .25, sh: .185, hip: .095, rake: .41 };

  // ---- cuaterniones ----
  const Q = G.Q = {
    mul(a, b, o) { const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b; o[0] = aw * bx + ax * bw + ay * bz - az * by; o[1] = aw * by - ax * bz + ay * bw + az * bx; o[2] = aw * bz + ax * by - ay * bx + az * bw; o[3] = aw * bw - ax * bx - ay * by - az * bz; return o; },
    axis(x, y, z, a) { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; },
    rot(q, x, y, z, o) { const qx = q[0], qy = q[1], qz = q[2], qw = q[3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); o[0] = x + qw * tx + qy * tz - qz * ty; o[1] = y + qw * ty + qz * tx - qx * tz; o[2] = z + qw * tz + qx * ty - qy * tx; return o; },
    // base ortonormal (columnas x, y, z) -> cuaternión
    basis(xx, xy, xz, yx, yy, yz, zx, zy, zz) {
      const t = xx + yy + zz; let s, o;
      if (t > 0) { s = Math.sqrt(t + 1) * 2; o = [(yz - zy) / s, (zx - xz) / s, (xy - yx) / s, s / 4]; }
      else if (xx > yy && xx > zz) { s = Math.sqrt(1 + xx - yy - zz) * 2; o = [s / 4, (yx + xy) / s, (zx + xz) / s, (yz - zy) / s]; }
      else if (yy > zz) { s = Math.sqrt(1 + yy - xx - zz) * 2; o = [(yx + xy) / s, s / 4, (zy + yz) / s, (zx - xz) / s]; }
      else { s = Math.sqrt(1 + zz - xx - yy) * 2; o = [(zx + xz) / s, (zy + yz) / s, s / 4, (xy - yx) / s]; }
      return o;
    },
    slerp(a, ai, b, bi, t, o, oi) { let d = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3], s = d < 0 ? -1 : 1, x = lerp(a[ai], s * b[bi], t), y = lerp(a[ai + 1], s * b[bi + 1], t), z = lerp(a[ai + 2], s * b[bi + 2], t), w = lerp(a[ai + 3], s * b[bi + 3], t), l = 1 / (Math.hypot(x, y, z, w) || 1); o[oi] = x * l; o[oi + 1] = y * l; o[oi + 2] = z * l; o[oi + 3] = w * l; }
  };
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Orientación con +y según "up" y +z lo más cercano posible a "fwd"
  const look = (up, fwd) => { const y = norm([...up]); let x = cross(y, fwd); if (Math.hypot(...x) < 1e-4) x = cross(y, [0.01, .3, 1]); norm(x); const z = cross(x, y); return Q.basis(x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2]); };

  let W = null, WO = 0; const bp = [0, 0, 0]; let bq = [0, 0, 0, 1]; const t3 = [0, 0, 0], t4 = [0, 0, 0, 1];
  const put = (i, x, y, z, q) => { const o = WO + i * 7; Q.rot(bq, x, y, z, t3); W[o] = bp[0] + t3[0]; W[o + 1] = bp[1] + t3[1]; W[o + 2] = bp[2] + t3[2]; Q.mul(bq, q, t4); W[o + 3] = t4[0]; W[o + 4] = t4[1]; W[o + 5] = t4[2]; W[o + 6] = t4[3]; };
  // Segmento entre dos puntos: a = extremo superior, b = inferior
  const seg = (i, a, b, fwd) => put(i, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, look([a[0] - b[0], a[1] - b[1], a[2] - b[2]], fwd));
  const ik = (a, b, l1, l2, pole) => {                           // articulación intermedia
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; let L = Math.hypot(...d); const mx = (l1 + l2) * .995; if (L > mx) { const k = mx / L; b[0] = a[0] + d[0] * k; b[1] = a[1] + d[1] * k; b[2] = a[2] + d[2] * k; L = mx; } norm(d);
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), k = pole[0] * d[0] + pole[1] * d[1] + pole[2] * d[2], n = norm([pole[0] - d[0] * k, pole[1] - d[1] * k, pole[2] - d[2] * k]);
    return [a[0] + d[0] * x + n[0] * h, a[1] + d[1] * x + n[1] * h, a[2] + d[2] * x + n[2] * h];
  };

  // Postura de pilotaje. p: { x,y,z,psi,phi,th,steer,sf,sr,slope,hang,tuck,brake,wf,wr,look }
  G.ridePose = (p, out, off = 0) => {
    W = out; WO = off;
    const phi = p.phi, lift = .078 * (1 - Math.cos(phi)), yaw = Q.axis(0, 1, 0, p.psi), pit = Q.axis(1, 0, 0, -Math.atan(p.slope || 0)), rol = Q.axis(0, 0, 1, phi), q1 = Q.mul(yaw, pit, [0, 0, 0, 1]), q2 = Q.mul(q1, rol, [0, 0, 0, 1]);
    bq = q2; bp[0] = p.x; bp[1] = p.y + lift; bp[2] = p.z;
    if (p.th) {                                                  // giro alrededor de la rueda que sigue en el suelo
      const pz = p.th > 0 ? D.rear : D.front, th = Q.axis(1, 0, 0, -p.th), q3 = Q.mul(q2, th, [0, 0, 0, 1]), a = [0, 0, 0], b = [0, 0, 0]; Q.rot(q2, 0, 0, pz, a); Q.rot(q3, 0, 0, pz, b); bp[0] += a[0] - b[0]; bp[1] += a[1] - b[1]; bp[2] += a[2] - b[2]; bq = q3;
    }
    const sf = (p.sf || 0) * .075, sr = (p.sr || 0) * .055, I = [0, 0, 0, 1];
    // el chasis baja y cabecea con las suspensiones
    const cp = Math.atan((sr - sf) / 1.44), cy = -(sf * .49 + sr * .51), cq = Q.axis(1, 0, 0, -cp);
    put(P.chassis, 0, cy, 0, cq);
    const save = bq; const wq = (a, st) => { const s = st ? Q.mul(Q.axis(0, Math.cos(D.rake), -Math.sin(D.rake), -p.steer), Q.axis(1, 0, 0, a), [0, 0, 0, 1]) : Q.axis(1, 0, 0, a); return s; };
    const stq = Q.axis(0, Math.cos(D.rake), -Math.sin(D.rake), -(p.steer || 0));
    // horquilla: origen en la tija; la rueda gira con ella
    const hx = [0, 0, 0], hy = .86, hz = .44; Q.rot(stq, 0, D.rf - hy, D.front - hz, hx);
    put(P.fork, 0, hy + cy, hz, stq); put(P.wheelF, hx[0], hy + hx[1] - sf * .25, hz + hx[2], wq(p.wf || 0, true));
    const sa = Math.atan2(.02 - sr * .6, .52); put(P.swing, 0, .40 + cy * .5, -.19, Q.axis(1, 0, 0, sa * .6)); put(P.wheelR, 0, D.rr, D.rear, wq(p.wr || 0, false));

    const hgt = v => { Q.rot(bq, v[0], v[1], v[2], t3); return bp[1] + t3[1] - p.y + t3[2] * 0 - (p.slope || 0) * (t3[0] * Math.sin(p.psi) + t3[2] * Math.cos(p.psi)); };
    // ---- piloto ----
    const h = clamp(p.hang || 0, -1, 1), ah = Math.abs(h), tk = p.tuck || 0, br = p.brake || 0, s = h > 0 ? -1 : 1;     // s: lado interior en x local
    const pel = [s * ah * .165, .945 + cy - ah * .05 + br * .015, -.42 - tk * .05 + br * .06];
    let ap = lerp(.62, .16, tk); ap = lerp(ap, .86, br * (1 - ah * .6)); ap = lerp(ap, .40, ah);
    const td = norm([s * ah * .27, Math.sin(ap), Math.cos(ap)]), tb = [pel[0], pel[1] + .05, pel[2] + .05], nk = [tb[0] + td[0] * D.torso, tb[1] + td[1] * D.torso, tb[2] + td[2] * D.torso];
    const latT = norm([1, -s * ah * .34 * 1, -s * ah * .30]); // hombro interior más bajo y adelantado
    const bk = cross(td, latT); const tq = Q.basis(...((x, y, z) => [...x, ...y, ...z])(norm(cross(td, norm([-bk[0], -bk[1], -bk[2]]))), td, norm([-bk[0], -bk[1], -bk[2]])));
    const pd = norm([s * ah * .15, Math.sin(ap * .6 + .55), Math.cos(ap * .6 + .55)]); put(P.pelvis, pel[0], pel[1], pel[2], look(pd, [s * -ah * .3, -1, .6]));
    put(P.torso, (tb[0] + nk[0]) / 2, (tb[1] + nk[1]) / 2, (tb[2] + nk[2]) / 2, tq);
    const ax = [0, 0, 0]; Q.rot(tq, 1, 0, 0, ax);
    const hd = [nk[0] + s * ah * .05 + td[0] * .06, nk[1] + .115 - ah * .01 + br * .02, nk[2] + .10 + tk * .02 - br * .03];
    // la cabeza se mantiene más vertical que la moto y mira hacia el vértice
    const lk = p.look ?? h * .5, hr = clamp(-phi * .42, -.5, .5), hq = Q.mul(Q.mul(Q.axis(0, 1, 0, -lk * .75), Q.axis(0, 0, 1, hr), [0, 0, 0, 1]), Q.axis(1, 0, 0, tk * -.05 + .06), [0, 0, 0, 1]); put(P.head, hd[0], hd[1], hd[2], hq);
    for (const e of [1, -1]) {                                   // e = 1 izquierda, -1 derecha
      const inn = e === s ? ah : 0, outr = e === s ? 0 : ah;
      const sh = [nk[0] - td[0] * .055 + ax[0] * D.sh * e, nk[1] - td[1] * .055 + ax[1] * D.sh * e, nk[2] - td[2] * .055 + ax[2] * D.sh * e];
      const g = [0, 0, 0]; Q.rot(stq, .315 * e, .015, -.045, g); const hand = [g[0], hy + cy + g[1], hz + g[2]]; if (e === 1 && p.wave) { const w = p.wave, a = [sh[0] + .22 + (p.waveS || 0) * .12, sh[1] + .5, sh[2] + .06]; for (let c = 0; c < 3; c++) hand[c] += (a[c] - hand[c]) * w; }   // saluda con la izquierda
      let el; for (let w = 0; ; w += .35) { el = ik(sh, hand, D.uarm, D.farm - .04, [e * (.9 + inn * .3 - outr * .5 - inn * w), -.45 - inn * .5 + outr * .3 + inn * w, -.15]); if (inn < .3 || w > 1.7 || hgt(el) > .07) break; }
      seg(e > 0 ? P.uarmL : P.uarmR, sh, el, [0, .3, 1]);
      const fd = norm([hand[0] - el[0], hand[1] - el[1], hand[2] - el[2]]), hb = [el[0] + fd[0] * D.farm, el[1] + fd[1] * D.farm, el[2] + fd[2] * D.farm]; seg(e > 0 ? P.farmL : P.farmR, el, hb, [0, 1, .3]);
      const hp = [pel[0] + e * D.hip, pel[1] - .03, pel[2] + .02], an = [e * (.19 + inn * .02), .475 + cy, -.44 + inn * .02];
      const lg = p.leg && Math.sign(p.leg) === e ? Math.abs(p.leg) : 0, ft = e === 1 ? p.foot || 0 : 0, mv = Math.max(lg, ft);
      if (mv) { const a = lg >= ft ? [e * .47, .27, .12] : [e * .33, .115, -.30]; for (let c = 0; c < 3; c++) an[c] += (a[c] - an[c]) * mv; }   // pierna fuera al frenar, pie en el suelo en la parrilla
      let kn; for (let w = 1.6; ; w -= .2) { kn = ik(hp, an, D.thigh, D.shin - .02, [e * (.30 + inn * w - outr * .12 + lg * .5) + (e !== s ? -outr * .1 * e : 0), .12 - inn * .10, 1 - inn * .45]); if (inn < .3 || w <= 0 || hgt(kn) > .085) break; }   // la rodilla roza el suelo sin atravesarlo
      seg(e > 0 ? P.thighL : P.thighR, hp, kn, [e * .2, 1, .4]); seg(e > 0 ? P.shinL : P.shinR, kn, an, [e * inn * .5, .3, 1]);
      const toe = norm([e * inn * .35, -.12 - inn * .15, 1]); put(e > 0 ? P.footL : P.footR, an[0] + toe[0] * .055, an[1] - .055 + toe[1] * .05, an[2] + toe[2] * .055, look([-toe[1] * 0 + e * inn * .1, 1, .12], toe));
    }
    bq = save;
  };

  // De pie en la sala. s: 0 en jarras, 1 brazos cruzados, 2 casco bajo el brazo, 3 saludo, 4 puño en alto. Devuelve dónde va el casco suelto.
  G.idlePose = (x, y, z, psi, t, s, out, off = 0) => {
    W = out; WO = off; bq = Q.axis(0, 1, 0, psi); bp[0] = x; bp[1] = y; bp[2] = z; const br = Math.sin(t * 1.5) * .5 + .5, sw = Math.sin(t * .42) * .022, hy = .925 + br * .003 - (s === 10 ? Math.abs(Math.sin(t * 4.6)) * .03 : 0), lx = Math.sin(t * .31) * .16 + Math.sin(t * .83) * .05, dn = s === 10 ? Math.sin(t * 4.6) : 0, px = sw + .018 + dn * .035, leanT = -sw * .8 - dn * .05;
    const pel = [px, hy, -.01], tb = [px, hy + .06, -.005], ap = 1.535, td = norm([leanT, Math.sin(ap), Math.cos(ap)]), nk = [tb[0] + td[0] * D.torso, tb[1] + td[1] * D.torso + br * .004, tb[2] + td[2] * D.torso];
    put(P.pelvis, ...pel, look([sw * .6, 1, .02], [.06, 0, 1])); const tq = look(td, [lx * .25, -td[2], td[1]]); put(P.torso, (tb[0] + nk[0]) / 2, (tb[1] + nk[1]) / 2, (tb[2] + nk[2]) / 2, tq);
    const hq = Q.mul(Q.axis(0, 1, 0, lx), Q.axis(1, 0, 0, .02 + Math.sin(t * .57) * .02), [0, 0, 0, 1]), H = [nk[0] + leanT * .1, nk[1] + .17, nk[2] + .035]; put(P.head, ...H, hq); let free = null;
    for (const e of [1, -1]) {                                   // e = 1 izquierda
      const sh = [nk[0] + e * D.sh, nk[1] - .055, nk[2] - .015]; let hand, pole;
      if (s === 5) { hand = [px + e * (.03 + .09 * Math.max(0, Math.sin(t * 9))), nk[1] - .15, nk[2] + .29]; pole = [e * .8, -.75, .1]; }
      else if (s === 6) { hand = e < 0 ? [px - .125, nk[1] + .225, nk[2] + .13] : [px + .215, hy - .12, .01]; pole = e < 0 ? [-1, .05, .1] : [.35, -.1, -1]; }
      else if (s === 7) { hand = [sh[0] + e * .22, sh[1] + .47 + Math.sin(t * 6 + e) * .015, sh[2] + .06]; pole = [e * .8, -.1, .25]; }
      else if (s === 8 && e < 0) { hand = [sh[0] + .12, sh[1] + .03 + br * .01, sh[2] + .54]; pole = [-.7, -.7, 0]; }
      else if (s === 9) { const k = Math.max(0, Math.sin(t * 2.2)) * .05; hand = [sh[0] + e * (.17 - k), sh[1] + .27 - k * .5, sh[2] + .03]; pole = [e, -.02, .05]; }
      else if (s === 10) { const f = t * 4.6 + (e > 0 ? 0 : Math.PI); hand = [sh[0] + e * .16 + Math.sin(f) * .05, sh[1] - .12 + Math.sin(f) * .16, sh[2] + .27]; pole = [e * .8, -.6, -.1]; }
      else if (s === 11) { hand = [px + e * .1, nk[1] + .305, nk[2] - .01]; pole = [e, .15, -.05]; }
      else if (s === 12) { hand = [px + e * .035, nk[1] + .44, nk[2] + .04]; pole = [e, .1, .1]; }
      else if (s === 1) { hand = e > 0 ? [px - .1, nk[1] - .235 + br * .004, nk[2] + .2] : [px + .11, nk[1] - .2 + br * .004, nk[2] + .235]; pole = [e * .8, -.75, .12]; }
      else if (s === 2 && e > 0) { hand = [px + .3, hy + .075, .15]; pole = [.75, -.25, -.7]; free = [px + .335, hy + .185, .085]; }
      else if (s === 3 && e < 0) { hand = [sh[0] - .17 + Math.sin(t * 5.2) * .05 * (Math.sin(t * .5) > -.2 ? 1 : .15), sh[1] + .4, sh[2] + .13]; pole = [-.8, -.35, .1]; }
      else if (s === 4 && e < 0) { hand = [sh[0] - .07, sh[1] + .53 + Math.max(0, Math.sin(t * 3)) * .02, sh[2] + .05]; pole = [-.7, -.1, .3]; }
      else if (s === 0 || e > 0 && s > 2) { hand = [px + e * .165, hy + .045, .075]; pole = [e, .02, -.42]; } else { hand = [px + e * .27, hy - .13, .05]; pole = [e * .45, -.1, -1]; }
      const el = ik(sh, hand, D.uarm, D.farm - .04, pole); seg(e > 0 ? P.uarmL : P.uarmR, sh, el, [0, 0, 1]); const fd = norm([hand[0] - el[0], hand[1] - el[1], hand[2] - el[2]]); seg(e > 0 ? P.farmL : P.farmR, el, [el[0] + fd[0] * D.farm, el[1] + fd[1] * D.farm, el[2] + fd[2] * D.farm], [0, .3, 1]);
      const hp = [pel[0] + e * D.hip, hy - .03, pel[2]], an = [e * (e > 0 ? .2 : .13), .11, e > 0 ? .06 : -.04], kn = ik(hp, an, D.thigh, D.shin - .02, [e * .22, 0, 1]); seg(e > 0 ? P.thighL : P.thighR, hp, kn, [e * .15, 0, 1]); seg(e > 0 ? P.shinL : P.shinR, kn, an, [e * .2, 0, 1]); put(e > 0 ? P.footL : P.footR, an[0] + e * .012, an[1] - .055, an[2] + .055, look([0, 1, 0], [e * (e > 0 ? .42 : .22), 0, 1]));
    }
    const o = off, w = (v, o2) => { Q.rot(bq, v[0], v[1], v[2], t3); return [bp[0] + t3[0], bp[1] + t3[1], bp[2] + t3[2]]; }; return { free: free && w(free), q: bq.slice() };
  };

  // De pie / caminando / agachado (crouch 0..1); fase de paso
  // X (opcional): { hands: [izquierda, derecha] en el mundo, leg: [lado, tobillo local], limp: cojera 0-1, run: carrera 0-1 }
  const loc = (w, o) => { Q.rot([-bq[0], -bq[1], -bq[2], bq[3]], w[0] - bp[0], w[1] - bp[1], w[2] - bp[2], o); return o; };
  G.standPose = (x, y, z, psi, walk, crouch, arms, out, off = 0, X = null) => {
    W = out; WO = off; bq = Q.axis(0, 1, 0, psi); bp[0] = x; bp[1] = y; bp[2] = z;
    const c = crouch, rn = X && X.run || 0, li = X && X.limp || 0, sw = Math.sin(walk), hy = lerp(.93, .5, c) + Math.abs(Math.cos(walk)) * lerp(.02, .05, rn) * (walk ? 1 : 0) - rn * .035 - li * .03 * Math.max(0, sw), pel = [0, hy, -c * .12];
    const ap = lerp(1.52, .75, c) - rn * .2 - li * .1, td = norm([0, Math.sin(ap), Math.cos(ap)]), tb = [0, hy + .06, pel[2]], nk = [0, tb[1] + td[1] * D.torso, tb[2] + td[2] * D.torso];
    put(P.pelvis, ...pel, look([0, 1, c * .3], [0, 0, 1])); put(P.torso, (tb[0] + nk[0]) / 2, (tb[1] + nk[1]) / 2, (tb[2] + nk[2]) / 2, look(td, [0, -td[2], td[1]])); put(P.head, 0, nk[1] + .15, nk[2] + .03, look([0, 1, -.1 + arms * .2], [0, 0, 1]));
    for (const e of [1, -1]) {
      const sh = [e * D.sh, nk[1] - .05, nk[2] - .02], ph = sw * e, a = arms;
      const hand = X && X.hands ? loc(X.hands[e > 0 ? 0 : 1], [0, 0, 0]) : [e * lerp(lerp(.27, .15, a), .17, rn), lerp(lerp(hy - .02, hy + .2 - ph * .1, rn), nk[1] + .12, a), nk[2] + .08 + rn * .16 - ph * lerp(.22, .3, rn) + a * .08]; const el = ik(sh, hand, D.uarm, D.farm - .04, [e * .5, -.2, -1]); seg(e > 0 ? P.uarmL : P.uarmR, sh, el, [0, 0, 1]); const fd = norm([hand[0] - el[0], hand[1] - el[1], hand[2] - el[2]]); seg(e > 0 ? P.farmL : P.farmR, el, [el[0] + fd[0] * D.farm, el[1] + fd[1] * D.farm, el[2] + fd[2] * D.farm], [0, 0, 1]);
      const hp = [e * D.hip, hy - .03, pel[2]], st = lerp(.3, .46, rn) * (1 - li * .35 * (e > 0 ? 1 : .4)), an = X && X.leg && X.leg[0] === e ? [...X.leg[1]] : [e * .12, .11 + Math.max(0, Math.cos(walk) * e) * (walk ? lerp(.1, .24, rn) : 0), ph * st + c * .05 - rn * .06]; const kn = ik(hp, an, D.thigh, D.shin - .02, [e * (X && X.leg && X.leg[0] === e ? .9 : .1), 0, 1]); seg(e > 0 ? P.thighL : P.thighR, hp, kn, [0, 0, 1]); seg(e > 0 ? P.shinL : P.shinR, kn, an, [0, 0, 1]); put(e > 0 ? P.footL : P.footR, an[0], an[1] - .055, an[2] + .055, look([0, 1, 0], [e * .12, 0, 1]));
    }
  };
  // A gatas (k = 0) o con una rodilla en el suelo y el tronco levantado (k = 1): pasos intermedios al levantarse tras una caída. nod: sacude la cabeza
  G.kneelPose = (x, y, z, psi, k, nod, out, off = 0) => {
    W = out; WO = off; bq = Q.axis(0, 1, 0, psi); bp[0] = x; bp[1] = y; bp[2] = z;
    const hy = lerp(.5, .54, k), ap = lerp(.2, 1.22, k), pel = [0, hy, -.02 - k * .1], tb = [0, hy + .05, pel[2] + .03], td = [0, Math.sin(ap), Math.cos(ap)], nk = [0, tb[1] + td[1] * D.torso, tb[2] + td[2] * D.torso]; put(P.pelvis, ...pel, look([0, Math.sin(lerp(.35, 1.3, k)), Math.cos(lerp(.35, 1.3, k))], [0, -1, .3])); put(P.torso, 0, (tb[1] + nk[1]) / 2, (tb[2] + nk[2]) / 2, look(td, [0, -td[2], td[1]]));
    const ha = lerp(.75, .15, k); put(P.head, 0, nk[1] + lerp(.05, .15, k), nk[2] + lerp(.15, .05, k), look([Math.sin(nod) * .16, Math.cos(ha), Math.sin(ha) * lerp(1, .5, k)], [0, -Math.sin(ha), Math.cos(ha)]));
    for (const e of [1, -1]) {
      const sh = [e * D.sh, nk[1] - td[1] * .055, nk[2] - td[2] * .055], hand = e > 0 && k > 0 ? [lerp(.2, .13, k), lerp(.06, .56, k), lerp(sh[2] + .06, .24, k)] : [e * lerp(.2, .24, k), lerp(.06, .1, k * .4), sh[2] + .06 - k * .02], el = ik(sh, hand, D.uarm, D.farm - .04, [e * .7, -.1, -.6]); seg(e > 0 ? P.uarmL : P.uarmR, sh, el, [0, .2, 1]); const fd = norm([hand[0] - el[0], hand[1] - el[1], hand[2] - el[2]]); seg(e > 0 ? P.farmL : P.farmR, el, [el[0] + fd[0] * D.farm, el[1] + fd[1] * D.farm, el[2] + fd[2] * D.farm], [0, .3, 1]);
      const hp = [e * D.hip, hy - .03, pel[2]], up = e > 0 ? k : 0, an = [e * .12, lerp(.075, .11, up), lerp(-.4, .24, up) - (e > 0 ? 0 : k * .06)], kn = ik(hp, an, D.thigh, D.shin - .02, [e * .1, lerp(-.5, .4, up), 1]); seg(e > 0 ? P.thighL : P.thighR, hp, kn, [0, up ? .6 : -.4, 1]); seg(e > 0 ? P.shinL : P.shinR, kn, an, [0, lerp(-1, 0, up), lerp(.1, 1, up)]); put(e > 0 ? P.footL : P.footR, an[0], an[1] - lerp(.01, .055, up), an[2] + lerp(-.05, .055, up), look([0, lerp(.25, 1, up), lerp(-1, 0, up)], [0, lerp(-1, 0, up), lerp(-.25, 1, up)]));
    }
  };
}
