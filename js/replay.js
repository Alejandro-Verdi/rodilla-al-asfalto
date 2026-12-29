// Repeticiones: graba los últimos segundos con la suciedad y los daños de cada momento, los monta con varias cámaras y guarda las mejores jugadas.
{
  const { clamp, lerp, smooth, damp, mod, wrapPi } = G; const TH = THREE, W = G.MAXR * G.STRIDE, AX = 7, DB = 36, DW = 9, TORSO = G.PART.torso * 7, $ = s => document.querySelector(s);
  const CAM = { tv: 'Televisión', suelo: 'A ras de suelo', dron: 'Dron', atras: 'Desde atrás', libre: 'Libre' }, ORD = ['tv', 'suelo', 'dron', 'atras', 'libre'], RATE = [1, .5, .25, .1];
  // Montaje automático: c cámara, a-b segundos respecto al momento clave, x velocidad
  const CUT = {
    caida: [{ c: 'tv', a: -3.2, b: 3.4, x: 1 }, { c: 'suelo', a: -.15, b: 2, x: .24 }, { c: 'atras', a: -1.2, b: 2.4, x: .5 }, { c: 'dron', a: -1.6, b: 6, x: .8 }],
    pase: [{ c: 'dron', a: -3, b: 1.6, x: 1 }, { c: 'atras', a: -1.8, b: 1.4, x: .4 }], meta: [{ c: 'tv', a: -3.5, b: 1.5, x: 1 }, { c: 'suelo', a: -.7, b: .8, x: .25 }]
  };
  const I = { play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>' };
  const mk = K => ({ n: 0, t: -1, K, f: new Float32Array(K * W), tm: new Float64Array(K), ax: new Uint8Array(K * G.MAXR * AX), db: new Float32Array(K * DB * DW), dn: new Uint8Array(K), ev: [] });
  G.Rep = {
    recNew(q) { this.rec = mk(q > 1 ? 780 : q > 0 ? 600 : 420); this.clips = []; this.clipQ = []; this.crClip = null; this.clipM = q > 0 ? 5 : 3; },
    record(R) {
      const r = this.rec; if (R.t - r.t < 1 / 30) return; r.t = R.t; const k = r.n % r.K, A = k * G.MAXR * AX; r.f.set(R.poses, k * W); r.tm[k] = R.t; r.n++; const nr = R.riders.length;
      R.riders.forEach((q, i) => { const a = A + i * AX, D = i ? q.dmg : R.bike.damage; r.ax[a] = q.state === 'away' || q.state === 'out' ? 0 : q.state === 'crash' ? 2 : 1; r.ax[a + 1] = Math.round(clamp(q.dirt || 0, 0, 1) * 200); r.ax[a + 2] = Math.max(0, G.DSF.indexOf(q.dsf)); r.ax[a + 6] = Math.round((q.wt || 0) * 200); r.ax[a + 3] = D ? Math.round(D.fairing * 20) : 0; r.ax[a + 4] = D ? (D.wing > .3 ? 1 : 0) + (D.wing > .62 ? 2 : 0) : 0; r.ax[a + 5] = Math.round((q.grp && (q.state === 'crash' || q.state === 'stand') ? q.grp.airbag : 0) * 200); }); R.staff.forEach((s, i) => { r.ax[A + (nr + i) * AX] = s.st === 'off' ? 0 : 1; });
      const L = R.crash.debris, n = r.dn[k] = Math.min(DB, L.length); for (let i = 0; i < n; i++) { const b = L[L.length - n + i], o = (k * DB + i) * DW, q = b.q || [b.qx, b.qy, b.qz, b.qw]; r.db[o] = b.px; r.db[o + 1] = b.py; r.db[o + 2] = b.pz; r.db[o + 3] = q[0]; r.db[o + 4] = q[1]; r.db[o + 5] = q[2]; r.db[o + 6] = q[3]; r.db[o + 7] = b.size; r.db[o + 8] = b.col; }
      while (r.ev.length && r.ev[0].t < R.t - 30) r.ev.shift(); for (let i = this.clipQ.length - 1; i >= 0; i--) if (this.clipQ[i].t1 < R.t) this.keep(this.clipQ.splice(i, 1)[0]);
    },
    recEv(k, v, x, y, z) { if (this.rp || this.attract || !this.rec || k !== 'hit' || v < 3) return; this.rec.ev.push({ t: this.race.t, v, x, y, z }); },
    // Apunta una jugada para guardarla unos segundos después. pr: interés; i: piloto al que se sigue
    mark(kind, title, pr, i = 0, own = 0) {
      const t = this.race.t, Q = this.clipQ, o = Q.find(c => Math.abs(c.tc - t) < 3.2); if (o) { if (pr > o.pr) Object.assign(o, { kind, title, pr, i, own: own || o.own, tc: own || !o.own ? t : o.tc, t0: t - 4, t1: t + (kind === 'caida' ? 6 : 2.4) }); return; } if (Q.length < 4) Q.push({ kind, title, pr, i, own, tc: t, t0: t - 4, t1: t + (kind === 'caida' ? 6 : 2.4), lap: clamp(this.race.you.lap + 1, 1, this.race.laps) });
    },
    keep(c) {
      const r = this.rec, L = this.clips; if (L.length >= this.clipM) { let m = L[0]; for (const x of L) if (x.pr < m.pr) m = x; if (m.pr >= c.pr && !c.own) return; L.splice(L.indexOf(m), 1); }
      const n0 = Math.max(0, r.n - r.K), F = []; for (let i = n0; i < r.n; i++) { const t = r.tm[i % r.K]; if (t >= c.t0 && t <= c.t1 + .05) F.push(i % r.K); } if (F.length < 40) return; const s = mk(F.length); F.forEach((k, j) => { s.f.set(r.f.subarray(k * W, k * W + W), j * W); s.tm[j] = r.tm[k]; s.ax.set(r.ax.subarray(k * G.MAXR * AX, (k + 1) * G.MAXR * AX), j * G.MAXR * AX); s.db.set(r.db.subarray(k * DB * DW, (k + 1) * DB * DW), j * DB * DW); s.dn[j] = r.dn[k]; }); s.n = F.length; s.ev = r.ev.filter(e => e.t >= c.t0 && e.t <= c.t1); c.r = s; if (c.own) this.crClip = c; L.push(c); L.sort((a, b) => a.tc - b.tc);
    },
    // Al terminar la sesión se guardan las jugadas que estaban a medias
    flushClips() { for (const c of this.clipQ.splice(0)) this.keep(c); },

    // ---- reproducción ----
    replay(what) {
      const R = this.race, r = this.rec; let L; if (what === 'best') { this.flushClips(); L = this.clips.map(c => ({ ...c })); } else if (what === 'last') { const t1 = r.tm[(r.n - 1) % r.K]; L = [{ r, kind: 'libre', title: 'Últimos segundos', tc: t1 - 3, t0: r.tm[r.n > r.K ? r.n % r.K : 0], t1, i: 0 }]; } else if (this.crClip && Math.abs(this.crClip.tc - this.crTime) < .1) L = [{ ...this.crClip, i: 0 }]; else L = [{ r, kind: 'caida', title: 'Tu caída', tc: this.crTime, t0: this.crTime - 3.4, t1: this.crTime + 6.5, i: 0 }];
      L = L.filter(c => c.r && c.r.n > 30); if (!L.length) return false; this.rpFrom = this.state; if (this.state === 'pause') { this.state = 'race'; this.ui.clear(); this.audio.hush(false); } this.ui.hideCrash(); $('#hud').hidden = true; $('#touch').hidden = true; $('#ui').hidden = true; this.repUi(); $('#rep').hidden = false; this.rp = { L, k: -1, p: new Float32Array(R.poses.length), pv: new Float32Array(R.poses.length), vis: new Uint8Array(G.MAXR), ap: [], deb: [], an: .6, el: .35, zo: 5.5, x: 0, y: 0, z: 0, rate: 1 }; this.repNext(1); return true;
    },
    repNext(d) {
      const a = this.rp, k = a.k + d; if (k >= a.L.length || k < 0) { if (d > 0) a.stop = true; return; } a.k = k; const c = a.c = a.L[k], r = a.r = c.r, n0 = Math.max(0, r.n - r.K); a.lo = r.tm[n0 % r.K]; a.hi = r.tm[(r.n - 1) % r.K]; a.t0 = Math.max(a.lo, c.t0); a.t1 = Math.min(a.hi, c.t1); a.i = c.i; a.segs = (CUT[c.kind] || [{ c: 'atras', a: -99, b: 99, x: 1 }]).map(s => ({ ...s, a: clamp(c.tc + s.a, a.t0, a.t1), b: clamp(c.tc + s.b, a.t0, a.t1) })).filter(s => s.b - s.a > .25); a.sg = -1; a.auto = true; a.pause = false; a.t = a.t0; this.repSeg(); this.repTx();
    },
    repSeg() { const a = this.rp, s = a.segs[++a.sg]; if (!s) return false; a.cam = s.c; a.rate = s.x; a.t = s.a; a.end = s.b; a.set = null; a.first = 1; a.hit = null; this.repTx(); return true; },
    // Postura de todos en el instante t
    repAt(r, t, p) {
      const n = Math.min(r.n, r.K), n0 = r.n - n; let lo = n0, hi = r.n - 2; if (hi < lo) hi = lo; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (r.tm[m % r.K] <= t) lo = m; else hi = m - 1; } const A = lo % r.K, B = Math.min(lo + 1, r.n - 1) % r.K, k = clamp((t - r.tm[A]) / Math.max(1e-4, r.tm[B] - r.tm[A]), 0, 1), F = r.f;
      if (p) for (let i = 0; i < W; i += 7) { const x = A * W + i, y = B * W + i, far = Math.abs(F[x] - F[y]) + Math.abs(F[x + 2] - F[y + 2]) > 9 ? 1 : k; for (let c = 0; c < 3; c++) p[i + c] = lerp(F[x + c], F[y + c], far); let dq = 0; for (let c = 3; c < 7; c++) dq += F[x + c] * F[y + c]; const s = dq < 0 ? -1 : 1; let L = 0; for (let c = 3; c < 7; c++) { p[i + c] = lerp(F[x + c], F[y + c] * s, k); L += p[i + c] * p[i + c]; } L = 1 / Math.sqrt(L || 1); for (let c = 3; c < 7; c++) p[i + c] *= L; }
      return k > .5 ? B : A;
    },
    repPos(t, i) { const r = this.rp.r, k = this.repAt(r, t), o = k * W + i * G.STRIDE + TORSO; return [r.f[o], r.f[o + 1], r.f[o + 2]]; },
    replayStep(raw) {
      const a = this.rp, R = this.race; if (a.stop) return this.repEnd(); const d = a.pause || a.drag ? 0 : raw * a.rate, t0 = a.t; a.t += d; const lim = a.auto ? a.end : a.t1; if (a.t >= lim) { if (a.auto) { if (!this.repSeg()) { if (a.k + 1 < a.L.length) this.repNext(1); else { a.auto = false; a.pause = true; a.t = a.t1; this.repTx(); a.wait = 1.2; } } } else { a.t = a.t1; if (!a.pause) { a.pause = true; this.repTx(); } } }
      if (a.wait && (a.wait -= raw) <= 0) { a.wait = 0; if (a.pause && !a.hand) return this.repEnd(); }
      a.pv.set(a.p); const k = this.repAt(a.r, a.t, a.p), A = k * G.MAXR * AX, r = a.r, x = r.ax; if (a.first) { a.pv.set(a.p); a.first = 0; }
      // aspecto de cada piloto en ese momento: limpio antes de caer, sucio después
      for (let i = 0; i < R.riders.length + R.staff.length; i++) { const o = A + i * AX; a.vis[i] = x[o]; if (i >= R.riders.length) continue; const key = (x[o + 1] >> 2) + x[o + 2] * 100 + x[o + 3] * 1000 + x[o + 4] * 1e5 + (x[o + 6] >> 3) * 1e6; this.puff[i] = x[o + 5] / 200; if (a.ap[i] !== key) { a.ap[i] = key; this.fleet.dirt(i, G.dirtCol(R.T.def.theme, G.DSF[x[o + 2]]), x[o + 1] / 200); this.fleet.harm(i, x[o + 3] / 20, !!(x[o + 4] & 1), !!(x[o + 4] & 2)); this.fleet.soak(i, x[o + 6] / 200); } }
      a.deb.length = r.dn[k]; for (let i = 0; i < r.dn[k]; i++) { const o = (k * DB + i) * DW, D = r.db; a.deb[i] = { px: D[o], py: D[o + 1], pz: D[o + 2], q: [D[o + 3], D[o + 4], D[o + 5], D[o + 6]], size: D[o + 7], col: D[o + 8] }; }
      const o = a.i * G.STRIDE + TORSO; a.x = a.p[o]; a.y = a.p[o + 1]; a.z = a.p[o + 2]; const T = R.T, l = a.l || (a.l = { i: -1 }); T.locate(a.x, a.z, l);
      if (d > 0 && d < .1) { const vx = (a.x - a.pv[o]) / d, vz = (a.z - a.pv[o + 2]) / d, v = Math.hypot(vx, vz); if (v < 130) { a.v = damp(a.v ?? v, v, 9, raw); if (v > 2) a.hd = a.hd === undefined ? Math.atan2(vx, vz) : a.hd + wrapPi(Math.atan2(vx, vz) - a.hd) * (1 - Math.exp(-7 * raw)); } for (const e of r.ev) if (e.t > t0 && e.t <= a.t) { this.audio.crash('hit', e.v * (a.rate < .5 ? .8 : 1), e.x, e.y, e.z, this.cam.position); this.fx.hitV = Math.max(this.fx.hitV || 0, e.v); a.hit = { v: e.v, t: 1.6 }; } this.repFx(d); } this.fx.hitV = damp(this.fx.hitV || 0, 0, 5, raw);
      if (a.hit && (a.hit.t -= raw) <= 0) a.hit = null; const U = this.rpU; U.s.value = String(Math.round((a.t - a.t0) / Math.max(.1, a.t1 - a.t0) * 1000)); const kv = Math.round((a.v || 0) * 3.6) + ' km/h' + (a.hit && a.hit.v > 5 ? '  ·  Golpe a ' + Math.round(a.hit.v * 3.6) + ' km/h' : ''); if (U.k !== kv) { U.k = kv; U.d.textContent = kv; }
    },
    // Chispas, polvo y tierra levantados de nuevo en la repetición
    repFx(d) {
      const a = this.rp, R = this.race, T = R.T, l = this.lo3 || (this.lo3 = { i: -1 }), P = a.p, V = a.pv; for (let i = 0; i < R.riders.length; i++) { if (a.vis[i] !== 2) continue; for (const [pt, h, kd] of [[0, .62, 1], [G.PART.torso, .4, 2], [G.PART.pelvis, .35, 2]]) { const o = i * G.STRIDE + pt * 7, vx = (P[o] - V[o]) / d, vz = (P[o + 2] - V[o + 2]) / d, sp = Math.hypot(vx, vz); if (sp < 3 || sp > 110 || Math.random() > d * 26) continue; T.locate(P[o], P[o + 2], l); const g = T.height(l.s, l.d); if (P[o + 1] - g < h) this.fx.contact({ kind: kd, vx, vz, gid: 'r' + i }, sp, P[o], g, P[o + 2], l.s, l.d); } }
    },
    repEnd() {
      const R = this.race; this.rp = null; $('#rep').hidden = true; $('#ui').hidden = false; this.harmS = []; for (const q of R.riders) q.dirtS = q.wtS = -1; this.tv = null; this.ck = ''; this.yaw = undefined; if (this.rpFrom === 'results') { this.state = 'results'; return; } $('#hud').hidden = false; if (this.rpFrom === 'pause') this.pause(); this.last = 0;
    },
    repCam(raw) {
      const a = this.rp, R = this.race, T = R.T, { x, y, z, l } = a; let S = a.set; const s0 = a.c.tc, at = (s, d, h) => { const p = T.at(s), i = p.i, dd = clamp(d, 1 - T.BL[i], T.wallR[i] - 1); return { x: p.x + p.rx * dd, y: T.height(s, dd) + h, z: p.z + p.rz * dd }; };
      if (!S || S.c !== a.cam) {
        const c0 = {}, c1 = {}, p0 = this.repPos(Math.min(s0, a.t1), a.i), p1 = this.repPos(Math.min(s0 + (a.c.kind === 'caida' ? 1.7 : .7), a.t1), a.i); T.locate(p0[0], p0[2], c0); T.locate(p1[0], p1[2], c1); S = a.set = { c: a.cam, tx: x, ty: y, tz: z };
        if (a.cam === 'tv') { const sd = c1.d > 0 ? -1 : 1, b = T.at(c1.s), d = sd * Math.min((sd > 0 ? T.wallR[b.i] : T.BL[b.i]) - 1.2, b.hw + 4); Object.assign(S, at(c1.s + 12, T.pitU(c1.s) >= 0 && sd > 0 ? -d : d, 2.1)); if (this.hidden(S.x, S.z, p1[0], p1[2])) S.y += 2.4; }
        else if (a.cam === 'suelo') { const sd = c1.d > 0 ? -1 : 1; Object.assign(S, at(c1.s + 3.5, c1.d + sd * 3.6, .42)); if (this.hidden(S.x, S.z, p1[0], p1[2])) S.y += 1.6; }
      }
      const e = 1 - Math.exp(-(a.cam === 'suelo' ? 20 : 16) * raw); S.tx += (x - S.tx) * e; S.ty += (y - S.ty) * e; S.tz += (z - S.tz) * e; const sk = Math.min(1, (this.fx.hitV || 0) / 24) * .05, r = () => (Math.random() - .5) * sk; let X = S.x, Y = S.y, Z = S.z, fv = 50, hd = a.hd ?? T.at(l.s).h;
      if (a.cam === 'dron') { S.h = S.h === undefined ? hd : S.h + wrapPi(hd - S.h) * (1 - Math.exp(-1.5 * raw)); X = S.tx - Math.sin(S.h) * 7; Z = S.tz - Math.cos(S.h) * 7; Y = S.ty + 6.2; fv = 46; } else if (a.cam === 'atras') { S.h = S.h === undefined ? hd : S.h + wrapPi(hd - S.h) * (1 - Math.exp(-4 * raw)); X = S.tx - Math.sin(S.h + .22) * 4.6; Z = S.tz - Math.cos(S.h + .22) * 4.6; Y = S.ty + 1.25; fv = 52; } else if (a.cam === 'libre') { const c = Math.cos(a.el) * a.zo; X = S.tx + Math.sin(a.an) * c; Z = S.tz + Math.cos(a.an) * c; Y = S.ty + Math.sin(a.el) * a.zo; if (!a.drag && !a.pause) a.an += raw * .12; } else { const D = Math.hypot(X - x, Y - y, Z - z); fv = clamp(2 * Math.atan((a.cam === 'tv' ? 2.5 : 1.7) / D) * 57.3, a.cam === 'tv' ? 7 : 13, 66); }
      if (a.cam !== 'tv' && a.cam !== 'suelo') { const m = this.lo2 || (this.lo2 = { i: -1 }); T.locate(X, Z, m); const dd = clamp(m.d, .8 - T.BL[m.i], T.wallR[m.i] - .8) - m.d; if (dd && a.cam !== 'dron') { X += T.rx[m.i] * dd; Z += T.rz[m.i] * dd; m.d += dd; } Y = Math.max(Y, T.height(m.s, m.d) + .35); if (a.cam !== 'dron' && this.hidden(X, Z, x, z)) { S.up = damp(S.up || 0, 2.2, 4, raw); } else S.up = damp(S.up || 0, 0, 3, raw); Y += S.up; }
      a.fz = Math.hypot(X - x, Y - y, Z - z); a.dof = { tv: 1, suelo: .8, dron: .35, atras: .55 }[a.cam] || 0; this.look(X, Y, Z, S.tx + r(), S.ty - .05 + r(), S.tz + r(), 0, fv); return l.s;
    },
    // ---- mandos ----
    repUi() {
      if (this.rpU) return; const e = $('#rep'); e.innerHTML = `<div class="rp-h"><b>Repetición</b><span id="rp-n"></span></div><div id="rp-d"></div><div class="rp-b"><button data-r="play" aria-label="Parar o seguir"></button><button data-r="x" aria-label="Velocidad"></button><input id="rp-s" type="range" min="0" max="1000" step="1" aria-label="Momento de la repetición"><button data-r="cam" aria-label="Cambiar de cámara"></button><button data-r="next">Siguiente</button><button data-r="end">Cerrar</button></div>`; this.rpU = { s: $('#rp-s'), d: $('#rp-d'), n: $('#rp-n') };
      e.addEventListener('click', ev => { const b = ev.target.closest('[data-r]'); if (!b || !this.rp) return; const a = this.rp, k = b.dataset.r; a.hand = true; this.audio.click(); if (k === 'end') a.stop = true; else if (k === 'next') { a.hand = false; this.repNext(1); } else if (k === 'play') { if (a.pause && a.t >= a.t1 - .02) { a.t = a.t0; a.first = 1; } a.pause = !a.pause; if (a.auto && a.pause === false && a.t >= a.end) a.auto = false; } else if (k === 'x') { a.auto = false; a.rate = RATE[(RATE.findIndex(v => Math.abs(v - a.rate) < .06) + 1) % RATE.length]; } else if (k === 'cam') { a.auto = false; a.cam = ORD[(ORD.indexOf(a.cam) + 1) % ORD.length]; a.set = null; } this.repTx(); });
      this.rpU.s.addEventListener('input', () => { const a = this.rp; if (!a) return; a.hand = true; a.auto = false; a.pause = true; a.t = lerp(a.t0, a.t1, this.rpU.s.value / 1000); a.first = 1; this.repTx(); });
      // arrastrar gira la cámara libre y pellizcar acerca
      const g = $('#gl'), pt = new Map(); g.addEventListener('pointerdown', ev => { if (!this.rp) return; pt.set(ev.pointerId, G.px(ev)); }); const up = ev => { pt.delete(ev.pointerId); if (this.rp) this.rp.drag = false; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
      addEventListener('pointermove', ev => { const a = this.rp, p = pt.get(ev.pointerId); if (!a || !p) return; const [EX, EY] = G.px(ev), dx = EX - p[0], dy = EY - p[1]; if (pt.size > 1) { const o = [...pt].find(q => q[0] !== ev.pointerId)[1], d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(EX - o[0], EY - o[1]); a.zo = clamp(a.zo * d0 / Math.max(20, d1), 2.2, 16); p[0] = EX; p[1] = EY; return; } if (a.cam !== 'libre') { if (Math.hypot(dx, dy) < 10) return; const c = this.cam.position; a.an = Math.atan2(c.x - a.x, c.z - a.z); a.zo = clamp(Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z), 3, 9); a.el = .35; a.cam = 'libre'; a.auto = false; a.hand = true; a.set = null; this.repTx(); } a.an -= dx * .008; a.el = clamp(a.el + dy * .006, .04, 1.35); p[0] = EX; p[1] = EY; });
      g.addEventListener('wheel', ev => { if (this.rp && this.rp.cam === 'libre') this.rp.zo = clamp(this.rp.zo * (1 + ev.deltaY * .001), 2.2, 16); }, { passive: true });
    },
    repTx() { const a = this.rp, e = $('#rep'); if (!a) return; const n = v => String(v).replace('.', ','); this.rpU.n.textContent = (a.L.length > 1 ? `${a.k + 1}/${a.L.length} · ` : '') + a.c.title + (a.rate < 1 ? ' · Cámara lenta' : ''); e.querySelector('[data-r=play]').innerHTML = a.pause ? I.play : I.pause; e.querySelector('[data-r=x]').textContent = '×' + n(RATE.reduce((p, v) => Math.abs(v - a.rate) < Math.abs(p - a.rate) ? v : p, 1)); e.querySelector('[data-r=cam]').textContent = CAM[a.cam]; e.querySelector('[data-r=next]').hidden = a.k + 1 >= a.L.length; }
  };
}
