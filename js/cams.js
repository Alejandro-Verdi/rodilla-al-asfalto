// Cámaras. En carrera se juega siempre desde atrás. Las de televisión son para el menú y las repeticiones.
{
  const { clamp, lerp, smooth, damp, mod, wrapPi, noise2 } = G; const TH = THREE, TORSO = G.PART.torso * 7, $ = s => document.querySelector(s);
  G.Cams = {
    look(px, py, pz, tx, ty, tz, roll, fov) { const c = this.cam; c.position.set(px, py, pz); c.up.set(0, 1, 0); c.lookAt(tx, ty, tz); if (roll) c.rotateZ(-roll); if (Math.abs(c.fov - fov) > .01) c.fov = fov; },
    tvCam(x, y, z, s, dt, side) {
      const T = this.race.T, t = this.tv; let d = t ? s - t.s : 1e9; if (d > T.len / 2) d -= T.len; if (d < -T.len / 2) d += T.len; if (!t || d > 55 || d < -230) { const s1 = s + 95 + Math.random() * 60, cn = T.cornerAt(s1), p = T.at(s1), sd = side || (T.pitU(s1) >= 0 ? -1 : cn ? -cn.dir * (Math.random() < .75 ? 1 : -1) : Math.random() < .5 ? 1 : -1), B = sd > 0 ? T.wallR[p.i] : T.BL[p.i], o = sd * Math.min(B - 1.2, p.hw + 3 + Math.random() * 7); this.tv = { s: s1, x: p.x + p.rx * o, y: T.height(s1, o) + 1.4 + Math.random() * 3.6, z: p.z + p.rz * o, tx: x, ty: y, tz: z }; }
      const v = this.tv; v.tx = damp(v.tx, x, 14, dt); v.ty = damp(v.ty, y, 14, dt); v.tz = damp(v.tz, z, 14, dt); const D = Math.hypot(v.x - x, v.y - y, v.z - z); this.look(v.x, v.y, v.z, v.tx, v.ty, v.tz, 0, clamp(2 * Math.atan(3.6 / D) * 57.3, 6, 52));
    },
    // Desde atrás. o: { v, s, d, ax, sh, orb, back }
    chase(p, o, dt) {
      const yaw = this.yaw = this.yaw === undefined ? p.psi : p.psi + wrapPi(this.yaw - p.psi) * Math.exp(-9 * dt), v = o.v, T = this.race.T, a = yaw - p.phi * .1 + (o.orb || 0) + (o.back ? Math.PI : 0); this.cax = damp(this.cax || 0, o.ax || 0, 5, dt);
      const O = this.S.opt, dist = 4.15 * O.cd + clamp(this.cax * .035, -.42, .42), h = 1.52 * O.ch * (.6 + .4 * O.cd) + clamp(-this.cax * .012, 0, .14), fx = Math.sin(a), fz = Math.cos(a), lx = -Math.cos(p.psi) * Math.sin(p.phi) * .55, lz = Math.sin(p.psi) * Math.sin(p.phi) * .55; const X = p.x - fx * dist + lx * .7, Z = p.z - fz * dist + lz * .7; const gy = T.height(o.s - dist, o.d); this.hy = this.hy === undefined || Math.abs(this.hy - p.y) > 3 ? p.y : damp(this.hy, p.y, 12, dt); const Y = Math.max(this.hy + h - (p.slope || 0) * dist * .75, gy + .5); const n = this.T0 * 23, sh = ((.004 + .02 * Math.pow(v / 95, 2)) + (o.sh || 0) * .05) * O.shk; const sx = (noise2(n, 1) - .5) * sh, sy = (noise2(n, 9) - .5) * sh; const L = 7.5;
      this.look(X, Y, Z, p.x + fx * L + lx + sx * 9, this.hy + .72 + (p.slope || 0) * L + sy * 9, p.z + fz * L + lz, p.phi * .42 * O.roll * 2, (54 + 17 * O.vf * smooth(15, 95, v)) * O.fov);
    },
    camera(dt, raw) {
      const R = this.race, y = R.you, T = R.T, c = this.cam; let tx = 0, ty = 0, fs = y.s, key = '';
      if (this.rp && !this.rp.l) this.replayStep(0);   // recién abierta: todavía no hay ningún momento cargado
      if (this.rp) fs = this.repCam(raw);
      else if (this.state === 'results' && this.pod) { this.podT += dt; const s = this.podS, a = T.at(s - 7.2), o = Math.sin(this.podT * .16) * 1.6; const p = T.at(s); this.look(a.x + a.rx * o, a.y + 1.75, a.z + a.rz * o, p.x, p.y + 1.55, p.z, 0, 56); tx = -.31; fs = s; if (Math.random() < .6) this.fx.add(2, p.x + (Math.random() - .5) * 7, p.y + 4.6, p.z + (Math.random() - .5) * 5, (Math.random() - .5), -.4, (Math.random() - .5), 5, .035, .035, 1, ...[[.8, .02, .04], [1, 1, 1], [1, .7, .05]][(Math.random() * 3) | 0], .35, .4); }
      else if (this.attract) {
        const at = this.at || (this.at = { k: 0, t: 0 }); at.t -= dt; let q = R.riders[at.i || 1]; if (!q || q.state !== 'ride' || at.t < 0) { const L = R.order.filter(x => x.state === 'ride'); q = L[Math.floor(Math.random() * Math.min(7, L.length))] || R.riders[1]; at.i = q.i; at.k = (at.k + 1) % 4; at.t = [13, 7, 11, 7][at.k]; this.tv = null; this.yaw = undefined; } const p = q.pp; fs = q.s;
        if (at.k % 2 === 0) this.tvCam(p.x, p.y + .7, p.z, q.s, dt); else this.chase(p, { v: q.v, s: q.s, d: q.d, ax: q.ax, orb: at.k === 1 ? 2.6 - Math.cos(at.t * .3) * .3 : 0 }, dt); if (this.ui.screen === 'menu') tx = .22;
      } else if (this.spect) { const sp = this.spect, q = R.riders[sp.i], p = q.pp, o = { v: q.v, s: q.s, d: q.d, ax: q.ax }; fs = q.s; key = 's' + sp.i; if (sp.i !== this.spI) { this.spI = sp.i; this.yaw = undefined; } this.chase(p, o, dt * sp.x); }
      else if ((y.state === 'crash' || y.state === 'stand') && y.grp) {
        const o = TORSO, P = R.poses, ok = isFinite(P[o] + P[o + 1] + P[o + 2]), x = ok ? P[o] : y.pp.x, yy = ok ? P[o + 1] : y.pp.y + .5, z = ok ? P[o + 2] : y.pp.z, g = y.grp, b = g.bike, go = y.go && y.go.b ? y.go : null; this.fx.hitV = damp(this.fx.hitV || 0, 0, 5, raw);
        {
          let A = this.crA; if (!A) A = this.crA = { a: y.pp.psi + Math.PI + (Math.random() < .5 ? .6 : -.6), x, y: yy, z, r: 4.2, cx: c.position.x, cy: c.position.y, cz: c.position.z, k: 0 }, this.lo2 = { i: -1 }; A.x = damp(A.x, x, 26, raw); A.y = damp(A.y, yy, 14, raw); A.z = damp(A.z, z, 26, raw); if (go) { const w = go.st === 3 ? go.ps : go.st ? go.b.psi - .7 * go.b.sg : y.spsi; A.a += wrapPi(w + Math.PI - A.a) * (1 - Math.exp(-(go.st === 3 ? 3 : 1.6) * raw)); } else A.a += raw * .12;
          A.k = Math.min(1, A.k + raw * 1.5); const bd = go ? 0 : Math.hypot(b.px - x, b.pz - z); A.r = damp(A.r, clamp((go ? 3.9 : 4.4) + bd * .16, 3.9, 8.5), 2, raw); let X = A.x + Math.sin(A.a) * A.r, Z = A.z + Math.cos(A.a) * A.r, l = this.lo2 || (this.lo2 = { i: -1 }); T.locate(X, Z, l); { const i = l.i, dd = clamp(l.d, -T.BL[i] + .9, T.wallR[i] - .9) - l.d; if (dd) { X += T.rx[i] * dd; Z += T.rz[i] * dd; l.d += dd; } }
          const gy = T.height(l.s, l.d); A.up = damp(A.up || 0, this.hidden(X, Z, x, z) ? 1 : 0, 5, raw); let Y = Math.max(A.y + .9 + A.r * .16, gy + .8) + A.up * 2.6; const far = Math.hypot(X - A.x, Z - A.z); if (far > 10) { X = A.x + (X - A.x) * 10 / far; Z = A.z + (Z - A.z) * 10 / far; } Y = Math.min(Y, Math.max(gy, Math.min(A.y, gy + 4)) + 6); const k = smooth(0, 1, A.k); X = lerp(A.cx, X, k); Y = lerp(A.cy, Y, k); Z = lerp(A.cz, Z, k); const m = go ? 0 : Math.min(.28, .8 / Math.max(.5, bd)), sk = Math.min(1, (this.fx.hitV || 0) / 26) * .1; this.look(X, Y, Z, lerp(A.x, b.px, m) + (Math.random() - .5) * sk, A.y + .05 + (Math.random() - .5) * sk, lerp(A.z, b.pz, m), 0, 50); fs = l.s; key = 'c';
        }
        if (!$('#crash').hidden) tx = .16;
      } else {
        const b = R.bike, p = y.pp, me = y.state !== 'done' && y.state !== 'parked', o = { v: y.v, s: y.s, d: y.d, ax: me ? b.ax : y.ax || 0, back: me && this.back, sh: me ? Math.abs(b.bump || 0) + b.wob * .6 + (b.scrape > .9 ? .3 : 0) : 0 }; if (R.phase === 'grid') { const t = smooth(0, 2.1, R.lightT); o.orb = (1 - t) * 2.7; }
        if (me) this.dnT = 0; else { this.dnT = (this.dnT || 0) + dt; o.orb = smooth(1, 9, this.dnT) * 2.5; }
        key = 'n'; this.chase(p, o, dt); ty = this.H < 460 ? .12 : .06;
      }
      // enlace entre cámaras
      if (key !== this.ck) { const a = this.ck || '', cut = !key || !a || a[0] === 's' || key[0] === 's' || key === 'c' && a[0] === 'n' || !raw; this.ck = key; if (!cut && this.last4) { const L = this.last4, P = R.poses; this.mix = { t: 0, d: .75, x: L.x, y: L.y, z: L.z, q: L.q.clone(), f: L.f }; } else this.mix = null; }
      if (this.mix) { const m = this.mix, P = R.poses, i = TORSO; m.t += raw; const k = smooth(0, m.d, m.t); c.position.set(lerp(P[i] + m.x, c.position.x, k), lerp(P[i + 1] + m.y, c.position.y, k), lerp(P[i + 2] + m.z, c.position.z, k)); c.quaternion.copy(m.q.clone().slerp(c.quaternion, k)); c.fov = lerp(m.f, c.fov, k); if (m.t >= m.d) this.mix = null; }
      if (!this.rp && !this.spect && !this.attract && this.state !== 'results') { const L = this.last4 || (this.last4 = { q: new TH.Quaternion() }), P = R.poses, i = TORSO; L.x = c.position.x - P[i]; L.y = c.position.y - P[i + 1]; L.z = c.position.z - P[i + 2]; L.q.copy(c.quaternion); L.f = c.fov; } else this.last4 = null;
      const Q = c.quaternion, bad = v => !isFinite(v);
      if (bad(c.position.x + c.position.y + c.position.z + Q.x + Q.y + Q.z + Q.w + c.fov)) { const p = y.pp, px = isFinite(p.x) ? p.x : 0, py = isFinite(p.y) ? p.y : 0, pz = isFinite(p.z) ? p.z : 0, h = isFinite(p.psi) ? p.psi : 0; this.look(px - Math.sin(h) * 4.5, py + 1.6, pz - Math.cos(h) * 4.5, px, py + .7, pz, 0, 56); this.crA = this.mix = this.last4 = this.tv = null; this.yaw = this.hy = undefined; this.cax = 0; }
      if (bad(this.shx)) this.shx = 0; if (bad(this.shy)) this.shy = 0;
      this.shx = damp(this.shx, tx, 4, raw || dt); this.shy = damp(this.shy, ty, 4, raw || dt); if (Math.abs(this.shx) + Math.abs(this.shy) > .002) c.setViewOffset(this.W, this.H, -this.shx * this.W, this.shy * this.H, this.W, this.H); else if (c.view && c.view.enabled) c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
      const d = Math.max(.004, dt); this.camV.copy(c.position).sub(this.cp).divideScalar(d); if (!(this.camV.length() <= 130)) this.camV.set(0, 0, 0); this.cp.copy(c.position); this.right.setFromMatrixColumn(c.matrixWorld, 0); const dir = c.getWorldDirection(this.dir || (this.dir = new TH.Vector3())); if (this.rp) this.focus.set(this.rp.x, this.rp.y, this.rp.z); else if (this.attract || this.state === 'results') { const t = this.tv && !(this.state === 'results') ? this.tv : null; if (t) this.focus.set(t.tx, t.ty, t.tz); else this.focus.copy(c.position).addScaledVector(dir, 8); } else this.focus.copy(c.position).addScaledVector(dir, this.q > 1 ? 15 : 11); this.focus.s = fs;
    },
    // ¿Hay un cartel entre la cámara y el piloto?
    hidden(X, Z, x, z) { for (const [ox, oz] of this.world.boards) { const ux = x - X, uz = z - Z, u2 = ux * ux + uz * uz || 1, f = ((ox - X) * ux + (oz - Z) * uz) / u2; if (f > -.3 && f < .95 && Math.hypot(X + ux * f - ox, Z + uz * f - oz) < 1.5) return true; } return false; }
  };
}
