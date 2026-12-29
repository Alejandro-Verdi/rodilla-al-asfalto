// Carrera: parrilla, rivales, clima dinámico, neumáticos, adelantamientos, contactos, boxes y clasificación.
{
  const { clamp, lerp, smooth, damp, mod, wrapPi, noise2, GRAV: g } = G;

  G.DIFF = [
    { id: 'facil', name: 'Novato', pace: [.60, .705], err: .4, as: { tc: 3, abs: true, aw: 1, lean: 1, auto: true, line: 2, brakeHelp: true, steer: .35 }, dmg: .3, text: 'Rivales tranquilos.' },
    { id: 'medio', name: 'Aficionado', pace: [.74, .82], err: .4, as: { tc: 2, abs: true, aw: .8, lean: .7, auto: true, line: 1, brakeHelp: false, steer: .12 }, dmg: .3, text: 'Rivales algo más rápidos.' },
    { id: 'dificil', name: 'Profesional', pace: [.83, .885], err: .4, as: { tc: 1, abs: false, aw: .5, lean: .25, auto: true, line: 0, brakeHelp: false, steer: 0 }, dmg: .3, text: 'Rivales rápidos.' },
    { id: 'leyenda', name: 'Leyenda', pace: [.885, .935], err: .4, as: { tc: 0, abs: false, aw: 0, lean: 0, auto: false, line: 0, brakeHelp: false, steer: 0 }, dmg: .3, text: 'Los rivales más rápidos.' }
  ];
  const RISE = 2.8, LIFT = 1.9, MOUNT = 1.35;                    // segundos para levantarse del suelo, enderezar la moto y subirse
  G.WEATHERS = [
    { id: 'sol', name: 'Soleado' }, { id: 'calor', name: 'Ola de calor' }, { id: 'nubes', name: 'Nublado y frío' }, { id: 'niebla', name: 'Niebla' }, { id: 'viento', name: 'Viento fuerte' }, { id: 'llovizna', name: 'Llovizna' }, { id: 'tormenta', name: 'Tormenta' }, { id: 'cambiante', name: 'Cambiante' }, { id: 'loco', name: 'Muy cambiante' }, { id: 'azar', name: 'Pronóstico real' }
  ];
  // r lluvia, c nubes, w viento, f niebla, a grados de aire y k de asfalto respecto a un día normal
  const SKY = { sol: { r: 0, c: .12, w: .55, f: 0, a: 0, k: 0 }, calor: { r: 0, c: .04, w: .3, f: 0, a: 7, k: 12 }, nubes: { r: 0, c: .75, w: .6, f: 0, a: -9, k: -17 }, niebla: { r: 0, c: .72, w: .12, f: 1, a: -10, k: -18 }, viento: { r: 0, c: .34, w: 2.1, f: 0, a: -3, k: -7 }, llovizna: { r: .42, c: .86, w: .7, f: .16, a: -7, k: -17 }, tormenta: { r: 1, c: 1, w: 1.25, f: .1, a: -8, k: -20 } };
  // hacia dónde suele evolucionar cada cielo
  const NEXT = { sol: [['nubes', 4], ['llovizna', 3], ['tormenta', 2], ['viento', 1.5]], calor: [['tormenta', 5], ['nubes', 3], ['viento', 2]], nubes: [['sol', 3], ['llovizna', 4], ['tormenta', 1.5], ['niebla', 1], ['viento', 1]], niebla: [['nubes', 4], ['sol', 4], ['llovizna', 2]], viento: [['nubes', 4], ['sol', 2.5], ['llovizna', 2], ['tormenta', 2]], llovizna: [['tormenta', 4], ['nubes', 4], ['sol', 3]], tormenta: [['llovizna', 4], ['nubes', 3.5], ['sol', 2.5]] };
  G.SKY = SKY; const DRY = ['sol', 'nubes', 'viento', 'niebla', 'calor'], isW = i => SKY[i].r > 0;

  // ---- Clima: una lista de fases con su hora de llegada; el cielo, la lluvia, el viento y el asfalto van pasando de una a otra ----
  G.Weather = class {
    constructor(def, id, raceT, seed, ch = 0) {
      const r = G.rng(seed || (Math.random() * 1e9) | 0), one = (ls, ok) => { const L = ok ? ls.filter(x => ok(x[0])) : ls; let k = r() * L.reduce((a, x) => a + x[1], 0); for (const x of L) if ((k -= x[1]) <= 0) return x[0]; return L[0][0]; };
      this.id0 = id; this.raceT = raceT; this.seed = r() * 1000; this.t = 0; this.windDir = r() * 6.28; this.flash = 0; this.lineDry = 0; this.gust = 0; this.seen = {};
      let n = ch > 1 ? 1 + (r() * 3 | 0) : ch ? (r() < .42 ? 1 : 0) : 0, now = id, flip = 0;
      if (id === 'azar') { const p = r(); now = p < def.rain ? (r() < .5 ? 'tormenta' : 'llovizna') : p < def.rain + .2 ? 'nubes' : p < def.rain + .26 ? 'niebla' : p < def.rain + .34 ? 'viento' : p < def.rain + .42 && def.airT > 24 ? 'calor' : 'sol'; n = Math.max(n, r() < .3 + def.rain * .6 ? 1 + (r() < .35 ? 1 : 0) : 0); }
      if (id === 'cambiante') { now = r() < .4 ? (r() < .6 ? 'tormenta' : 'llovizna') : r() < .5 ? 'sol' : 'nubes'; n = r() < .3 ? 2 : 1; flip = 1; }
      if (id === 'loco') { now = one([['sol', 3], ['nubes', 3], ['llovizna', 2], ['tormenta', 2], ['viento', 1]]); n = 3 + (r() * 3 | 0); }
      if (!SKY[now]) now = 'sol'; const P = this.ph = [{ t: -1, id: now, k: .85 + r() * .15 }];
      for (let i = 0; i < n; i++) { const wet = isW(now), dry2 = i > 0 && !wet && !isW(P[P.length - 2].id); now = one(NEXT[now], flip || dry2 ? x => isW(x) !== wet : null); P.push({ t: raceT * (.12 + .72 * (i + .5 + (r() - .5) * .6) / n), id: now, k: .75 + r() * .25 }); }
      this.i = 0; const A = SKY[P[0].id]; this.id = P[0].id; this.cloud = A.c; this.fog = A.f; this.wind = A.w * (.75 + r() * .5); this.wk = .75 + r() * .5; this.rain = A.r * .95 * P[0].k; this.wet = A.r > .7 ? .85 : A.r > 0 ? .32 : 0;
      this.a0 = def.airT; this.k0 = def.trackT; this.airT = Math.max(6, def.airT + A.a); this.trackT = Math.max(9, def.trackT + A.k); this.seen[this.id] = 1;
    }
    get K() { return clamp(240 / this.raceT, .4, 2.2); }
    // qué viene después: segundos que faltan (con el margen de error de un parte real) y tipo de cielo
    cast() { const q = this.ph[this.i + 1]; return q ? { in: q.t - this.t, id: q.id, i: this.i + 1, n: this.ph.length - this.i - 1 } : null; }
    // etiqueta para el resultado: cambiante si ha habido seco y agua
    get tag() { const s = Object.keys(this.seen), w = s.filter(isW); return w.length && w.length < s.length ? 'cambiante' : w.includes('tormenta') ? 'tormenta' : w.length ? 'llovizna' : this.id; }
    update(dt) {
      this.t += dt; const k = this.K, P = this.ph; if (P[this.i + 1] && this.t >= P[this.i + 1].t) { this.i++; this.id = P[this.i].id; this.turned = this.id; this.seen[this.id] = 1; }
      const A = SKY[this.id], nx = P[this.i + 1], near = nx ? smooth(26 / k, 4 / k, nx.t - this.t) : 0, B = nx ? SKY[nx.id] : A, dmp = (v, t, c) => damp(v, t, c * k, dt);
      const tg = A.r ? A.r * P[this.i].k * clamp(.78 + .5 * (noise2(this.t * .012, this.seed) - .4), .3, 1) : 0; this.rain = dmp(this.rain, tg, tg > this.rain ? .12 : .09); if (!A.r && this.rain < .012) this.rain = 0;
      this.cloud = dmp(this.cloud, lerp(A.c, Math.max(A.c, B.c), near), .09); this.fog = dmp(this.fog, A.f, .05); this.wind = dmp(this.wind, lerp(A.w, Math.max(A.w, B.w * .8), near) * this.wk, .1);
      this.airT = dmp(this.airT, Math.max(6, this.a0 + A.a), .02); this.trackT = dmp(this.trackT, Math.max(9, this.k0 + A.k - this.rain * 3), this.rain > .1 ? .045 : .014);
      const eq = A.r && A.r < .6 ? .5 : 1; if (this.rain > .04) this.wet = this.wet > eq ? dmp(this.wet, eq, .02) : Math.min(eq, this.wet + this.rain * .018 * k * dt); else this.wet = Math.max(0, this.wet - .0062 * k * dt * (1 + (1 - this.cloud)) * (1 + .35 * Math.min(1, this.wind * .5)) * clamp(this.trackT / 28, .6, 1.5));
      this.lineDry = clamp(this.lineDry + (this.rain > .08 ? -this.rain * .05 : .016 * k) * dt, 0, 1); if (this.wet < .01) this.lineDry = 0;
      this.gust = this.wind * (.35 + .65 * noise2(this.t * .35, this.seed + 5)) * (noise2(this.t * .11, 77) > .35 ? 1 : .3); this.windDir += (noise2(this.t * .04, this.seed + 9) - .5) * dt * .05;
      this.flash = Math.max(0, this.flash - dt * 3.5); this.thunder = null; if (this.rain > .7 && Math.random() < dt * .05) { this.flash = 1; this.thunder = .6 + Math.random() * 2.5; }
    }
    get lineWet() { return this.wet * (1 - this.lineDry * .85); }
    // Neumático aconsejado
    get best() { return this.lineWet > .19 ? 'rain' : this.trackT < 32 ? 'soft' : this.trackT > 52 ? 'hard' : 'med'; }
  };

  // Agarre medio que perciben los rivales en la trazada
  const aiMu = (W, ty, wear) => { const l = W.lineWet; const t = G.TYRES[ty]; const m = t.rain ? lerp(t.mu, 1.10, smooth(.05, .4, l)) - .08 * smooth(.6, 1.2, l) - (l < .05 ? .12 : 0) : t.mu * lerp(1, .45, smooth(.03, .55, l)) * clamp(1 - (24 - W.trackT) * .008, .88, 1); return m * (1 - .12 * Math.pow(wear, 1.6)); };

  class Rider {
    constructor(R, info, i) { this.i = i; this.info = info; this.R = R; this.lap = 0; this.s = 0; this.d = 0; this.v = 0; this.dv = 0; this.phi = 0; this.off = 0; this.offT = 0; this.state = 'grid'; this.wear = 0; this.tyre = 'med'; this.best = 0; this.last = 0; this.lapT0 = 0; this.pos = i + 1; this.gap = 0; this.pen = 0; this.marks = {}; this.hang = 0; this.tuck = 0; this.brake = 0; this.wf = 0; this.wr = 0; this.th = 0; this.steer = 0; this.stT = 0; this.seed = i * 13.7; this.react = .16 + ((i * 7919) % 100) / 100 * .22; this.ax = 0; this.pits = 0; this.pp = { x: 0, y: 0, z: 0, psi: 0, phi: 0, th: 0, steer: 0, sf: 0, sr: 0, slope: 0, hang: 0, tuck: 0, brake: 0, wf: 0, wr: 0, look: 0 }; this.sect = [0, 0, 0]; }
    get prog() { return this.lap * this.R.T.len + this.s; }
  }

  G.Race = class {
    // o: { track, diff, weather, laps, mode:'race'|'quali'|'free', player:{name,num,team}, tyre, as, count, gridPos, order }
    constructor(o) {
      this.o = o; const T = this.T = G.buildTrack(o.track), cl = this.cls = G.CLASSES[o.cls || 'gp']; T.pw = cl.pw; T.vk = cl.vk; this.diff = o.diff; this.laps = o.laps; this.mode = o.mode; this.events = []; this.t = 0; this.clock = 0; this.phase = o.mode === 'race' ? 'grid' : 'go';
      const est = T.speedProfile(1.2).lapTime; this.est = est; const raceT = est * (o.mode === 'race' ? o.laps : 5);
      this.W = new G.Weather(o.track, o.weather, raceT, o.seed, o.mode === 'free' || o.rec ? 0 : o.wch || 0); T.gnd = this.gnd = new G.Ground(T, this.W); this.crash = new G.CrashWorld(T, this.W); this.crash.fx = o.fx || null; this.heat = clamp(1 + (this.W.airT - 22) * .018, .9, 1.35);
      this.poses = new Float32Array(G.MAXR * G.STRIDE); this.riders = []; const r = this.rnd = G.rng(o.seed || 77);
      const you = new Rider(this, Object.assign({}, o.player, { nat: 'TÚ', skill: 1, you: true, spec: null }), 0); this.you = you; this.riders.push(you);
      this.as = Object.assign({ tired: 1, stew: 1, lim: 1 }, o.as); this.tT = Math.max(200, (o.mode === 'race' ? o.laps : 6) * 92); this.as.wear = clamp(.72 / (.165 * (o.mode === 'race' ? o.laps : 5)), .15, 1.5) * (this.as.wearK || 1); if (o.rec) this.as.wear = .04;
      const F0 = o.player.spec && o.player.spec.fail; if (F0 && o.mode === 'race' && !o.online && this.rnd() < F0) this.bustT = est * o.laps * (.25 + this.rnd() * .6); const sp = G.spec(o.player.team, cl, o.player.spec); if (o.setup && !o.online) G.motoApply(sp, o.setup); const bk = this.bike = new G.Bike(T, this.W, sp); bk.setTyres(o.tyre || this.W.best); bk.burn = 1.7 / (this.tT * 1); if (o.warm) for (const k in bk.temp) bk.temp[k] = bk.ty.opt; you.tyre = bk.tyId;
      if (o.mode !== 'free') {
        const pool = (o.roster || G.roster(cl.id, o.player, o.names)).slice(0, (o.count || 22) - 1); pool.forEach((q, i) => { const d = new Rider(this, q, i + 1); const [a, b] = o.diff.pace; const tk = G.TEAMS[q.team].k; d.pw = cl.pw * tk[0]; d.pace = lerp(a, b, clamp((q.skill - .96) / .04 * .8 + r() * .2, 0, 1)) * cl.mu * (1 + (tk[1] - 1) * .8 + (tk[2] - 1) * .5) * (o.boost || 1); d.tyre = this.pickTyre(r); d.agg = (.4 + r() * .6) * (o.agg || 1); d.pref = (r() - .5) * .9; d.dmg = new G.Damage(); if (q.mood) d.mood = q.mood; if (o.mode === 'race' && !o.online && r() < .011 * (o.failK ?? 1)) d.fail = est * o.laps * (.15 + r() * .7); this.riders.push(d); });
      }
      if (o.rec) { const w = ['#f4f6f8', '#aeb9c6', '#5d6a7a']; this.riders.push(new Rider(this, { name: 'Fantasma', num: 0, team: o.player.team, helm: w, hp: 0, suit: { c: w, p: 0 }, paint: { c: w, st: 0 } }, 1)); }
      if (o.mode === 'race') this.setGrid(o.order, o.gridPos); else this.flying();
      this.lights = 0; this.lightT = 0; this.startDelay = 0; this.flag = null; this.lim = { n: 0, out: false, cool: 0 }; this.fast = { t: 1e9, r: null }; this.finished = []; this.order = this.riders.slice(); this.msgT = 0; this.boxReq = false; this.obst = []; this.crashInfo = null; this.sector = 0; this.mbo = null; this.watch = false; this.duels = {}; this.hitMax = null; this.inq = [];
      this.staff = [0, 1, 2].map(k => ({ i: this.riders.length + k, st: 'off', x: 0, z: 0, psi: 0, walk: 0, cr: 0, ar: 0, info: { name: '', num: '', team: G.STAFF }, loc: { i: -1 } }));
      if (o.mode === 'race') this.order.sort((a, b) => a.pos - b.pos); for (const q of this.riders) this.pose(q, 0);
    }
    pickTyre(r) { const b = this.W.best; if (b === 'rain') return 'rain'; const p = r(); return b === 'hard' ? (p < .55 ? 'hard' : 'med') : b === 'soft' ? (p < .6 ? 'soft' : 'med') : p < .3 ? 'soft' : p < .8 ? 'med' : 'hard'; }
    ev(ev, data) { this.events.push(Object.assign({}, data, { ev })); }
    slot(i) { const row = Math.floor(i / 3), c = i % 3; return { s: this.T.len - 7 - row * 9.5 - c * 2.6, d: (1 - c) * -3.9 }; }
    setGrid(order, gp) {
      let ls = order ? order.map(n => this.riders.find(q => q.info.num === n)).filter(Boolean) : null;
      if (!ls) { const ai = this.riders.slice(1).sort((a, b) => b.pace - a.pace + (this.rnd() - .5) * .02); ls = ai; ls.splice(clamp((gp || Math.ceil(this.riders.length * .6)) - 1, 0, ai.length), 0, this.you); } for (const q of this.riders) if (!ls.includes(q)) ls.push(q);
      ls.forEach((q, i) => { const p = this.slot(i); q.s = p.s; q.d = p.d; q.lap = -1; q.pos = i + 1; q.grid = i + 1; q.off = p.d - this.T.lin(this.T.line, p.s); q.v = 0; }); this.bike.reset(this.you.s, this.you.d, 0); this.bike.gear = 1;
    }
    flying() { const T = this.T, y = this.you; y.s = T.len - Math.min(260, T.pit.length * .4); y.d = T.lin(T.line, y.s); y.lap = -1; this.bike.reset(y.s, y.d, 48); y.state = 'ride'; for (const k in this.bike.temp) this.bike.temp[k] = lerp(this.bike.temp[k], this.bike.ty.opt, .7); this.riders.slice(1).forEach(q => { q.state = 'away'; }); this.quali(); }
    quali() { // tiempos simulados de los rivales
      for (const q of this.riders.slice(1)) { const mu = aiMu(this.W, this.W.best === 'rain' ? 'rain' : 'soft', 0); q.best = this.T.speedProfile(clamp(mu * q.pace * (.95 + this.rnd() * .012), .3, 1.6)).lapTime * (1.002 + this.rnd() * .006); }
    }

    // ---- bucle principal ----
    step(dt, inp) {
      this.t += dt; const T = this.T, W = this.W; W.update(dt); if (W.turned) { this.ev('sky', { id: W.turned }); W.turned = null; } if (W.lineWet > .22) this.wetRun = true; this.crash.movers.length = 0;
      if (W.thunder) this.ev('thunder', { t: W.thunder });
      if (this.phase === 'grid') { this.lightT = this.o.wait ? Math.min(this.lightT + dt, 1.4) : this.lightT + dt; if (this.lightT > 2.2 && !this.lights) { this.lights = 1; this.startDelay = this.o.startDelay || 1.6 + this.rnd() * 2.2; this.ev('lights'); } if (this.lights && this.lightT > 2.2 + this.startDelay) { this.phase = 'go'; this.clock = 0; this.lights = 2; this.ev('go'); for (const q of this.riders) { q.state = 'ride'; q.stT = 0; } } }
      else this.clock += dt;
      this.player(dt, inp);
      if (this.mode === 'race') for (let i = 1; i < this.riders.length; i++) { const q = this.riders[i]; if (q.net) this.remote(q, dt); else this.ai(q, dt); }
      this.contacts(dt);
      for (const q of this.riders) if (q.state !== 'crash' && q.state !== 'away' && q.state !== 'out' && q.state !== 'stand' && q.state !== 'phantom') { const p = q.pp, f = q === this.you ? this.bike.chi : p.psi; const sp = Math.sin(p.phi); this.crash.movers.push({ id: q.i, x: p.x, y: p.y, z: p.z, fx: Math.sin(p.psi), fz: Math.cos(p.psi), lx: -Math.cos(p.psi) * sp, ly: Math.cos(p.phi), lz: Math.sin(p.psi) * sp, vx: q.v * Math.sin(f), vz: q.v * Math.cos(f), q, hb: 0, hr: 0, o: -1 }); }
      this.crash.step(dt);
      this.runOver();
      this.afterCrash(dt); this.floor(dt); this.stewards(); this.staffStep(dt); this.timing(dt); if (this.o.rec) this.phantom();
      for (const q of this.riders) if (q.state !== 'away') this.pose(q, dt);
    }

    // Suelo y ropa: la lluvia empapa, resbalar en mojado empapa mucho más, el viento seca y el agua se lleva la suciedad. Las averías sueltan aceite
    floor(dt) {
      const W = this.W, T = this.T, N = this.gnd; this.heat = clamp(1 + (W.airT - 22) * .018, .9, 1.35); T.gnd = N; N.step(dt); for (const q of this.riders) {
        if (q.state === 'away' || q.state === 'out') continue; const v = q.v || 0, wet = q.wt || 0; q.wt = clamp(wet + dt * (W.rain * (.018 + v * .00025) - (1 - W.rain) * wet * (.004 + v * .00018) * (1.5 - W.cloud)), 0, 1); if (q.dirt && W.rain > .1) q.dirt = Math.max(0, q.dirt - dt * W.rain * .004);
        const me = q === this.you, D = me ? this.bike.damage : q.dmg; if (q.state !== 'ride' && q.state !== 'done') continue; const s = me ? this.bike.s : q.s, d = me ? this.bike.d : q.d; if (Math.abs(d) > T.hw[Math.floor(s / T.ds) % T.n] + 1.2) { q.td = 1; continue; }
        if (q.td > .02) { N.add(s, d, 'g', .14 * q.td * Math.min(1, v * dt / 2)); q.td *= Math.exp(-v * dt / 45); }
        if (D && v > 4 && (D.oil > .34 || q.fsd) && this.mode !== 'free') { const z = N.oil(s, d, clamp(D.oil || .6, .35, .8) * Math.min(1, v * dt / 2) * .8); if (z && !this.slkT) { this.slkT = this.t; this.ev('slick', { corner: T.cornerAt(s), q }); } } if (this.slkT && this.t - this.slkT > 40) this.slkT = 0;
        const c = N.pass(s, d); if (!c || c.o < .22 || this.t < (q.oilT || 0)) continue; q.oilT = this.t + 1.6; if (me) { this.ev('onoil', {}); continue; } if (q.net) continue; const p = c.o * smooth(.25, .9, Math.abs(q.phi)) * .55; if (this.rnd() < p) this.fall(q, { type: 'lowside', src: 'aceite' }); else { q.dv += (this.rnd() - .5) * 3 * c.o; q.v *= .97; }
      }
    }
    // Cansancio: frenar fuerte, cambiar de lado, el calor y el dolor gastan fuerzas. Cansado se frena menos, se tumba más lento y el pulso falla
    tire(inp, dt) {
      const y = this.you, b = this.bike; if (!this.as.tired || this.phase !== 'go' || y.state !== 'ride' || this.mode === 'free') { b.tired = 0; return inp; }
      const ef = .42 + .8 * clamp(-b.ax / 11, 0, 1) + .32 * Math.min(1, Math.abs(b.dphi)) + .2 * Math.abs(b.phi), pain = y.wound ? 1 + .16 * y.wound.lv : 1, fit = (this.o.player.spec || {}).fit || 1; y.fat = Math.min(1, (y.fat || 0) + dt / this.tT * .86 * ef * pain * this.heat / fit); const k = b.tired = smooth(.5, 1, y.fat);
      if (k < .02) return inp; const n = this.t * 1.7, I = Object.assign({}, inp); I.lean = clamp(I.lean + (noise2(n, 3.3) - .5) * .16 * k * Math.min(1, b.u / 25), -1, 1); return I;
    }
    // Quien pasa por encima de una moto o de un piloto caído puede irse al suelo o salvarla; quien está en el suelo se lleva el golpe
    runOver() {
      for (const m of this.crash.movers) {
        const q = m.q, h = Math.max(m.hb, m.hr); if (h < 3 || q.net) continue; const kn = q.kn || (q.kn = {}); if (this.t < (kn[m.o] || 0)) continue; kn[m.o] = this.t + .7; const me = q === this.you, o = this.riders[m.o], ln = Math.abs(q.phi) * .3;
        const p = Math.max(m.hb > 3 ? clamp((m.hb - 2) / 13 + ln + .08, 0, .96) : 0, m.hr > 4 ? clamp((m.hr - 4) / 34 + ln, 0, .8) : 0); if (this.rnd() < p * (q === this.you ? .75 : .3)) { this.fall(q, { type: 'golpe', src: 'obst', why: m.hb > m.hr ? 'Has chocado contra la moto de ' + (o === this.you ? 'otro piloto' : o ? o.info.name : 'otro piloto') : 'Has pasado por encima de ' + (o ? o.info.name : 'otro piloto') }); this.ev('pile', { q, o }); continue; }
        const sd = this.rnd() < .5 ? -1 : 1, k = clamp(h / 20, .15, 1); if (me) { const b = this.bike; b.wob = 1; b.dphi += sd * (.6 + k * 1.8); b.u *= 1 - .12 * k; b.damage.add('wing', k * .35 * this.rnd()); b.damage.add('fairing', k * .2 * this.rnd()); if (m.hb > 6) b.damage.add('wheelF', k * .25 * this.rnd()); this.ev('touch', { v: h }); } else { q.v *= 1 - .14 * k; q.dv += sd * 2.4 * k; if (q.dmg) q.dmg.add('wing', k * .3); }
      }
      for (const q of this.riders) { const g = q.grp; if (g && g.run && !g.runS && g.run.v > 3) { g.runS = 1; this.ev('run', { q, by: this.riders[g.run.by], v: g.run.v }); } }
      // también se puede atropellar a quien ya se había puesto de pie
      for (const q of this.riders) if (q.state === 'stand' && !q.net && q.grp && !q.hurt && !(q.go && q.go.st)) for (const m of this.crash.movers) { const dx = q.sx - m.x, dz = q.sz - m.z; if (dx * dx + dz * dz > 2.6 || m.q === q) continue; const l = dx * m.fx + dz * m.fz, d = Math.abs(dx * m.fz - dz * m.fx), v = Math.hypot(m.vx, m.vz); if (Math.abs(l) > 1.1 || d > .5 || v < 5) continue; this.knock(q, m, v); break; }
    }
    knock(q, m, v) {
      const g = q.grp, o = q.i * G.STRIDE, r = () => this.rnd() - .5; this.crash.again(g, this.poses, o, [m.vx * .62 + r() * 2, 1.6 + v * .05, m.vz * .62 + r() * 2], [r() * 9, r() * 7, r() * 9]); g.noBike = 1; g.run = { v, by: m.id, p: G.PART.torso, t: 0 }; g.runS = 0; q.state = 'crash'; q.crashT = this.t; q.go = null; q.back = false; q.hurt = false;
      if (q === this.you) { q.asked = false; this.crashInfo = { ...this.crashInfo, type: 'atropello', why: 'Te ha atropellado ' + m.q.info.name, v: v * 3.6, t: this.t, out: null, other: null, wound: null }; this.ev('crash', this.crashInfo); } if (this.rnd() < clamp((v - 6) / 40, 0, .6) && !m.q.net) this.fall(m.q, { type: 'golpe', src: 'obst', why: 'Has atropellado a ' + q.info.name });
    }

    player(dt, inp) {
      const y = this.you, b = this.bike, T = this.T, W = this.W;
      if (y.state === 'ride' || y.state === 'grid' || y.state === 'done') {
        const as = this.as; let I = this.tire(inp, dt);
        if (y.state === 'done') { const a = G.autopilot(b, T.speedProfile(clamp(b.gF.mu ? b.gF.mu * .5 : .6, .3, 1)), { vmax: 42 }); I = Object.assign(a, { up: 0, down: 0 }); }
        else if (as.brakeHelp && this.phase === 'go') {           // frenada asistida: anticipa la curva con la velocidad que permite el agarre
          const pr = T.speedProfile(clamp((b.gF.mu || 1.3) * .74, .3, 1.5)); const vT = T.lin(pr, b.s + b.u * .22), e = b.u - vT * 1.02; if (e > 0) { I = Object.assign({}, inp); I.thr = Math.min(I.thr, clamp(1 - e * .4, 0, 1)); I.brk = Math.max(I.brk, clamp(e * .2, 0, .95)); this.helping = 1; } else this.helping = 0;
        }
        // ayuda de dirección: acompaña al jugador hacia la trazada
        if (as.steer > 0 && y.state === 'ride' && this.phase === 'go' && b.u > 6) { const w = as.steer * (T.pitU(b.s) >= 0 && this.boxReq ? 0 : 1), k = Math.min(1, Math.abs(this.auto(b)) / 1.035), a = Math.sign(this.auto(b)) * (-.72 + Math.sqrt(.5184 + 1.12 * k)) / .56; I = Object.assign({}, I); I.lean = lerp(I.lean, a, w); }
        if (this.phase === 'grid') { I = { lean: 0, thr: 0, brk: 1, rear: 1 }; b.rpm = damp(b.rpm, 4200 + inp.thr * 9500, 9, dt); if (this.lights === 1 && inp.thr > .5 && !as.auto) this.launch = 1; }
        const n = Math.max(1, Math.round(dt * 480)), h = dt / n; if (this.phase === 'grid') { const r0 = b.rpm; b.step(1 / 480, I, as); b.u = 0; b.rpm = r0; } else for (let k = 0; k < n && !b.crash; k++) { if (I.up && k) I.up = 0; if (I.down && k) I.down = 0; b.step(h, I, as); if (b.event) { this.ev(b.event); b.event = null; } }
        // rebufo
        let dr = 0; for (const q of this.riders) if (q !== y && q.state === 'ride') { let ds = q.s - y.s; if (ds < -T.len / 2) ds += T.len; else if (ds > T.len / 2) ds -= T.len; if (ds > 1.5 && ds < 32) dr = Math.max(dr, (1 - ds / 34) * smooth(1.8, .3, Math.abs(q.d - y.d))); } b.slip = damp(b.slip || 0, dr, 5, dt);
        y.v = b.u; y.s = b.s; y.d = b.d; y.phi = b.phi; if (this.phase === 'go') this.health(dt), this.lost(dt); y.wear = Math.max(b.wearF, b.wearR);
        this.walls(b, dt); if (b.crash && y.state !== 'crash') this.fall(y, b.crash);
        // boxes
        if (this.boxReq && y.state === 'ride') { const u = T.pitU(b.s); if (u >= 0 && u < 45 && b.d > -T.hw[0] && !b.damage.dead) this.enterPit(y); }
      } else if (y.state === 'pit') { this.pitLane(y, dt); b.s = y.s; b.d = y.d; b.u = y.v; const p = y.pp; b.x = p.x; b.y = p.y; b.z = p.z; b.psi = b.chi = p.psi; b.phi = y.phi; b.rpm = damp(b.rpm, y.v > 1 ? 6500 : 4200, 5, dt); b.gear = 1; }
    }
    enterPit(q) { q.state = 'pit'; q.pitT = 0; q.pitS = this.T.pit.s0 + 190 + (q.i % 11) * 16; q.pitDone = false; q.pd0 = q.d; q.pu0 = this.T.pitU(q.s); q.pits++; if (q === this.you) { this.boxReq = false; this.ev('pitin'); } }
    pitLane(q, dt) {
      const T = this.T, u = T.pitU(q.s), P = T.pit, stop = T.pitU(q.pitS); if (u < 0) { q.state = q.fin ? 'done' : 'ride'; if (q === this.you) { const b = this.bike; b.reset(q.s, q.d, q.v); this.ev('pitout'); } else q.off = q.d - T.lin(T.line, q.s); return; }
      let vT = u < P.entryLen * .8 ? lerp(38, P.limit, u / (P.entryLen * .8)) : u > P.length - P.exitLen ? 45 : P.limit; const ds = stop - u;
      if (!q.pitDone) { vT = Math.min(vT, Math.sqrt(Math.max(0, 2 * 5 * ds))); if (ds < .35) { vT = 0; q.v = 0; q.pitT += dt; if (!q.pitNeed) this.pitPlan(q); if (q.pitT > q.pitNeed) { q.pitNeed = 0; if (q.pitOutOf) { q.dnf = true; q.why = q.pitOutOf; q.state = 'parked'; if (q === this.you) this.ev('broke', { why: q.why }); return; } q.pitDone = true; this.newTyres(q); } } }
      q.ax = clamp((vT - q.v) * 3, -11, 6); q.v = Math.max(0, q.v + q.ax * dt); q.s = mod(q.s + q.v * dt, T.len);
      const o = T.pitOff(q.s), ent = u < P.length / 2, base = ent ? q.pd0 : T.hw[0] - 1.6, side = ds < 14 && ds > -9 ? smooth(14, 3, ds) * smooth(-9, -2, ds) * 3 : 0, d1 = lerp(base, P.lane + side, o); q.dv = (d1 - q.d) / dt; q.d = d1; q.phi = damp(q.phi, 0, 4, dt);
    }
    // Qué hay que hacer en boxes: con cambio de goma de seco a mojado (o al revés) se salta a la segunda moto; si no, se repara
    pitPlan(q) {
      const me = q === this.you, D = me ? this.bike.damage : q.dmg, id = me ? (this.nextTyre || this.W.best) : this.W.best; q.swap = (id === 'rain') !== (q.tyre === 'rain'); q.pitOutOf = null;
      if (!q.swap && D && !D.fixable) { q.pitOutOf = 'El equipo ha retirado la moto en boxes'; q.pitNeed = 3; } else q.pitNeed = 3.6 + (q.swap || !D ? 0 : D.repair); if (me) this.ev('pitplan', { need: q.pitNeed, swap: q.swap, parts: D.list(.12) });
    }
    newTyres(q) {
      const id = q === this.you ? (this.nextTyre || this.W.best) : this.pickTyre(() => this.rnd()); q.tyre = id; q.wear = 0;
      q.dirt = (q.dirt || 0) * .3; const D = q === this.you ? this.bike.damage : q.dmg; if (D) q.swap ? D.reset() : D.fix(); q.hz = false; q.slowK = 1; if (q === this.you) { const b = this.bike; b.setTyres(id); this.mbo = null; this.ev('newbike', { tyre: id, swap: q.swap }); }
    }
    // Estado de la moto del jugador en marcha: fugas, avisos, bandera negra con disco naranja y avería definitiva
    health(dt) {
      const y = this.you, b = this.bike, D = b.damage; if (y.state !== 'ride') return; if (this.bustT && this.clock > this.bustT) { D.add('engine', dt * .11); if (!this.bustS) { this.bustS = 1; this.ev('dmg', { t: 'El motor se está rompiendo' }); } } for (const t of D.tick(dt, b)) this.ev('dmg', { t });
      if (this.mode !== 'race') return; const T = this.T, u = T.pitU(b.s), hz = D.hazard;
      if (hz && !this.mbo && !D.dead) { this.mbo = { why: hz, n: 0, u: u >= 0 && u < 70 ? 1 : 0 }; this.ev('mbo', { why: hz }); }
      if (this.mbo) { const m = this.mbo; if (u > 70 && u < 200) { if (!m.u) { m.u = 1; m.n++; if (m.n >= 2) { y.dnf = y.dsq = true; y.why = 'Descalificado por no entrar en boxes con bandera negra y disco naranja'; y.state = 'parked'; b.u = 0; this.ev('broke', { why: y.why, dsq: true }); return; } this.ev('mbo2', { why: m.why }); } } else m.u = u > 0 ? m.u : 0; }
      if (D.dead) { y.deadT = (y.deadT || 0) + dt; if (b.u < 2.2 || y.deadT > 22) { y.dnf = true; y.why = D.dead; y.state = 'parked'; b.u = 0; this.ev('broke', { why: D.dead }); } }
    }
    auto(b) { return b.at === this.t ? b.aw0 : (b.at = this.t, b.aw0 = G.autopilot(b, this.T.speedProfile(1.1), { off: s => clamp(lerp(this.T.lin(this.T.line, s), b.d, .55), -this.T.hw[0] + .8, this.T.hw[0] - .8), look: .8 }).want); }
    walls(b, dt) {
      const T = this.T, i = b.loc.i, R = T.wallR[i] - .4, L = T.BL[i] - .4, right = b.d > R, left = b.d < -L; if (!right && !left) return;
      const sd = right ? 1 : -1, nx = T.rx[i] * sd, nz = T.rz[i] * sd, vn = b.wx * nx + b.wz * nz; const ex = right ? b.d - R : -b.d - L; b.x -= nx * ex; b.z -= nz * ex;
      if (vn > 0) { if (vn > lerp(4.4, 2.4, this.diff.dmg) * lerp(1, .28, smooth(25, 65, b.u)) || Math.abs(b.phi) > .55) { b.fall('muro', 'Has golpeado las protecciones a ' + Math.round(b.u * 3.6) + ' km/h'); b.crash.vn = vn; return; } b.push(-nx * vn * 1.06, -nz * vn * 1.06); b.u *= 1 - Math.min(.25, .8 * dt + vn * .035); b.dphi -= sd * vn * .12; if (vn > .8) b.damage.add('fairing', vn * .012 * this.diff.dmg); this.ev('scrape', { v: vn }); }
    }

    ai(q, dt) {
      const T = this.T, W = this.W; if (q.state === 'grid') { q.v = 0; q.phi = damp(q.phi, 0, 5, dt); return; }
      if (q.state === 'pit') return this.pitLane(q, dt); if (q.state !== 'ride' && q.state !== 'done') return;
      q.stT += dt; if (q.stT < q.react) return;
      // ritmo: agarre real por el nivel del piloto
      if (q.fit === undefined) q.fit = clamp(.86 + (q.info.skill - .965) * 4 + this.rnd() * .24, .8, 1.25); if (this.as.tired) q.fat = Math.min(1, (q.fat || 0) + dt / this.tT * (.52 + .45 * clamp(-q.ax / 11, 0, 1) + .2 * Math.abs(q.phi)) * this.heat * (1 + (q.falls || 0) * .25) / q.fit); const tr = smooth(.55, 1, q.fat || 0);
      const nz = noise2(this.t * .05, q.seed) - .5; let mu = aiMu(W, q.tyre, q.wear) * q.pace * (1 + nz * .022) * (1 - .02 * tr) * (1 - .025 * W.fog); if (q.state === 'done') mu *= .6;
      const gr = clamp(Math.round(mu * 50) / 50, .3, 1.6), pr = T.speedProfile(gr), v = q.v, i = Math.floor(q.s / T.ds) % T.n;
      let vT = T.lin(pr, q.s + v * .06); const lk = T.lin(T.lineK, q.s + v * .1);
      const devi = q.d - T.lin(T.line, q.s); vT *= 1 - Math.min(.09, Math.abs(devi) * .012 * smooth(.002, .012, Math.abs(lk))); if (q.state === 'done') vT = Math.min(vT, 45); if (q.slowK) vT *= q.slowK;
      const bust = q.fail && this.clock > q.fail && q.state === 'ride'; if (bust) { if (!q.fsd) { q.fsd = T.BL[i] > T.BR[i] ? -1 : 1; q.dmg.engine = .9; this.ev('aifail', { q }); } vT = Math.min(vT, Math.max(0, v - 3.2 * dt * 6)); if (v < 1.2) { q.state = 'parked'; q.dnf = true; q.why = 'Avería de motor'; q.v = 0; return; } }
      // tráfico: moto que va delante
      let ahead = null, ad = 1e9; for (const o of this.riders) { if (o === q || o.state === 'away' || o.state === 'out' || o.state === 'crash' || o.state === 'pit' || o.state === 'stand' || o.state === 'parked') continue; let ds = o.s - q.s; if (ds < -T.len / 2) ds += T.len; else if (ds > T.len / 2) ds -= T.len; if (ds > -.8 && ds < ad && ds < 6 + v * .55 && (Math.abs(o.d - q.d) < 1.25 || ds < 2.6)) { ad = ds; ahead = o; } }
      q.offT = q.pref * smooth(.012, .002, Math.abs(lk)); q.slip = 0;
      if (ahead) {
        const cl = v - ahead.v, dd = q.d - ahead.d; if (ad < 26 && Math.abs(dd) < 1.6) q.slip = 1 - ad / 28;
        const hw = T.hw[i] - 1, c = T.cornerAt(q.s + 60), inn = c ? c.dir : 1; const want = (vT > ahead.v + .3 || cl > .4) && ad < 4 + v * .32;
        if (want && this.t > (q.nextTry || 0)) { let sd = Math.abs(dd) > .5 ? Math.sign(dd) : inn; if (ahead.d + sd * 1.7 > hw || ahead.d + sd * 1.7 < -hw) sd = -sd; q.sd = sd; q.tryT = this.t + 2.4; q.nextTry = this.t + 1.2 + (1 - q.agg) * 2; }
        if (this.t < (q.tryT || 0)) q.offT = clamp(ahead.d + q.sd * (q.mood < 0 && ahead === this.you ? 1.3 : 1.75), -hw, hw) - T.lin(T.line, q.s);
        if (Math.abs(dd) < 1.45 && ad > .25 && ad < 13 + Math.max(0, cl) * 3.5) vT = Math.min(vT, Math.max(9, ahead.v + Math.max(-6, (ad - 5) * .7)));   // solo cede el que va detrás
      }
      // quien te guarda rencor te cierra la puerta en las rectas; quien te aprecia te deja sitio
      if (q.mood && this.you.state === 'ride' && Math.abs(lk) < .004) { let ds = q.s - this.you.s; if (ds < -T.len / 2) ds += T.len; else if (ds > T.len / 2) ds -= T.len; if (ds > 1 && ds < 15) { const hw = T.hw[i] - 1.2; q.offT = clamp(q.mood < 0 ? this.you.d : this.you.d + (q.d >= this.you.d ? 2.4 : -2.4), -hw, hw) - T.lin(T.line, q.s); } }
      if (q.state === 'ride' && this.clock > 3) for (const o of this.riders) {   // con alguien al lado, deja hueco
        if (o === q || o.state !== 'ride') continue; let ds = o.s - q.s; if (ds < -T.len / 2) ds += T.len; else if (ds > T.len / 2) ds -= T.len; if (Math.abs(ds) > 3.5 || Math.abs(q.d - o.d) > 1.4) continue;
        const room = T.hw[i] - 1, sd = q.d >= o.d ? 1 : -1; q.offT = clamp(o.d + sd * 1.6, -room, room) - T.lin(T.line, q.s); }
      if (this.obst.length && q.state === 'ride') vT = this.dodge(q, v, vT, T.hw[i]);
      // lateral
      if (bust) q.offT = q.fsd * (T.hw[i] + 3) - T.lin(T.line, q.s); const hw = T.hw[i] + (bust ? 3.4 : -.75), dT = clamp(T.lin(T.line, q.s + v * .12) + q.off, -hw, hw); const dg = this.t < (q.dodge || 0), quick = dg ? 5 : 1, am = dg ? 12 : 8; q.off = damp(q.off, q.offT, .9 * quick, dt) + clamp(q.offT - q.off, -1, 1) * dt * .9 * quick;
      const acc = clamp((dT - q.d) * (dg ? 10 : 7) - q.dv * (dg ? 5.4 : 4.4), -am, am); q.dv = clamp(q.dv + acc * dt, -v * .22, v * .22); q.d += q.dv * dt; if (v < 1) q.dv = 0;
      // longitudinal
      const mw = 247, Fd = .6 * .29 * v * v * (1 - q.slip * .38), launch = smooth(-.1, .7, q.stT - q.react); let a = vT > v ? Math.min(G.enginePower(v, q.pw) / mw * (1 + (q.info.skill - .98) * .6), Math.min(.95, gr * .66 + .24 * smooth(.45, .95, gr)) * g * launch) - Fd / mw : Math.max((vT - v) * 6, -Math.min(1.12, gr * .82) * g - Fd / mw); if (vT > v) a = Math.min(a, (vT - v) * 5);
      q.ax = damp(q.ax, a, 14, dt); q.v = Math.max(0, v + a * dt); q.s += q.v * dt / Math.max(.6, 1 - T.K[i] * q.d); if (q.s >= T.len) q.s -= T.len;
      q.wear = Math.min(1, q.wear + dt * this.as.wear * G.TYRES[q.tyre].wear * .0017);
      // inclinación
      const al = q.v * q.v * (T.K[i] / Math.max(.6, 1 - T.K[i] * q.d)) + acc * .55, ph = clamp(Math.atan(al / g), -1.03, 1.03); q.phi += clamp((ph - q.phi) * 9, -2.6, 2.6) * dt;
      // errores: caídas propias, más probables con agua, neumático equivocado y presión
      const load = Math.abs(q.phi) / 1.03; const wrong = q.tyre !== 'rain' && W.lineWet > .2 ? 5 : 1; const risk = .000008 * (1 + .7 * tr) * this.diff.err * (1 + W.wet * 1.3) * (wrong > 1 ? 2.5 : 1) * smooth(.45, .9, Math.max(load, clamp(-q.ax / 11, 0, 1))) * (this.clock < 25 ? 1.8 : 1) * clamp(4 / this.laps, .35, 1.4);
      if (q.state === 'ride' && q.v > 18 && this.rnd() < risk * dt * 60 * .16) this.fall(q, { type: q.ax > 2 && load > .45 && this.rnd() < .6 ? 'highside' : 'lowside' });
      // cambio de moto cuando el neumático no sirve
      if (this.mode === 'race' && q.state === 'ride') { const bad = (q.tyre === 'rain') !== (W.lineWet > .19) && Math.abs(W.lineWet - .19) > .07; if (q.hz) q.badT = 99; const left = this.laps - 1 - q.lap, nx = W.cast(), soon = nx && nx.in < this.est * .7 && (q.tyre === 'rain') === (SKY[nx.id].r > 0) && !q.hz && q.agg > .55; const hurt = !q.dpit && q.dmg && q.dmg.total > .25; if (left >= 2 && (q.wear > .45 || hurt)) { const u = T.pitU(q.s); if (u >= 0 && u < 14) { if (hurt) q.dpit = true; this.enterPit(q); } } else if (bad && left >= 1 && !soon) { q.badT = (q.badT || 0) + dt; if (q.badT > 4 + q.agg * 14) { const u = T.pitU(q.s); if (u >= 0 && u < 14) this.enterPit(q); } } else q.badT = 0; }
    }

    // Esquivar pilotos y motos en el suelo: hace falta un instante para verlos; luego busca el hueco mejor contando hacia dónde resbalan. Si no hay hueco, frena
    dodge(q, v, vT, hw0) {
      const T = this.T, near = [], rt = .2 + (1 - clamp((q.info.skill - .96) * 25, 0, 1)) * .22; for (const o of this.obst) { if (o.q === q) continue; const e = o.q ? this.seen(q, o) : null; if (this.t - o.t < rt + (e ? e.rt : 0)) continue; let ds = o.s - q.s; if (ds < -T.len / 2) ds += T.len; else if (ds > T.len / 2) ds -= T.len; if (ds < -1 || ds > 40 + v * 3) continue; const tt = Math.max(.02, ds / Math.max(4, v - o.vs)); near.push([clamp(o.d + o.vd * Math.min(tt, 2) * .7 + (e ? e.er * Math.min(1, tt) : 0), -30, 30), o.w + (o.soft ? 0 : Math.min(1.1, tt * .35)), tt, o.soft]); }
      if (!near.length) return vT; const hw = hw0 - .6, ln = T.lin(T.line, q.s); let best = q.d, bc = 1e9; for (let c = -hw; c <= hw + .01; c += .8) { let k = Math.abs(c - q.d) * .16 + Math.abs(c - ln) * .04; for (const [d, w, tt] of near) { const g = w + .75 - Math.abs(c - d); if (g > 0) k += g * 5 / (.5 + tt * .5); const lo = Math.abs(c - q.d) - 5 * tt; if (lo > 0) k += lo * .6; } if (k < bc) { bc = k; best = c; } }
      q.offT = best - ln; q.dodge = this.t + .35; const t0 = Math.min(...near.map(n => n[2])), hit = near.some(([d, w, tt, sf]) => !sf && tt < 2.4 && Math.abs(q.d - d) < w + .5); return hit ? Math.min(vT, Math.max(8, v * (t0 < 1.3 ? .35 : .6))) : near.every(n => n[3]) ? vT * .97 : Math.min(vT, vT * .9);
    }

    // No todos reaccionan igual: el de delante tapa, la lluvia o la niebla ciegan, y cansado se llega tarde. Se decide una vez por piloto y accidente
    seen(q, o) {
      const m = q.eyes || (q.eyes = {}), k = o.q.i; if (m[k] && m[k].t === o.t) return m[k]; let ds = o.s - q.s; if (ds < -this.T.len / 2) ds += this.T.len; const W = this.W, near = ds > -2 && ds < 45, p = near ? .3 + .16 * W.rain + .25 * W.fog + .14 * Math.abs(q.phi || 0) + .15 * (q.fat || 0) - clamp((q.info.skill - .96) * 3, -.1, .1) : .03;
      return m[k] = { t: o.t, rt: this.rnd() < p ? .5 + this.rnd() * 1.3 : 0, er: (this.rnd() - .5) * (1.2 + W.rain) };
    }

    // ---- contactos entre motos ----
    contacts(dt) {
      if (this.phase === 'grid') return; const T = this.T, me = this.you, k = this.bike, act = this.riders.filter(q => (q.state === 'ride' || q.state === 'done') && !(q.ghost > this.t));
      const tol = 1.1 * (this.clock < 8 ? 1.5 : 1);   // la salida perdona algo más
      const vel = (q, i) => q === me ? [k.wx * T.rx[i] + k.wz * T.rz[i], k.wx * T.rz[i] - k.wz * T.rx[i]] : [q.dv, q.v];   // lateral y longitudinal
      const kick = (q, i, r, f) => { if (q === me) k.push(T.rx[i] * r + T.rz[i] * f, T.rz[i] * r - T.rx[i] * f); else { q.dv += r; q.v = Math.max(0, q.v + f); } };
      for (let n = 0; n < act.length; n++) for (let m = n + 1; m < act.length; m++) {
        let a = act[n], b = act[m], ds = b.s - a.s; if (ds < -T.len / 2) ds += T.len; else if (ds > T.len / 2) ds -= T.len; if (ds < 0) { const t = a; a = b; b = t; ds = -ds; }   // a va detrás, b delante
        const dd = b.d - a.d, sd = dd >= 0 ? 1 : -1; if (ds > 1.95 || Math.abs(dd) > .64) continue; const mine = a === me || b === me; if (!mine && (a.net || b.net)) continue; const lat = Math.abs(dd) / .64 > ds / 1.95 * .8, i = Math.floor(b.s / T.ds) % T.n;
        if (!mine) { const p = (.64 - Math.abs(dd)) * .5 * Math.min(1, dt * 12); a.d -= sd * p; b.d += sd * p; }
        const va = vel(a, i), vb = vel(b, i), rel = lat ? (va[0] - vb[0]) * sd : va[1] - vb[1];
        const key = a.i * 32 + b.i, hit = this.hitT || (this.hitT = {}); if (this.t < (hit[key] || 0)) { if (!mine && !lat && rel > 0) a.v = damp(a.v, b.v - .5, 10, dt); continue; } hit[key] = this.t + (mine ? .16 : .8);
        if (rel > (lat ? 3.8 : 5.5) * tol * (mine ? 1 : 3.2) * (1 - .3 * smooth(50, 85, b.v))) { this.clash(a, b, lat, i, sd, rel); continue; }
        if (lat) { const j = Math.max(.35, rel) * .55; kick(a, i, -sd * j, 0); kick(b, i, sd * j, 0); if (mine) { k.dphi -= (a === me ? sd : -sd) * j * .42; const o = a === me ? b : a; o.off += (a === me ? sd : -sd) * .5; } }
        else if (rel > 0) { const j = rel * .56; kick(a, i, 0, -j); kick(b, i, 0, j * .8); }
        if (mine) { if (rel > .9) k.damage.add('wing', rel * .035 * this.diff.dmg * this.rnd()); k.wob = Math.min(1, k.wob + .35 + Math.max(0, rel) * .15); this.ev('touch', { v: rel }); }
      }
    }
    // Choque serio. Según quién golpea, la fuerza y lo inclinado que va cada uno puede caer uno, el otro, los dos o ninguno
    clash(a, b, lat, i, sd, rel) {
      const T = this.T, me = this.you, R3 = () => this.rnd() - .5, n = lat ? [T.rx[i] * sd, T.rz[i] * sd] : [T.rz[i], -T.rx[i]], J = Math.min(rel, 30) * .58, up = Math.min(1.9, .35 + rel * .07);
      const X = clamp((rel - (lat ? 3.8 : 5.5)) / 8, 0, 1), li = q => .22 * clamp(Math.abs(q.phi) / 1, 0, 1), va = Math.abs(this.latV(a, i)), vb = Math.abs(this.latV(b, i)), push = lat ? (va >= vb ? a : b) : a;   // push: quien provoca el toque
      const pr = q => clamp((lat ? (q === push ? .2 + .55 * X : .42 + .55 * X) : (q === a ? .5 + .5 * X : .2 + .62 * X)) + li(q), 0, 1); const ai = a === me || b === me ? .7 : .12, fa = this.rnd() < pr(a) * ai, fb = this.rnd() < pr(b) * ai; this.blame(push, push === a ? b : a, rel, push === a ? fb : fa, lat);
      for (const [q, o, e, dn] of [[a, b, -1, fa], [b, a, 1, fb]]) {
        if (!dn) { this.shake(q, n[0] * e, n[1] * e, J, lat, sd * e); continue; }
        const x = n[0] * e, z = n[1] * e, c = lat ? { type: 'toque', why: 'Con ' + o.info.name } : { type: 'alcance', why: q === a ? 'Has golpeado la rueda trasera de ' + o.info.name : o.info.name + ' te ha golpeado por detrás' };
        // (z, 0, -x) hace volcar la parte alta hacia donde empuja el golpe
        if (lat) { const k = 1.4 + Math.min(3, rel * .3); c.kick = { bikeV: [x * J, .15, z * J], riderV: [x * J * .5, up * .7, z * J * .5], bikeW: [z * k, R3() * 2.4, -x * k], riderW: [z * k * .6, R3() * 2, -x * k * .6] }; }
        else if (q === a) c.kick = { bikeV: [x * J, .5, z * J], riderV: [x * J * .25, up, z * J * .25], bikeW: [-z * 1.6 + R3() * 3, R3() * 3, x * 1.6 + R3() * 3], riderW: [-z * 2, R3() * 1.5, x * 2] };
        else c.kick = { bikeV: [x * J, .45, z * J], riderV: [x * J * .3, up * .6, z * J * .3], bikeW: [R3() * 5, R3() * 4, R3() * 5], riderW: [-z * 1.2, R3() * 2, x * 1.2] };
        c.src = 'choque'; c.other = o; if (q.net) { this.ev('nethit', { q, lat, n: [x, z], rel, J }); if (q.netHold > this.t) continue; q.netHold = this.t + 3; } this.fall(q, c);
      } if (a === me || b === me) { const o = (a === me ? b : a).info.id; if (o) this.duels[o] = (this.duels[o] || 0) + 1; }
      this.ev('clash', { a, b, fa, fb, v: rel, mine: a === me || b === me });
    }
    latV(q, i) { const T = this.T, k = this.bike; return q === this.you ? k.wx * T.rx[i] + k.wz * T.rz[i] : q.dv; }
    // La salva, pero con la moto bailando y alguna pieza tocada
    shake(q, x, z, J, lat, sg) {
      const k = clamp(J / 9, .2, 1); if (q === this.you) { const b = this.bike; b.push(x * Math.min(J, 6) * .5, z * Math.min(J, 6) * .5); b.wob = 1; if (lat) b.dphi += sg * (.5 + k * 1.3); b.damage.add('wing', k * .5 * this.rnd()); b.damage.add('fairing', k * .35 * this.rnd()); if (this.rnd() < .3) b.damage.add(lat ? 'peg' : 'wheelR', k * .4 * this.rnd()); this.ev('touch', { v: J }); }
      else if (!q.net) { const i = Math.floor(q.s / this.T.ds) % this.T.n; q.dv = clamp(q.dv + (x * this.T.rx[i] + z * this.T.rz[i]) * .5, -7, 7); q.v = Math.max(4, q.v + (x * this.T.rz[i] - z * this.T.rx[i]) * .4 - 1.5 * k); if (q.dmg) { q.dmg.add('wing', k * .4 * this.rnd()); q.dmg.add('fairing', k * .3 * this.rnd()); } }
    }
    // Dirección de carrera: quien tira a otro queda investigado. Cuenta la fuerza, si frenó y si reincide
    // Sin sanciones por tirar a otro piloto
    blame() { }
    stewards() {
      const L = this.inq; if (!L || !L.length || this.t < L[0].t) return; const { q, o, v } = L.shift(); if (q.fin || q.dnf && q !== this.you) return; const s = [0, 0, 3, 6, 0][v]; q.pen += s; if (v === 4 && !q.dnf) { q.dnf = q.dsq = true; q.why = 'Descalificación por provocar accidentes'; if (q === this.you) { if (!q.grp) { q.state = 'parked'; this.bike.u = 0; } else if (this.crashInfo) this.crashInfo.out = q.why; } } this.ev('steward', { q, o, v, s, me: q === this.you, om: o === this.you });
    }

    // ---- caídas ----
    fall(q, c) {
      if (q.state === 'crash' || q.state === 'out' || q.state === 'stand') return; const me = q === this.you, b = this.bike, off = q.i * G.STRIDE, T = this.T, pose = this.poses, p = q.pp; const chi = me ? b.chi : p.psi, v = me ? b.u : q.v, phi = me ? b.phi : q.phi; const f = [Math.sin(chi), 0, Math.cos(chi)], r = [-Math.cos(chi), 0, Math.sin(chi)], sg = Math.sign(phi) || (this.rnd() < .5 ? 1 : -1);
      const roll = me ? b.dphi : sg * 1.2, yaw = me ? -b.r : -v * T.K[Math.floor(q.s / T.ds) % T.n], pit = me ? -b.dth : 0; const w = [f[0] * roll - r[0] * pit, yaw, f[2] * roll - r[2] * pit], vv = [f[0] * v, T.at(q.s) && v * (p.slope || 0), f[2] * v], o = { owner: q.i, type: c.type };
      const R3 = () => this.rnd() - .5;
      if (c.type === 'highside') { const k = clamp(v / 32, .55, 1.25); o.riderV = [-r[0] * sg * 2.4 * k + f[0] * -.8, (2.9 + this.rnd() * 1.6) * k, -r[2] * sg * 2.4 * k + f[2] * -.8]; const rr = -sg * (4 + this.rnd() * 3); o.riderW = [f[0] * rr + R3() * 3, R3() * 3, f[2] * rr + R3() * 3]; const br = -sg * (3.5 + this.rnd() * 3); o.bikeW = [f[0] * br, sg * -1.5, f[2] * br]; o.bikeV = [0, 1.1 * k, 0]; o.noHit = .35; if (!me) { w[0] = w[2] = 0; } }
      else if (c.type === 'lowside') { o.bikeV = [f[0] * .6 - r[0] * sg * .5, 0, f[2] * .6 - r[2] * sg * .5]; o.bikeW = [f[0] * sg * .8, -sg * (.8 + this.rnd() * 1.4), f[2] * sg * .8]; o.riderV = [r[0] * sg * .3, 0, r[2] * sg * .3]; o.noHit = .4; }
      else if (c.type === 'endo') { o.riderV = [f[0] * 1.2, 1.6, f[2] * 1.2]; o.noHit = .3; }
      else if (c.type === 'loop') { o.riderV = [-f[0] * 2.4, .2, -f[2] * 2.4]; o.bikeV = [f[0] * 1.2, .9, f[2] * 1.2]; }
      else if (c.kick) { Object.assign(o, c.kick); o.noHit = .3; }
      else if (c.type === 'muro') { o.vn = c.vn || 5; const i = b.loc.i, sd = b.d > 0 ? 1 : -1, n = [T.rx[i] * sd, T.rz[i] * sd], vn = c.vn || 5; o.bikeV = [-n[0] * vn * .55, .2, -n[1] * vn * .55]; o.riderV = [-n[0] * vn * .2, Math.min(1.3, .4 + vn * .04), -n[1] * vn * .2]; o.noHit = .25; }   // el resto lo absorbe la protección
      else { o.bikeV = [-f[0] * 5, .4, -f[2] * 5]; o.riderV = [f[0] * .5, 1.8, f[2] * .5]; o.riderW = [-r[0] * 2.5, R3() * 3, -r[2] * 2.5]; o.bikeW = [R3() * 4, R3() * 4, R3() * 4]; o.noHit = .3; }
      if (me && q.state === 'pit') return; const gr = this.crash.add(pose, off, vv, w, o); q.grp = gr; q.state = 'crash'; q.crashT = this.t; q.falls = (q.falls || 0) + 1; gr.spinV = v / .31;
      if (me) { const cn = T.cornerAt(q.s); this.crashInfo = { type: c.type, why: c.why || '', v: v * 3.6, lean: Math.abs(phi) * 1.07 * 57.3, corner: cn, grp: gr, end: c.end, t: this.t, other: c.other || null }; this.ev('crash', this.crashInfo); } else { this.ev('aicrash', { q, src: c.src, corner: T.cornerAt(q.s) }); }
    }
    afterCrash(dt) {
      this.obst.length = 0; const T = this.T; let yellow = null; for (const o of this.gnd.slk) if (o.q.o > .3 && this.gnd.tk - o.t > 1.5) this.obst.push({ s: o.s, d: o.d, vs: 0, vd: 0, w: .7, t: this.t - 9, q: null, soft: 1 });
      for (const q of this.riders) {
        if (q.state !== 'crash' && q.state !== 'stand') continue; const gr = q.grp, t = gr.parts[G.PART.torso], b = gr.bike; if (q.state === 'crash') { const tg = this.crash.down(gr), bg = this.crash.down(gr, 1), sl = tg || bg ? Math.hypot(t.vx, t.vz) * dt : 0; if (sl > .004) { const w = this.W.wet, hard = t.sf !== 'gravel' && t.sf !== 'grass'; if (tg) { const m = this.gnd.dig(t.loc.s, t.loc.d, t.sf, sl, 0); if (hard) { if (!q.dsf) q.dsf = 'asphalt'; } else { q.td = 1; q.dsf = t.sf === 'grass' && (w > .3 || m > .35) ? 'mud' : t.sf; } q.wt = Math.min(1, (q.wt || 0) + sl * w * (.035 + .06 * T.puddle(t.loc.s, t.loc.d))); q.dirt = Math.min(q.dsf === 'mud' ? .9 : .76, (q.dirt || 0) + sl * (t.sf === 'gravel' ? .05 : t.sf === 'grass' ? .045 * (1 + w) : .006 * (1 - w))); } if (bg) this.gnd.dig(b.loc.s, b.loc.d, b.sf, Math.hypot(b.vx, b.vz) * dt, .6); if (bg) { const D = q === this.you ? this.bike.damage : q.dmg; if (D && D.oil > .4 && Math.abs(b.loc.d) < T.hw[b.loc.i]) this.gnd.oil(b.loc.s, b.loc.d, D.oil * sl * .3); } } } if (q.state === 'crash') { for (const x of [t, b]) if (Math.abs(x.loc.d) < T.hw[x.loc.i] + 2.5) { const i = x.loc.i; this.obst.push({ s: x.loc.s, d: x.loc.d, vs: x.vx * T.rz[i] - x.vz * T.rx[i], vd: x.vx * T.rx[i] + x.vz * T.rz[i], w: x === b ? 1.15 : .8, t: q.crashT, q }); } }
        else { const ro = q.go && q.go.st === 3; if (Math.abs(q.sd) < T.hw[q.wl ? q.wl.i : t.loc.i] + 2) this.obst.push({ s: q.ss, d: q.sd, vs: ro ? q.v : 0, vd: 0, w: ro ? 1.1 : .8, t: q.crashT, q }); if (!(q.go && q.go.st) && Math.abs(b.loc.d) < T.hw[b.loc.i] + 1) this.obst.push({ s: b.loc.s, d: b.loc.d, vs: 0, vd: 0, w: 1.15, t: q.crashT, q }); }
        if (this.t - q.crashT < 24) yellow = yellow || { s: t.loc.s, q };
        if (q.state === 'crash' && ((gr.riderRest || 0) > 1.1 || gr.t > 20)) { // se levanta
          this.assess(q); q.state = 'stand'; q.st = 0; const h = gr.parts[G.PART.pelvis]; q.from = new Float32Array(G.STRIDE); this.crash.write(gr, q.from, 0); q.sx = h.px; q.sz = h.pz; q.ss = h.loc.s; q.sd = h.loc.d; const i = h.loc.i, sd = h.loc.d >= 0 ? 1 : -1; q.sside = sd; q.wpsi = Math.atan2(T.rx[i] * sd, T.rz[i] * sd); q.spsi = q.kpsi = G.spine(h); q.limp = q.injNow === 2 ? 1 : q.injNow === 1 ? .45 : 0; q.rt = 1 + q.limp * .4; q.lim = (sd > 0 ? T.wallR[i] : T.BL[i]) - .7; q.hurt = q.injNow >= 3; if (q !== this.you) { q.back = this.mode === 'race' && !q.net && !q.hurt && !q.dmg.dead && q.falls < 2 && this.laps - q.lap > 1 && this.rnd() < .72; if (!q.back && !q.net) { q.dnf = true; q.why = q.hurt ? 'Caída, atendido por los médicos' : 'Caída'; } }
          for (const r of gr.rider) { const k = gr.rider.indexOf(r); r.kind = 5; } gr.rider = []; gr.joints = [];
        }
        if (q.state === 'stand' && q.go) { this.goBack(q, dt); continue; }
        if (q.state === 'stand') { q.st += dt; const up = RISE * q.rt; if (q.st > up * .8 && !q.hurt) q.spsi += wrapPi(q.wpsi - q.spsi) * Math.min(1, dt * 2.2); if (q.back && q.st > up) { q.go = { t: 0 }; continue; } if (q.st > up + .5 && !q.net && (q !== this.you || q.dnf)) { const l = q.lim - Math.abs(q.sd); if (l > 0 && !q.hurt) { const st = Math.min(l, (1.45 - q.limp * .5) * dt); q.sd += st * q.sside; q.walk = (q.walk || 0) + st * 3.7; const p = T.at(q.ss); q.sx = p.x + p.rx * q.sd; q.sz = p.z + p.rz * q.sd; } else q.walk = 0; if (this.t - q.crashT > 45 && this.far(q)) { this.crash.remove(gr); q.grp = null; q.state = 'out'; } } }
      }
      this.flag = yellow; const y = this.you;
      if (y.state === 'stand' && y.st > .8 && !y.go) this.judge();
    }
    // Qué piezas se han roto y cómo está el piloto. Se calcula una sola vez por caída
    assess(q) {
      const gr = q.grp; if (!gr || gr.done) return; gr.done = true; const me = q === this.you, D = me ? this.bike.damage : q.dmg, k = this.diff.dmg; const th = me ? (this.o.player.spec || {}).tough || 1 : 1; const fx = G.Damage.force(gr.peakG * th, k, this.rnd, me ? Math.max(...gr.hit) * th : 0, (G.Damage.energy(gr.v0, gr.vn, gr.type) + (gr.run ? (gr.run.v / 38) ** 2 : 0)) * th); q.injNow = G.Damage.floor(G.Damage.level(fx), gr.v0, gr.type, gr.run ? gr.run.v : 0, this.rnd); if (me) { const sp = this.o.player.spec || {}, ty = gr.run && gr.run.v > 8 ? 'atropello' : this.crashInfo ? this.crashInfo.type : gr.type, w = G.Injury.make(gr, ty, q.injNow, this.rnd, sp.weak); G.Injury.more(w, gr, ty, Math.max(fx, q.injNow >= 3 ? 56 : 0), this.rnd); this.crashInfo.wound = w; this.crashInfo.skin = G.Injury.scrape(gr.sk, this.rnd, this.crash.sand); this.crashInfo.run = gr.run && gr.run.v > 3 ? { n: this.riders[gr.run.by].info.name, v: gr.run.v } : null; if (w) { q.injNow = w.lv; if (!q.wound || w.lv > q.wound.lv) q.wound = w; if (w.lv < 3 && this.mode !== 'free') { const f = G.Injury.fx(w.z, G.Injury.pain(w.lv)), s = this.bike.sp = Object.assign({}, this.bike.sp); for (const i in f) s[i] *= f[i]; } } } q.inj = Math.max(q.inj || 0, q.injNow); if (!D || gr.noBike) return; const had = D.hazard, tot = D.total, nw = D.crash(gr, k, this.rnd); if (me) this.wreck = (this.wreck || 0) + D.total - tot;
      if (me) { const I = this.crashInfo; I.parts = nw; I.dead = D.dead; I.hazard = !had && D.hazard; } else { q.hz = !!D.hazard; q.slowK = 1 - .22 * D.total; }
      if (me) { const I = this.crashInfo, H = this.hitMax || (this.hitMax = { v: 0, h: 0, lv: 0, crit: 0 }); H.v = Math.max(H.v, I.v); H.h = Math.max(H.h, gr.maxH); H.lv = Math.max(H.lv, q.injNow || 0); if (I.wound && I.wound.crit) H.crit = 1; }
    }
    // ¿Puede seguir? Depende de la moto y del piloto. Se decide al detenerse o cuando el jugador quiere levantarse antes
    judge() {
      const y = this.you, gr = y.grp, I = this.crashInfo; if (!gr || y.asked || !I) return; y.asked = true; this.assess(y); I.inj = y.injNow; if (I.dead === undefined) I.dead = this.bike.damage.dead; const race = this.mode === 'race';
      I.out = race && I.dead && I.inj < 3 ? I.dead : I.inj >= 3 && !this.o.tut ? (I.wound && I.wound.crit ? 'Accidente muy grave, traslado en helicóptero al hospital' : 'Los médicos no te dejan seguir: ' + (I.wound ? I.wound.n : G.INJ[I.inj].n).toLowerCase()) : null; I.spare = !race && !!I.dead; if (I.out) { y.dnf = true; y.why = I.out; } this.ev('crashrest', I);
    }
    // Comisarios: salen de la barrera, atienden al piloto y a la moto y vuelven
    staffStep(dt) {
      const T = this.T, eye = this.eyeS ?? this.you.s, near = s => { let d = Math.abs(s - eye); return Math.min(d, T.len - d) < 260; };
      for (const q of this.riders) if ((q.state === 'crash' || q.state === 'stand') && q.grp && q.helpT !== q.crashT && q.grp.t > 1.4 && (q === this.you || near(q.s))) {
        const t = q.grp.parts[G.PART.torso], b = q.grp.bike; if (Math.hypot(t.vx, t.vz) > 5) continue; q.helpT = q.crashT; const free = this.staff.filter(a => a.st === 'off').slice(0, q === this.you ? 3 : 2);
        free.forEach((a, k) => { const c = k === 1 ? b : t, l = c.loc, sd = l.d >= 0 ? 1 : -1, w = (sd > 0 ? T.wallR[l.i] : T.BL[l.i]) - .7, d = Math.max(Math.abs(l.d) + 5, Math.min(w, Math.abs(l.d) + 26)), p = T.at(l.s + (k - .6) * 7 + 3), o = Math.min(d, (sd > 0 ? T.wallR[p.i] : T.BL[p.i]) - .7) * sd; a.st = 'run'; a.q = q; a.c = c; a.sd = sd; a.k = k; a.t = 0; a.v = 4.2 + k * .35; a.x = p.x + p.rx * o; a.z = p.z + p.rz * o; a.psi = p.h; a.loc = { i: p.i }; a.cr = a.ar = 0; });
      }
      for (const a of this.staff) {
        const o = a.i * G.STRIDE; if (a.st === 'off') { for (let i = 0; i < 18; i++) this.poses[o + i * 7 + 1] = -60; continue; }
        a.t += dt; T.locate(a.x, a.z, a.loc); let tx, tz, stop = .95, cr = 0, ar = 0; const q = a.q;
        if (a.st === 'run') { tx = a.k === 0 && q.state === 'stand' ? q.sx : a.c.px; tz = a.k === 0 && q.state === 'stand' ? q.sz : a.c.pz; if (a.k === 2) { stop = 4.5; } if (a.t > 12) a.st = 'back'; }
        else if (a.st === 'help') { ar = a.k === 2 ? .5 + .5 * Math.sin(this.t * 7) : 0; cr = a.k === 1 ? .75 : a.k === 0 && q.hurt ? .9 : .15; const busy = (q.state === 'crash' || q.state === 'stand') && !q.go; if (a.t > (busy ? 26 : .6)) a.st = 'back', a.t = 0; }
        else { const i = a.loc.i, l = (a.sd > 0 ? T.wallR[i] : T.BL[i]) - .6 - Math.abs(a.loc.d); if (l < .1 || a.t > 30) { a.st = 'off'; continue; } tx = a.x + T.rx[i] * a.sd * 4; tz = a.z + T.rz[i] * a.sd * 4; stop = 0; }
        if (tx !== undefined) { const dx = tx - a.x, dz = tz - a.z, L = Math.hypot(dx, dz), v = a.st === 'run' ? a.v : 1.9; a.psi += wrapPi(Math.atan2(dx, dz) - a.psi) * Math.min(1, dt * 7); if (L > stop) { const st = Math.min(L - stop + .01, v * dt); a.x += dx / L * st; a.z += dz / L * st; a.walk += st * (a.st === 'run' ? 2.7 : 3.6); } else if (a.st === 'run') { a.st = 'help'; a.t = 0; a.walk = 0; } }
        // no se meten dentro del piloto, de la moto ni de otro comisario
        const push = (x, z, r) => { let dx = a.x - x, dz = a.z - z, L = Math.hypot(dx, dz); if (L >= r) return; if (L < .01) { dx = T.rx[a.loc.i] * a.sd; dz = T.rz[a.loc.i] * a.sd; L = 1; } const k = Math.min(r - L, 3.2 * dt); a.x += dx / L * k; a.z += dz / L * k; };
        for (const c of this.staff) if (c !== a && c.st !== 'off') push(c.x, c.z, .75); if (q && q.grp) { const t = q.grp.parts[G.PART.torso], b = q.grp.bike, u = this._u || (this._u = [0, 0, 0]); if (q.state === 'stand') push(q.sx, q.sz, .8); else push(t.px, t.pz, .72); G.Q.rot(b.q, 0, 0, 1, u); for (const e of [-.75, 0, .75]) push(b.px + u[0] * e, b.pz + u[2] * e, .68); }
        const rn = a.st === 'run' ? .8 : 0; a.rn = damp(a.rn || 0, rn, 5, dt); a.cr = damp(a.cr, cr, 4, dt); a.ar = damp(a.ar, ar, 8, dt); G.standPose(a.x, T.height(a.loc.s, a.loc.d), a.z, a.psi, a.walk, a.cr, a.ar, this.poses, o, { run: a.rn });
      }
    }
    // Vuelve a la moto en cuatro pasos: 0 va hasta ella, 1 la levanta del suelo, 2 se sube, 3 sale rodando hasta la pista
    goBack(q, dt) {
      const T = this.T, g = q.go, gr = q.grp, bk = gr.bike, me = q === this.you; g.t += dt;
      if (g.spare) { if (me && g.t > .7) { const l = bk.loc; g.s = l.s; g.d = clamp(l.d, 1.4 - T.hw[l.i], T.hw[l.i] - 1.4); this.rejoin(q); } return; }
      if (!g.st) {
        if (q.st < RISE * q.rt) { q.st += dt * 1.25; return; }
        if (!g.b) { // la moto tumbada: hacia dónde apunta, de qué lado cae y dónde hay que ponerse para levantarla
          const o = [0, 0, 0], u = [0, 0, 0], f = [0, 0, 0], tm = new Float32Array(G.STRIDE); this.crash.write(gr, tm, 0); const Q0 = [tm[3], tm[4], tm[5], tm[6]]; G.Q.rot(Q0, 0, 1, 0, u); G.Q.rot(Q0, 0, 0, 1, f); const psi = Math.atan2(f[0], f[2]), rx = -Math.cos(psi), rz = Math.sin(psi), sg = u[0] * rx + u[2] * rz >= 0 ? 1 : -1, l = { i: bk.loc.i }; let cx = tm[0], cz = tm[2]; if (u[1] < -.2) { cx = bk.px; cz = bk.pz; } T.locate(cx, cz, l);
          { const m = clamp(l.d, .5 - T.BL[l.i], T.wallR[l.i] - .5) - l.d; if (m) { cx += T.rx[l.i] * m; cz += T.rz[l.i] * m; T.locate(cx, cz, l); } } g.b = { x: cx, z: cz, y: T.height(l.s, l.d), psi, sg, rx: rx * sg, rz: rz * sg, fx: Math.sin(psi), fz: Math.cos(psi), l };
        }
        const B = g.b, tx = B.x + B.rx * 1.16 + B.fx * .06, tz = B.z + B.rz * 1.16 + B.fz * .06; let dx = tx - q.sx, dz = tz - q.sz, L = Math.hypot(dx, dz); const mx = 4.6 - q.limp * 2.2;
        if (L > .06 && g.t < 26) { // corre, afloja al llegar y no atraviesa la moto
          let ux = dx / L, uz = dz / L; const bx = q.sx - B.x, bz = q.sz - B.z, bl = Math.hypot(bx, bz); if (bl < 1.5 && L > .5 && bx * ux + bz * uz < 0) { const s2 = bx * uz - bz * ux > 0 ? 1 : -1; ux = ux * .3 + uz * s2 * .95; uz = uz * .3 - dx / L * s2 * .95; const n = Math.hypot(ux, uz); ux /= n; uz /= n; }
          g.v = damp(g.v || 0, Math.min(mx, .5 + L * 1.5), 2.6, dt); const st = Math.min(L, g.v * dt); q.sx += ux * st; q.sz += uz * st; q.spsi += wrapPi((L > .5 ? Math.atan2(ux, uz) : Math.atan2(-B.rx, -B.rz)) - q.spsi) * Math.min(1, dt * 7); q.run = smooth(2, 3.6, g.v); q.walk = (q.walk || 0) + st * lerp(3.7, 2.35, q.run); const l = q.wl || (q.wl = { i: bk.loc.i }); T.locate(q.sx, q.sz, l); q.ss = l.s; q.sd = l.d; return;
        }
        const wp = Math.atan2(-B.rx, -B.rz); q.run = damp(q.run || 0, 0, 9, dt); q.spsi += wrapPi(wp - q.spsi) * Math.min(1, dt * 9); if (Math.abs(wrapPi(wp - q.spsi)) > .12 && g.t < 27) return;
        const o = q.i * G.STRIDE; g.from = this.poses.slice(o, o + G.STRIDE); g.st = 1; g.t = 0; q.walk = 0; this.crash.remove(gr); if (me) this.ev('lift'); return;
      }
      const B = g.b, l = B.l; bk.px = B.x; bk.py = B.y + .5; bk.pz = B.z; bk.vx = bk.vy = bk.vz = 0;
      if (g.st === 1) { if (g.t > LIFT * q.rt) { const o = q.i * G.STRIDE; g.from = this.poses.slice(o, o + G.STRIDE); g.st = 2; g.t = 0; } return; }
      if (g.st === 2) { if (me && g.t > .85 && !g.k) { g.k = 1; this.ev('kick'); } if (g.t > MOUNT) { // camino curvo desde donde está la moto hasta el borde de la pista
        const h0 = T.at(l.s).h, an = Math.abs(wrapPi(B.psi - h0)), hw = T.hw[l.i], u = T.pitU(l.s); let d1 = clamp(l.d, 1.5 - hw, hw - (u >= 0 ? 2.5 : 1.5)); const lat = Math.abs(l.d - d1), s1 = l.s + Math.max(7, lat * 1.3) + an * 4.5, p = T.at(s1), ix = p.i; d1 = clamp(d1, 1.5 - T.hw[ix], T.hw[ix] - 1.5); const X1 = p.x + p.rx * d1, Z1 = p.z + p.rz * d1, D = Math.hypot(X1 - B.x, Z1 - B.z), m = D * (1 + an * .3), P = []; for (let k = 0; k <= 30; k++) { const t = k / 30, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = 3 * t2 - 2 * t3, d = t3 - t2; P.push([a * B.x + b * m * B.fx + c * X1 + d * m * Math.sin(p.h), a * B.z + b * m * B.fz + c * Z1 + d * m * Math.cos(p.h), 0]); } { const w = { i: l.i }; for (const p of P) { T.locate(p[0], p[1], w); const m = clamp(w.d, .9 - T.BL[w.i], T.wallR[w.i] - .9) - w.d; if (m) { p[0] += T.rx[w.i] * m; p[1] += T.rz[w.i] * m; } } } for (let k = 1; k <= 30; k++) P[k][2] = P[k - 1][2] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
        g.P = P; g.len = P[30][2]; g.x = 0; g.st = 3; g.t = 0; g.s = mod(s1, T.len); g.d = d1; q.v = .4; g.ps = B.psi; g.h1 = p.h; } return; }
      q.v = Math.min(9, q.v + dt * (q.v < 2 ? 1.6 : 3.2)); g.x += q.v * dt; let k = 1; while (k < 30 && g.P[k][2] < g.x) k++; const A = g.P[k - 1], C = g.P[k], f = clamp((g.x - A[2]) / Math.max(1e-3, C[2] - A[2]), 0, 1); g.px = lerp(A[0], C[0], f); g.pz = lerp(A[1], C[1], f); const w = Math.atan2(C[0] - A[0], C[1] - A[1]), o = g.ps; g.ps += wrapPi(w - g.ps) * Math.min(1, dt * 7); g.phi = damp(g.phi || 0, clamp(-wrapPi(g.ps - o) / Math.max(1e-3, dt) * q.v / 9.8, -.42, .42), 4, dt);
      T.locate(g.px, g.pz, l); q.ss = q.s = l.s; q.sd = q.d = l.d; q.sx = g.px; q.sz = g.pz; bk.px = g.px; bk.pz = g.pz; bk.py = T.height(l.s, l.d) + .5; q.wf += q.v / .3 * dt; q.wr += q.v / .32 * dt; if (g.x >= g.len) this.rejoin(q);
    }
    // Postura de quien se levanta, corre, endereza la moto y se sube
    upPose(q, off) {
      const T = this.T, o = this.poses, A = this._a || (this._a = new Float32Array(G.STRIDE)), B2 = this._b || (this._b = new Float32Array(G.STRIDE)), g = q.go, y0 = T.height(q.ss, q.sd), t = q.st / (q.rt || 1);
      if (!g || !g.st) {
        this.crash.write(q.grp, o, off);
        if (q.hurt) { const br = Math.sin(q.st * 1.9) * .004; for (let i = G.PART.pelvis * 7; i < G.STRIDE; i++) o[off + i] = q.from[i]; for (const c of [G.PART.torso, G.PART.head, G.PART.uarmL, G.PART.uarmR]) o[off + c * 7 + 1] += br; return; }
        const nod = Math.sin((t - 1.1) * 13) * smooth(1, 1.15, t) * smooth(1.75, 1.45, t) * 1.5;
        if (t < 1.1) { G.kneelPose(q.sx, y0, q.sz, q.kpsi, 0, 0, A); G.blendBody(q.from, A, smooth(0, 1.1, t), o, off, y0); }
        else if (t < 2.15) { G.kneelPose(q.sx, y0, q.sz, q.kpsi, smooth(1.55, 2.15, t), nod, A); for (let i = G.PART.pelvis * 7; i < G.STRIDE; i++) o[off + i] = A[i]; }
        else { G.standPose(q.sx, y0, q.sz, q.spsi, q.walk || 0, .22 * smooth(RISE, 2.5, t), q === this.you ? 0 : smooth(3.4, 3.9, t) * smooth(5.2, 4.6, t) * .8, B2, 0, { run: q.run || 0, limp: q.limp || 0 }); const k = smooth(2.15, RISE, t); if (k < 1) { G.kneelPose(q.sx, y0, q.sz, q.kpsi, 1, 0, A); G.blendBody(A, B2, k, o, off, y0); } else for (let i = G.PART.pelvis * 7; i < G.STRIDE; i++) o[off + i] = B2[i]; } return;
      }
      const B = g.b, p = this._p || (this._p = { hang: 0, tuck: 0, brake: 0, th: 0, sf: 0, sr: 0, slope: 0, leg: 0, wave: 0 }); p.look = 0; p.wf = q.wf % 6.2832; p.wr = q.wr % 6.2832; p.steer = 0; p.foot = 0; p.brake = 0;
      if (g.st === 3) { p.x = g.px; p.z = g.pz; p.y = T.height(q.ss, q.sd); p.psi = g.ps; p.phi = g.phi || 0; p.steer = clamp((g.phi || 0) * .8, -.3, .3); p.foot = smooth(3.2, 1.2, q.v); p.look = clamp(wrapPi(g.h1 - g.ps) * -.6, -.9, .9); G.ridePose(p, o, off); return; }
      p.x = B.x; p.z = B.z; p.y = B.y; p.psi = B.psi; const PH = 1.14 * B.sg, near = B.sg > 0 ? -1 : 1, G1 = (e, X) => { const f = G.PART.fork * 7, v = [0, 0, 0]; G.Q.rot([X[f + 3], X[f + 4], X[f + 5], X[f + 6]], .3 * e, .03, -.06, v); return [X[f] + v[0], X[f + 1] + v[1], X[f + 2] + v[2]]; }, S1 = (e, X) => { const v = [0, 0, 0]; G.Q.rot([X[3], X[4], X[5], X[6]], .1 * e, .9, -.34, v); return [X[0] + v[0], X[1] + v[1], X[2] + v[2]]; };
      if (g.st === 1) { // de lado, una mano en el manillar y otra en el asiento: empuja con las piernas hasta ponerla recta
        const T1 = LIFT * q.rt, e = smooth(.24, .97, g.t / T1), wv = Math.sin(g.t * 9) * .02 * (1 - e) * smooth(.2, .4, g.t / T1); p.phi = PH * (1 - e) + wv; p.steer = -B.sg * .25 * (1 - e); G.ridePose(p, A, 0); const r = lerp(1.16, .56, e), hb = G1(near, A), hs = S1(near, A), hn = near < 0 ? [hs, hb] : [hb, hs]; G.standPose(B.x + B.rx * r + B.fx * .06, B.y, B.z + B.rz * r + B.fz * .06, Math.atan2(-B.rx, -B.rz), 0, lerp(.95, .12, smooth(.1, .95, e)), 0, A, 0, { hands: hn }); G.blendBody(g.from, A, smooth(0, .3, g.t / T1), o, off, B.y, true); return;
      }
      p.phi = B.sg * .06; p.foot = 1; G.ridePose(p, A, 0); const k1 = smooth(0, .62, g.t), out = -near;   // pasa la pierna de fuera por encima del colín
      B2.set(A); G.standPose(B.x + B.rx * .4 - B.fx * .3, B.y, B.z + B.rz * .4 - B.fz * .3, B.psi, 0, .1, 0, B2, 0, { hands: near < 0 ? [G1(1, A), G1(-1, A)] : [G1(1, A), G1(-1, A)], leg: [out, [out * .34, 1.0, -.42]] }); if (g.t < .62) G.blendBody(g.from, B2, k1, o, off, B.y, true); else G.blendBody(B2, A, smooth(.62, MOUNT, g.t), o, off, B.y, true);
    }
    rejoin(q) {
      const T = this.T, g = q.go, me = q === this.you; this.crash.remove(q.grp); q.grp = null; q.go = null; q.back = false; q.state = 'ride'; q.run = 0; q.wl = null; q.ghost = this.t + 3; q.s = mod(g.s, T.len); q.d = g.d; q.v = g.spare ? 0 : q.v; q.dv = 0; q.phi = 0; q.ps = q.s; q.walk = 0;
      if (me) { const b = this.bike; b.reset(q.s, q.d, q.v); for (const k in b.temp) b.temp[k] = Math.max(45, b.temp[k] - 8); q.asked = false; if (this.crashInfo && this.crashInfo.spare) b.damage.reset(); this.crashInfo = null; this.ev('remount'); }
      else { q.off = q.d - T.lin(T.line, q.s); q.stT = 9; q.ax = 0; this.ev('aiback', { q }); }
    }
    // En sentido contrario o parado fuera de la pista: avisa y, si no sale, los comisarios enderezan la moto y le empujan
    lost(dt) {
      const y = this.you, b = this.bike, T = this.T, L = this.ls || (this.ls = { w: 0, s: 0, m: 0 }); if (y.state !== 'ride' || this.phase !== 'go' || this.clock < 4 || T.pitU(b.s) >= 0) { L.w = L.s = 0; return; }
      const a = Math.abs(wrapPi(b.psi - T.at(b.s).h)), off = Math.abs(b.d) - T.hw[b.loc.i]; if (a > 1.9 && b.u > 2.5) { L.w += dt; if (L.w > .9 && !L.m) { L.m = 1; this.ev('wrong'); } } else { L.w = 0; if (a < 1) L.m = 0; }
      L.s = b.u < 2.4 && (off > .6 || a > 1.2) ? L.s + dt : Math.max(0, L.s - dt * 2); if (L.s < 3 && L.w < 7) return; L.w = L.s = L.m = 0;
      const d = clamp(b.d, 1.3 - T.hw[b.loc.i], T.hw[b.loc.i] - 1.3), s = b.s; b.reset(s, d, 3.5); y.s = y.ps = b.s; y.d = b.d; y.v = b.u; y.phi = 0; y.ghost = this.t + 5; this.ev('rescue');
    }
    far(q) { let ds = Math.abs(q.ss - (this.eyeS ?? this.you.s)); ds = Math.min(ds, this.T.len - ds); return ds > 260; }
    remount() {
      const y = this.you, gr = y.grp; if (!gr || y.go || y.dnf) return false; if (y.state === 'crash') { gr.riderRest = 9; this.afterCrash(0); } if (!gr) return false; if (!y.asked) this.judge(); if (this.crashInfo.out) return false; y.go = { t: 0, spare: !!this.crashInfo.spare }; if (y.go.spare) this.ev('spare'); return true;
    }
    retire(watch) { const y = this.you; if (y.state !== 'crash' && y.state !== 'stand') { y.state = 'parked'; y.v = this.bike.u = 0; } y.dnf = true; y.why = y.why || (y.grp ? 'Caída' : 'Abandono'); this.mbo = null; if (watch) this.watch = true; else this.over = true; }

    // ---- tiempos y posiciones ----
    timing(dt) {
      const T = this.T, y = this.you; if (this.phase === 'grid') return;
      for (const q of this.riders) {
        if (q.state === 'away' || q.state === 'out' || q.state === 'parked' || q.state === 'phantom') continue; const p0 = q.ps ?? q.s; let ds = q.s - p0; q.ps = q.s;
        if (ds < -T.len / 2) { q.lap++; if (q.lap > 0) { const lt = this.clock - q.lapT0; q.last = lt; if (!q.cut && (!q.best || lt < q.best)) { q.best = lt; } if (lt < this.fast.t && !q.cut && this.mode !== 'race' === false) { this.fast = { t: lt, r: q }; if (q.lap > 1 || q === y) this.ev('fastlap', { q, t: lt }); } if (q === y) this.ev('lap', { t: lt, n: q.lap, best: lt <= q.best && !q.cut, cut: q.cut }); } q.lapT0 = this.clock; q.cut = false; q.half = false;
          if (this.mode === 'race' && q.lap >= this.laps && !q.fin) { q.fin = this.clock + q.pen; if (q.state === 'ride') q.state = 'done'; this.finished.push(q); if (q === y) this.ev('finish', { pos: this.finished.length }); else if (this.finished.length === 1) this.ev('leaderfin', { q }); }
          else if (q === y && this.mode === 'race' && q.lap === this.laps - 1) this.ev('lastlap');
          if (this.mode === 'quali' && q === y && q.lap >= this.laps) { q.state = 'done'; this.ev('finish', {}); } }
        else if (ds > T.len / 2) q.lap--;
        const m = Math.floor(q.prog / 60); if (m !== q.mk) { q.mk = m; q.marks[m] = this.clock; delete q.marks[m - 60]; }
      }
      if (this.mode === 'race') {
        this.order = this.riders.slice().sort((a, b) => a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : (a.state === 'out' || a.dnf ? 1 : 0) - (b.state === 'out' || b.dnf ? 1 : 0) || b.prog - a.prog); const L = this.order[0]; const op = y.pos;
        this.order.forEach((q, i) => { q.pos = i + 1; if (q.fin && L.fin) q.gap = q.fin - L.fin; else if (i && q.mk !== undefined && L.marks[q.mk] !== undefined) q.gap = Math.max(0, q.marks[q.mk] - L.marks[q.mk]); else if (!i) q.gap = 0; q.lapped = Math.floor((L.prog - q.prog) / T.len); }); if (y.pos !== op && this.clock > 4 && y.state === 'ride') this.ev('pos', { from: op, to: y.pos });
      } else { this.order = this.riders.filter(q => q === y || this.mode === 'quali').sort((a, b) => (a.best || 1e9) - (b.best || 1e9)); this.order.forEach((q, i) => { q.pos = i + 1; q.gap = q.best && this.order[0].best ? q.best - this.order[0].best : 0; }); }
      // sectores del jugador
      const sc = Math.min(2, Math.floor(y.s / T.len * 3)); if (sc !== this.sector) { if (sc === (this.sector + 1) % 3 && y.lap >= 0) { const st = this.clock - (this.secT || y.lapT0); this.ev('sector', { n: this.sector, t: st, best: !y.sect[this.sector] || st < y.sect[this.sector] }); if (!y.sect[this.sector] || st < y.sect[this.sector]) y.sect[this.sector] = st; } this.sector = sc; this.secT = this.clock; }
      // límites de pista
      const b = this.bike, L = this.lim; L.cool -= dt; if (y.state === 'ride') { const out = Math.abs(b.d) > T.hw[b.loc.i] + 1.9 && T.pitU(b.s) < 0; if (out && !L.out && L.cool < 0 && b.u > 14) { L.n++; L.cool = 3; y.cut = true; if (this.mode === 'race' && this.clock > 12) { const K = this.as.lim > 1 ? 2 : 4; if (!this.as.lim) ; else if (L.n % K === 0) { y.pen += 3; this.ev('penalty', { s: 3 }); } else this.ev('limits', { n: L.n % K, m: K - 1 }); } else this.ev('cut'); } L.out = out; }
      if (this.mode === 'race' && !this.over && y.fin && this.clock - y.fin > (this.o.online && this.riders.some(q => q.net && q.info.hum && !q.fin && !q.dnf) ? 70 : this.o.online ? 5 : 9)) this.over = true;
      if (this.watch && !this.over && this.finished.length) { const on = this.riders.some(q => q !== y && !q.fin && !this.gone(q)); if (!on || this.clock - this.finished[0].fin > 40) this.over = true; }
    }
    gone(q) { return q.dnf || q.state === 'out' || q.state === 'parked' || q.state === 'away' || ((q.state === 'crash' || q.state === 'stand') && !q.back && !q.go); }
    results() {
      const ls = this.order.slice(); if (this.mode === 'race') { let last = 0; for (const q of ls) { if (q.fin) last = Math.max(last, q.fin); } for (const q of ls) if (!q.fin && !this.gone(q)) { const left = this.laps * this.T.len - q.prog, pr = this.T.speedProfile(clamp(aiMu(this.W, q.tyre, q.wear) * (q.pace || .7), .3, 1.6)); q.est = Math.max(last + .2, this.clock + left / (this.T.len / pr.lapTime)) + q.pen; last = q.est; } }
      return ls.filter(q => !(this.o.rec && q.i === 1)).sort((a, b) => { const x = a.fin || a.est || 1e9, z = b.fin || b.est || 1e9; return this.mode === 'race' ? (x === z ? b.prog - a.prog : x - z) : (a.best || 1e9) - (b.best || 1e9); }).map((q, i) => ({ num: q.info.num, name: q.info.name, nat: q.info.nat, team: q.info.team, you: !!q.info.you, time: q.fin || q.est || 0, best: q.best, dnf: this.mode === 'race' && !(q.fin || q.est), pos: i + 1, falls: q.falls || 0, why: q.why || '', dsq: q.dsq ? 1 : 0, pits: q.pits, grid: q.grid || 0, id: q.info.id || 0, inj: q.inj || 0, wound: q.wound || null, net: q.net ? 1 : 0 }));
    }

    // ---- postura de cada piloto ----
    pose(q, dt) {
      const T = this.T, p = q.pp, off = q.i * G.STRIDE, me = q === this.you, b = this.bike;
      if (q.state === 'crash') { this.crash.write(q.grp, this.poses, off); return; }
      if (q.state === 'stand') { this.upPose(q, off); return; }
      const v = q.v;
      if (me && q.state !== 'pit') { b.pose(p); p.hang = q.hang = damp(q.hang, clamp(p.phi / .92 + clamp(b.pt - b.phi, -.4, .4) * .9, -1, 1), 7, dt); p.tuck = b.tuck; p.brake = q.brake = damp(q.brake, clamp(-b.ax / 9, 0, 1), 9, dt); }
      else {
        const a = T.at(q.s), h = T.height(q.s, q.d); p.x = a.x + a.rx * q.d; p.z = a.z + a.rz * q.d; p.y = h; p.psi = a.h - Math.atan2(q.dv, Math.max(4, v)) * (v > .5 ? 1 : 0); p.phi = q.phi * 1.07; p.slope = (T.Y[(a.i + 3) % T.n] - T.Y[(a.i - 3 + T.n) % T.n]) / (6 * T.ds);
        p.hang = q.hang = damp(q.hang, clamp(p.phi / .9, -1, 1), 6, dt); p.brake = q.brake = damp(q.brake, clamp(-q.ax / 9, 0, 1), 7, dt); p.tuck = q.tuck = damp(q.tuck, q.ax > -1 && Math.abs(q.phi) < .3 && v > 35 ? 1 : 0, 3.5, dt); p.th = q.th = 0; p.steer = damp(p.steer, clamp(1.44 * T.K[a.i] * .6, -.3, .3), 8, dt); p.sf = clamp(-q.ax * .05, -.4, .55); p.sr = clamp(q.ax * .04, -.4, .4);
      }
      q.wf += v / .3 * dt; q.wr += (me ? b.wr : v / .32) * dt; p.wf = q.wf % 6.2832; p.wr = q.wr % 6.2832; { // gestos: pierna fuera en las frenadas fuertes, pie apoyado al estar parado y saludo al acabar
        const brk = me ? clamp(-b.ax / 9, 0, 1) : clamp(-q.ax / 9, 0, 1), up = 1 - smooth(.3, .7, Math.abs(p.phi)), c = brk > .3 || Math.abs(q.leg || 0) > .02 ? T.cornerAt(q.s + 50) : null, want = c && v > 14 && q.state === 'ride' ? smooth(.42, .72, brk) * up * (c.dir > 0 ? -1 : 1) : 0;
        q.leg = damp(q.leg || 0, want, want ? 5 : 3.4, dt); p.leg = Math.abs(q.leg) > .015 ? q.leg : 0;
        q.foot = damp(q.foot === undefined ? (v < 1 ? 1 : 0) : q.foot, v < 1.6 && q.state !== 'pit' ? 1 : 0, v < 1.6 ? 6 : 4, dt); p.foot = q.foot > .01 ? q.foot : 0; if (p.foot) p.phi -= .055 * p.foot;
        q.wave = damp(q.wave || 0, q.state === 'done' && this.mode === 'race' && Math.abs(q.phi) < .35 && noise2(this.t * .3, q.seed) > .38 ? 1 : 0, 4, dt); p.wave = q.wave > .01 ? q.wave : 0; p.waveS = Math.sin(this.t * 8 + q.seed);
      }
      p.look = clamp(p.hang * .55 + (me ? this.lookYaw || 0 : 0), -1.2, 1.2);
      G.ridePose(p, this.poses, off);
      if (this.phase === 'grid' && v < .1) this.foot(p, off);
    }
    foot(p, off) {}
    // Contrarreloj: graba tu vuelta ocho veces por segundo y mueve el fantasma con la mejor
    phantom() {
      const y = this.you, H = .125, g = this.o.ghost, q = this.riders[1]; if (y.lap < 0) return; const t = this.clock - y.lapT0; if (this.gl !== y.lap) { const lt = y.last; if (this.gl !== undefined && this.gr && !this.gcut && !this.gfall && lt > 20 && (!g || lt < g.t)) { this.o.ghost = { t: +lt.toFixed(3), a: this.gr }; this.ev('ghost', { t: lt, old: g ? g.t : 0 }); } this.gl = y.lap; this.gr = []; this.gfall = false; } this.gcut = y.cut; if (y.state !== 'ride') this.gfall = true;
      while (this.gr.length / 4 * H <= t && this.gr.length < 9600) this.gr.push(Math.round(y.s * 10), Math.round(y.d * 100), Math.round(y.v * 10), Math.round(y.phi * 100)); const G2 = this.o.ghost; if (!q) return; if (!G2) { q.state = 'away'; return; } const x = t / H, i = Math.floor(x), k = x - i, a = G2.a; if ((i + 2) * 4 > a.length) { q.state = 'away'; return; } let s0 = a[i * 4], s1 = a[i * 4 + 4]; if (s1 < s0 - 1000) s1 = s0; const L = c => lerp(a[i * 4 + c], a[i * 4 + 4 + c], k); q.state = 'phantom'; q.s = mod(lerp(s0, s1, k) / 10, this.T.len); q.d = L(1) / 100; q.v = L(2) / 10; q.phi = L(3) / 100; q.dv = 0; q.ax = 0;
      let e = q.s - y.s; if (e < -this.T.len / 2) e += this.T.len; if (e > this.T.len / 2) e -= this.T.len; this.gd = e / Math.max(12, y.v);
    }
  };
}
