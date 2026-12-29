// Dinámica de la moto del jugador: modelo de dos ruedas con inclinación, transferencia de carga,
// neumáticos con deslizamiento combinado, temperatura, desgaste, electrónica y pérdida de control.
{
  const { clamp, lerp, smooth, damp, GRAV: g } = G;

  G.TYRES = {
    soft: { name: 'Blando', col: '#e8433a', mu: 1.60, opt: 92, range: 40, wear: 1.75, heat: 1.12 },
    med: { name: 'Medio', col: '#f5c518', mu: 1.565, opt: 100, range: 40, wear: 1.0, heat: 1 },
    hard: { name: 'Duro', col: '#f2f2f2', mu: 1.53, opt: 108, range: 38, wear: .6, heat: .93 },
    rain: { name: 'Lluvia', col: '#3f8fe0', mu: 1.24, opt: 62, range: 48, wear: .9, heat: 1.1, rain: true }
  };
  G.GEARS = [0, 143, 188, 232, 276, 319, 366].map(v => v / 3.6);        // velocidad de cada marcha a régimen máximo
  G.RPM_MAX = 18000;

  // Agarre disponible según superficie, agua, compuesto, temperatura y desgaste.
  G.gripAt = (T, W, s, d, ty, temp, wear, v, out) => {
    const sf = T.surface(s, d), wet = W.wet, dl = d - T.lin(T.line, s);
    const pud = T.puddle(s, d) * smooth(.35, .95, wet);
    const loc = clamp(wet * (1 - W.lineDry * .85 * Math.exp(-dl * dl / 5)) + pud * .5, 0, 1.3);
    let mu;
    if (ty.rain) mu = lerp(ty.mu, 1.10, smooth(.05, .4, loc)) - .1 * smooth(.6, 1.2, loc);
    else mu = ty.mu * lerp(1, .45, smooth(.03, .55, loc)) - .08 * smooth(.6, 1.2, loc);
    const off = Math.abs(dl) - 2.2; if (off > 0) mu *= 1 - .035 * Math.min(1, off / 3) * (1 - wet);   // fuera de la trazada hay polvo
    if (sf === 'kerb') mu *= lerp(.95, .66, Math.min(1, loc * 2));
    else if (sf === 'paint') mu *= lerp(.92, .62, Math.min(1, loc * 2));
    else if (sf === 'grass') mu = lerp(.5, .3, Math.min(1, wet * 1.5));
    else if (sf === 'gravel') mu = .46;
    const c = T.gnd && T.gnd.get(s, d); out.oil = 0; out.loose = 0; if (c) { if (sf === 'grass') mu *= 1 - c.m * lerp(.22, .4, wet); else if (sf !== 'gravel') { mu *= (1 - .3 * c.g) * (1 - .6 * c.o); out.oil = c.o; out.loose = c.g; } }   // barro, tierra suelta y aceite
    const dt = (temp - ty.opt) / ty.range;
    mu *= dt < 0 ? 1 - .24 * Math.min(1.35, dt * dt) : 1 - .13 * Math.min(1.6, dt * dt);
    mu *= 1 - .2 * Math.pow(clamp(wear, 0, 1), 1.6);
    if (pud > .25 && v > 38) mu *= 1 - smooth(38, 75, v) * smooth(.25, .9, pud) * (ty.rain ? .42 : .72);  // aquaplaning
    out.surf = sf; out.pud = pud; out.loc = loc; out.mu = mu; return mu;
  };

  // Curva del neumático: pico en 1, después cae hacia el rozamiento deslizante.
  const f = r => r < 1 ? r * (1.5 - .5 * r * r) : 1 - .27 * smooth(1, 4.2, r);
  const M = 247, L = 1.44, A = .74, B = .70, HCG = .60, IZ = 32, ITOT = 26 + M * HCG * HCG, IYY = 34 + M * (B * B + HCG * HCG);
  G.BIKE = { M, L, A, B, HCG };

  // Prestaciones: categoría x equipo x mejoras del modo carrera (x). mu agarre, pw motor, brk frenos, wear desgaste, rate agilidad, rain lluvia, start salida, calm control
  G.spec = (team, cl, x) => { const k = team === undefined || !G.TEAMS[team] ? [1, 1, 1, 1] : G.TEAMS[team].k, c = cl || G.CLASSES.gp, u = Object.assign({ pw: 1, mu: 1, brk: 1, wear: 1, rate: 1, rain: 1, start: 1, calm: 1 }, x); return { pw: c.pw * k[0] * u.pw, vk: c.vk, mu: c.mu * (1 + (k[1] - 1) * .7) * u.mu, brk: k[2] * u.brk, wear: k[3] * u.wear, rate: u.rate, rain: u.rain, start: u.start, calm: u.calm }; };

  G.Bike = class {
    constructor(T, W, sp) { this.T = T; this.W = W; this.sp = sp || G.spec(); this.gr = G.GEARS.map(v => v * this.sp.vk); this.loc = {}; this.gF = {}; this.gR = {}; this.reset(0, 0, 0); this.setTyres('med'); this.fuel = 1; this.burn = .0002; this.tdirt = 0; this.damage = new G.Damage(); }
    setTyres(id) { this.tyId = id; this.ty = G.TYRES[id]; const t = this.ty.rain ? 45 : 72; this.temp = { fl: t, fr: t, rl: t + 6, rr: t + 6 }; this.wearF = 0; this.wearR = 0; this.tdirt = 0; }
    reset(s, d, v) {
      const p = this.T.at(s); this.x = p.x + p.rx * d; this.z = p.z + p.rz * d; this.psi = p.h; this.s = G.mod(s, this.T.len); this.d = d; this.loc = { i: p.i };
      this.y = this.T.height(s, d); this.u = v; this.chi = p.h; this.beta = 0; this.dbeta = 0; this.syr = 0; this.vx = v; this.vy = 0; this.r = 0; this.phi = 0; this.pt = 0; this.dphi = 0; this.th = 0; this.dth = 0; this.lt = 0; this.dlt = 0;
      this.wf = v / .3; this.wr = v / .32; this.syf = 0; this.gear = v > 5 ? this.bestGear(v) : 1; this.shift = 0; this.rpm = 4000; this.thr = 0; this.brk = 0; this.rbrk = 0; this.ax = 0; this.ay = 0;
      this.slideHold = 0; this.rhoR = 0; this.rhoF = 0; this.crash = null; this.tcOn = 0; this.absOn = 0; this.awOn = 0; this.steer = 0; this.bump = 0; this.scrape = 0; this.saveT = 0; this.event = null; this.hang = 0; this.tuck = 0; this.pitch = 0; this.brakeT = 260; this.wob = 0; this.contact = 0;
      this.kapR = 0; this.kapF = 0; this.phi0 = 0;
    }
    bestGear(v) { for (let i = 1; i < 6; i++) if (v < this.gr[i] * .955) return i; return 6; }
    get speed() { return this.u; }
    // Velocidad en el mundo y cambio brusco (choques)
    get wx() { return this.u * Math.sin(this.chi); } get wz() { return this.u * Math.cos(this.chi); }
    push(dx, dz) { const x = this.wx + dx, z = this.wz + dz, u = Math.hypot(x, z); if (u > .5) { const c = Math.atan2(x, z), e = G.wrapPi(c - this.chi); this.chi += e; this.beta += e * .6; this.psi = this.chi - this.beta; } this.u = u; }

    // inp: { lean -1..1, thr 0..1, brk 0..1, rear 0..1, up, down }
    // as: { tc 0..3, abs, aw, auto, lean (límite de inclinación asistido), wear }
    step(dt, inp, as) {
      const dg = this.damage; if (dg.ecu > .5 && (as.tc || as.abs)) as = Object.assign({}, as, { tc: 0, abs: false });
      const T = this.T, W = this.W, ty = this.ty, v = Math.max(this.u, .05), spd = Math.max(v, 3);
      T.locate(this.x, this.z, this.loc); this.s = this.loc.s; this.d = this.loc.d;
      const i = this.loc.i, n = T.n;
      // ---- mandos con inercia humana ----
      this.thr = damp(this.thr, inp.thr, inp.thr > this.thr ? 11 : 22, dt);
      this.brk = damp(this.brk, inp.brk, inp.brk > this.brk ? 13 : 24, dt);
      this.rbrk = damp(this.rbrk, inp.rear, 16, dt);
      // ---- terreno ----
      const i2 = (i + 3) % n, i0 = (i - 3 + n) % n, slope = (T.Y[i2] - T.Y[i0]) / (6 * T.ds), curvV = (T.Y[(i + 7) % n] - 2 * T.Y[i] + T.Y[(i - 7 + n) % n]) / (49 * T.ds * T.ds);
      const bank = Math.abs(this.d) < T.hw[i] + 2 ? T.bank[i] : 0;
      this.slope = slope; this.bank = bank;
      const side = this.phi >= 0, tF = side ? this.temp.fr : this.temp.fl, tR = side ? this.temp.rr : this.temp.rl, lean = Math.abs(this.phi), mid = 1 - smooth(.2, .7, lean);
      const TF = lerp(tF, (this.temp.fl + this.temp.fr) / 2, mid), TR = lerp(tR, (this.temp.rl + this.temp.rr) / 2, mid);
      const hx = Math.sin(this.psi), hz = Math.cos(this.psi);
      const off = this.surf === 'gravel' || this.surf === 'grass', gk = off ? 1 + .45 * (as.lean || 0) : 1;
      this.tdirt = off ? Math.min(1, (this.tdirt || 0) + v * dt * (this.surf === 'grass' && W.wet > .3 ? .09 : .05)) : (this.tdirt || 0) * Math.exp(-v * dt / 75);   // las gomas salen sucias y se limpian rodando
      const gm = this.sp.mu * (1 - .2 * this.tdirt * (off ? 0 : 1)) * lerp(1, this.sp.rain, smooth(.05, .5, W.wet)), muF = dg.kF * gm * gk * G.gripAt(T, W, this.s + A, this.d, ty, TF, this.wearF, v, this.gF), muR = dg.kR * gm * gk * G.gripAt(T, W, this.s - B, this.d, ty, TR, this.wearR, v, this.gR);
      this.surf = this.gF.surf;
      // baches: pianos y fuera de pista
      const rough = this.surf === 'kerb' ? .55 : this.surf === 'gravel' ? 1 : this.surf === 'grass' ? .8 : .045;
      this.bumpP = (this.bumpP || 0) + v * dt; const bm = (G.noise2(this.bumpP * (this.surf === 'kerb' ? 1.3 : .45), 3.3) - .5) * 2 * rough * smooth(2, 25, v);
      this.bump = bm; const vib = dg.vib; if (vib > .05) this.wob = Math.max(this.wob, vib * .55 * smooth(6, 40, v));
      // ---- cargas ----
      const q = .5 * 1.2 * v * v, down = q * .10 * dg.kDown * (1 - .35 * (this.slip || 0)), nz = clamp(1 + v * v * curvV / g, .35, 1.7);
      const tuck = this.tuck = damp(this.tuck, inp.thr > .85 && lean < .35 && inp.brk < .05 && v > 30 ? 1 : 0, 4, dt);
      const Mx = M * (.935 + .065 * this.fuel);   // el depósito se vacía y la moto pierde unos 16 kg
      const drag = q * (lerp(.36, .285, tuck) * dg.kDrag) * (1 - (this.slip || 0) * .38);
      const h = HCG * Math.cos(this.phi), ltGoal = M * (this.fx || 0) * h / L;
      const wn = 21, zt = .55; this.dlt += (wn * wn * (ltGoal - this.lt) - 2 * zt * wn * this.dlt) * dt; this.lt += this.dlt * dt;
      const mg = M * g * nz;
      let Fzf = mg * B / L - this.lt + down * .62 + drag * -.12 + bm * mg * .28, Fzr = mg * A / L + this.lt + down * .38 + drag * .12 - bm * mg * .22;
      const liftF = this.th > .004, liftR = this.th < -.004;
      if (Fzf < 0) { Fzr += Fzf; Fzf = 0; } if (Fzr < 0) { Fzf += Fzr; Fzr = 0; }
      if (liftF) { Fzf = 0; Fzr = mg + down; } if (liftR) { Fzr = 0; Fzf = mg + down; }
      this.Fzf = Fzf; this.Fzr = Fzr;
      const capF = Math.max(1, muF * Fzf), capR = Math.max(1, muR * Fzr);
      const muAvg = (capF + capR) / (Fzf + Fzr + 1);
      // ---- objetivo de inclinación del piloto ----
      const phiGrip = Math.atan(muAvg * .985 + bank);
      // el tope del mando se acerca a lo que el piloto nota que aguanta la goma; con pocas ayudas tarda en notarlo y se pasa
      this.phiG = damp(this.phiG ?? phiGrip, phiGrip, lerp(1.6, 40, as.lean || 0), dt); let phiMax = Math.min(1.035, lerp(1.035, this.phiG * lerp(1.0, .97, as.lean || 0), .62 + .38 * (as.lean || 0)));
      phiMax = Math.min(phiMax, lerp(.1, 1.035, smooth(2, 13, v)));
      const li = clamp(inp.lean, -1, 1), sh = Math.sign(li) * (Math.abs(li) * .72 + li * li * .28);
      let phiT = sh * phiMax + dg.bend * .07 * smooth(3, 20, v) + (vib > .05 ? (G.noise2(this.bumpP * .6, 9) - .5) * vib * .09 * smooth(8, 45, v) : 0);
      if (as.lean > 0 && (this.brk > .05)) phiT *= 1 - .45 * as.lean * this.brk * smooth(.2, .7, lean);
      const rate = dg.kRate * this.sp.rate * (1 - .17 * (this.tired || 0)) * lerp(3.4, 1.75, smooth(20, 90, v)) * (off ? .6 : 1);
      this.pt = clamp(phiT, (this.pt ?? 0) - rate * dt * 1.25, (this.pt ?? 0) + rate * dt * 1.25); if (Math.abs(this.pt - this.phi) > .5) this.pt = this.phi + Math.sign(this.pt - this.phi) * .5;
      const wind = W.gust * Math.sin((W.windDir || 0) - this.psi) * .012 * smooth(20, 80, v);
      const rearL = clamp(Fzr / (mg * .32), 0, 1), dm = lerp(4.6, 7.5, rearL), ddT = clamp(34 * (this.pt - this.phi) - 10.5 * this.dphi, -dm, dm);
      // aceleración lateral que equilibra (o acelera) el balanceo: si hace falta, contramanillar
      const cph = Math.max(.25, Math.cos(this.phi));
      const body = clamp(ddT * .5, -2.3, 2.3);                  // el piloto mueve su cuerpo y ayuda a tumbar o levantar
      const aReq = g * nz * Math.tan(clamp(this.phi, -1.2, 1.2)) - ITOT * (ddT - body) / (M * HCG * cph);
      const FReq = M * (aReq - g * bank);
      const uL = lerp(1.04, .97, as.lean || 0), shF = Fzf / (Fzf + Fzr + 1), dFf = clamp(FReq * shF, -capF * uL, capF * uL), dFr = clamp(FReq * (1 - shF), -capR * uL, capR * uL);   // cada eje reparte según su carga
      // ---- rueda trasera: deslizamiento longitudinal por el motor y lateral por el derrape (beta) ----
      const kR = (this.wr * .32 - v) / Math.max(v, 4); this.kapR = kR; const sxr = kR / .1, sb = this.beta / .115;
      let syr = this.syr + sb; const rr = Math.hypot(sxr, syr) + 1e-6; this.rhoR = rr;
      const fr = f(rr) / rr; let Fxr = capR * fr * sxr, Fyr = capR * fr * syr; if (liftR) { Fxr = 0; Fyr = 0; }
      { const u0 = clamp(dFr / capR, -1.3, 1.3), e = u0 - Fyr / capR, ff = 2 * Math.sin(Math.asin(clamp(u0, -1, 1)) / 3) - sb;
        this.syr = rr < 1.3 ? damp(this.syr, clamp(ff + e * .5, -1.05, 1.05), 60, dt) : clamp(this.syr + e * 12 * dt, -1.05, 1.05);
        if (this.syr * dFr < 0) this.syr = damp(this.syr, 0, 80, dt); }
      // ---- rueda delantera: el piloto busca la fuerza con el manillar ----
      const kF = (this.wf * .3 - v) / Math.max(v, 4); this.kapF = kF; const sxf = kF / .1;
      const uReq = clamp(dFf / capF, -1.6, 1.6), rf0 = Math.hypot(sxf, this.syf) + 1e-6, uAct = f(rf0) * this.syf / rf0;
      if (Math.abs(uReq) < 1 && rf0 < 1.3) { const ff = 2 * Math.sin(Math.asin(uReq) / 3); this.syf = damp(this.syf, ff + (uReq - uAct) * .5, 60, dt); }
      else this.syf += clamp((uReq - uAct) * 22, -11, 11) * dt;
      const cl = as.lean > .7 ? 1.25 : 4; this.syf = clamp(this.syf, -cl, cl);
      const rf = Math.hypot(sxf, this.syf) + 1e-6; this.rhoF = rf; const ff2 = f(rf) / rf;
      let Fxf = capF * ff2 * sxf, Fyf = capF * ff2 * this.syf; if (liftF) { Fxf = 0; Fyf = 0; }
      const alR = this.beta;
      // ---- motor, cambio y electrónica ----
      if (this.shift > 0) this.shift -= dt;
      if (as.auto) {
        const vw = this.wr * .32; if (this.shift <= 0) {
          if (this.gear < 6 && vw > this.gr[this.gear] * .965 && lean < 1.2) { this.gear++; this.shift = .16 + .5 * dg.shift; this.event = 'up'; }
          else if (this.gear > 1 && v < this.gr[this.gear - 1] * (this.brk > .1 ? .86 : .74)) { this.gear--; this.shift = .2 + .3 * dg.shift; this.event = 'down'; }
        }
      } else if (this.shift <= 0) {
        if (inp.up && this.gear < 6) { this.gear++; this.shift = .12 + .5 * dg.shift; this.event = 'up'; }
        if (inp.down && this.gear > 1 && v < this.gr[this.gear - 1] * 1.06) { this.gear--; this.shift = .14 + .3 * dg.shift; this.event = 'down'; }
      }
      const gv = this.gr[this.gear]; let rpm = this.wr * .32 / gv * G.RPM_MAX; if (v < 14 && this.thr > .1) rpm = Math.max(rpm, lerp(5200, 11500, this.thr)); rpm = Math.max(rpm, 3600); this.rpm = damp(this.rpm, rpm, 40, dt);
      const x = rpm / G.RPM_MAX, tq = clamp(.42 + 1.05 * x - .47 * Math.pow(x, 3), 0, 1.02) * (x > 1.0 ? Math.max(0, 1 - (x - 1.0) * 40) : 1);
      const Fmax = Math.min(204000 * this.sp.pw / gv * tq, (2750 + this.gear * 240) * Math.sqrt(this.sp.pw)) * dg.kPow;
      let thr = this.shift > .1 && this.event !== 'down' ? this.thr * .1 : this.thr;
      const uyR = Math.min(1, Math.abs(Fyr) / capR), room = Math.sqrt(Math.max(0, 1 - uyR * uyR));
      let tc = 0;
      if (as.tc > 0) {                                           // control de tracción: límite de deslizamiento + mapa por inclinación
        const lim = [9, .115, .085, .06][as.tc]; tc = clamp((kR - lim) / .05, 0, 1);
        const pred = capR * Math.max(.1, room) * [9, 1.12, .93, .82][as.tc]; const over = thr * Fmax - pred; if (over > 0) tc = Math.max(tc, clamp(over / (thr * Fmax + 1), 0, .95));
        if (Math.abs(alR) > .1) tc = Math.max(tc, clamp((Math.abs(alR) - .1) * 5 * as.tc / 3, 0, .8));
      }
      this.tcOn = damp(this.tcOn, tc > .12 && thr > .3 ? 1 : 0, 14, dt); thr *= 1 - tc;
      let aw = 0; if (as.aw > 0 && (this.th > .015 || Fzf < mg * .13)) aw = clamp(as.aw * (.1 + 2.2 * Math.max(0, .13 - Fzf / mg) * (1 + 2 * lean) + this.th * 5 + this.dth * .9), 0, .95);
      this.awOn = damp(this.awOn, aw > .1 && thr > .3 ? 1 : 0, 10, dt); thr *= 1 - aw;
      const eb = this.shift > 0 && this.event === 'down' ? 60 : lerp(420, 260, as.tc / 3) * x * (1 - this.thr);     // retención del motor
      let Fd = thr * Fmax - Math.min(eb, as.tc > 0 ? capR * lerp(.25, .5, room) : capR * .8) * (kR < -.05 ? .15 : 1) * smooth(1, 6, v);
      let rb = this.rbrk * 1500; if (as.abs) rb = Math.min(rb, capR * .7 * room) * (kR < -.06 ? .1 : 1);
      const imp = (w, R, I, Tq, F0, cap, u) => { const C = 1.5 * cap / .1 / Math.max(v, 4) * R * (u > 1.6 ? .15 : 1); return w + dt * (Tq - F0 * R) / I / (1 + dt * R * C / I); };
      this.wr = Math.max(0, imp(this.wr, .32, 1.5, Fd * .32 - (v > .5 || this.wr > 1 ? rb * .32 : 0), Fxr, capR, rr));
      let bf = this.brk * 3650 * this.sp.brk * dg.kBrk * (1 - .1 * (this.tired || 0)); this.brakeT = damp(this.brakeT, 150 - W.rain * 60 + bf * v * .0052, bf > 300 ? .42 : .13 + v * .0012, dt); bf *= lerp(.8, 1, smooth(140, 300, this.brakeT)) * (1 - .16 * smooth(800, 980, this.brakeT));   // carbono: frío no muerde, pasado de temperatura se desvanece
      let abs = 0; if (as.abs) { if (kF < -.075) abs = clamp((-kF - .075) * 18, 0, .85); const uyF = Math.min(1, Math.abs(Fyf) / capF), mx = capF * .95 * Math.max(.1, Math.sqrt(1 - uyF * uyF)); if (bf > mx) { abs = Math.max(abs, 1 - mx / bf); } if (Fzr < mg * .07 || this.th < -.01) abs = Math.max(abs, .32 + clamp(-this.th * 4, 0, .6)); }
      this.absOn = damp(this.absOn, abs > .2 && this.brk > .3 ? 1 : 0, 14, dt); bf *= 1 - abs;
      this.wf = Math.max(0, imp(this.wf, .3, .5, v > .3 || this.wf > 1 ? -bf * .3 : 0, Fxf, capF, rf));
      // ---- fuerzas totales ----
      const mudk = T.gnd && this.surf === 'grass' ? (T.gnd.get(this.s, this.d) || {}).m || 0 : 0, soft = this.surf === 'gravel' ? 1500 + v * 26 : this.surf === 'grass' ? 420 + v * 5 + mudk * 500 + W.wet * 160 : 26 + v * .6;
      let Fx = Fxf + Fxr - drag - soft * smooth(.2, 2, v) - M * g * slope - Math.abs(Fyf) * Math.min(.2, Math.abs(this.syf) * .035);
      this.fx = damp(this.fx || 0, (Fxf + Fxr) / M, 60, dt);
      const ay = (Fyf + Fyr) / M + g * bank + wind * g; this.ay = damp(this.ay, ay, 20, dt); this.ax = damp(this.ax, Fx / Mx, 20, dt);
      this.u = Math.max(0, this.u + Fx / Mx * dt);
      if (this.u < .4 && inp.thr < .05) this.u = damp(this.u, 0, 6, dt);
      const kl = smooth(2.5, 8, v);
      // derrape: si la trasera no da la fuerza pedida, la moto rota hacia dentro de la curva
      const def = liftR ? 0 : dFr - Fyr;
      const skill = 8 + 16 * smooth(30, 10, v) + as.tc * 3 + (as.lean || 0) * (off ? 45 : 14);
      this.dbeta += (B * def / IZ * 1.15 - (3.2 + as.tc) * this.dbeta - skill * this.beta * (rr < 1.4 ? 2.2 : 1)) * dt * kl; this.dbeta = clamp(this.dbeta, -5, 5);
      this.beta = lerp(damp(this.beta, 0, 10, dt), this.beta + this.dbeta * dt, kl);
      const pr = kl * ay / spd + (1 - kl) * li * v / 4.2;
      this.chi -= pr * dt; this.r = damp(this.r, pr + this.dbeta, 30, dt); this.psi = this.chi - this.beta;
      this.vx = this.u * Math.cos(this.beta); this.vy = -this.u * Math.sin(this.beta);
      // balanceo como péndulo invertido
      const dd = (M * g * nz * HCG * Math.sin(this.phi) - M * (ay) * HCG * cph) / ITOT;
      const over = Math.max(0, Math.abs(this.phi) - phiGrip * .97), aid = -Math.sign(this.phi) * as.lean * Math.min(8.5, over * 60 + (over > 0 ? Math.max(0, this.dphi * Math.sign(this.phi)) * 6 : 0));
      this.dphi += (kl * (dd + body + aid) + (1 - kl) * (-70 * this.phi - 15 * this.dphi)) * dt + bm * .35 * dt * Math.sign(this.phi || 1) * (rough > .3 ? 6 : 0);
      this.phi += this.dphi * dt;
      // cabeceo: caballito e invertido
      if (this.th > 0) {   // sin caballitos: la rueda delantera no se levanta
        this.th = 0; this.dth = 0;
      } else if (this.th < 0 || (Fzr <= 0 && Fxf < 0)) {
        const c = Math.cos(this.th), sn = Math.sin(-this.th), hh = HCG * c * Math.cos(this.phi) + A * sn, aa = A * c - HCG * sn;
        this.dth -= ((-Fxf * hh - (mg + down * .5) * aa) / IYY + .9 * this.dth) * dt; this.th += this.dth * dt; if (this.th >= 0) { this.th = 0; this.dth = 0; }
      }
      // posición
      this.x += this.u * Math.sin(this.chi) * dt; this.z += this.u * Math.cos(this.chi) * dt;
      const yT = T.height(this.s, this.d); this.y = Math.abs(yT - this.y) > 2 ? yT : damp(this.y, yT, 45, dt);
      // ---- temperatura y desgaste ----
      const slF = Math.min(4, rf) * capF * f(rf) * .012, slR = Math.min(4, rr) * capR * f(rr) * .012, base = lerp(W.trackT, W.airT, W.wet * .8), cool = (.014 + .00042 * v) * (1 + W.wet * .9) * (1 - .3 * (this.slip || 0)), kk = dt * ty.heat;   // a rebufo llega menos aire y la goma se calienta
      const hot = (key, sl, on, ot) => { this.temp[key] = clamp(this.temp[key] + (this.temp[ot] - this.temp[key]) * .018 * dt + kk * (sl * on * smooth(1, 12, v) + v * .012) - dt * cool * (this.temp[key] - base), 5, 170); };
      const wl = .5 + .5 * smooth(-.35, -.05, -this.phi), wrg = .5 + .5 * smooth(-.35, -.05, this.phi), lz = smooth(.15, .6, lean);
      hot('fl', slF * .21, side ? 1 - lz : 1, 'fr'); hot('fr', slF * .21, side ? 1 : 1 - lz, 'fl'); hot('rl', slR * .15, side ? 1 - lz : 1, 'rr'); hot('rr', slR * .15, side ? 1 : 1 - lz, 'rl');
      const wk = dt * as.wear * this.sp.wear * ty.wear * (ty.rain ? lerp(3.4, .8, smooth(.05, .3, W.wet)) : 1) * smooth(1, 10, v);
      this.wearF = Math.min(1, this.wearF + wk * (.35 + .65 * rf * rf * .8 + Math.max(0, rf - 1) * 2) * .0026); this.wearR = Math.min(1, this.wearR + wk * (.35 + .65 * rr * rr * .8 + Math.max(0, rr - 1) * 2.4) * .0032);
      this.fuel = Math.max(0, this.fuel - dt * this.thr * this.burn);
      // ---- pérdida de control ----
      this.steer = damp(this.steer, clamp(L * this.r / spd + this.vy / spd * .8 - this.syf * .02, -.45, .45), 18, dt);
      this.phi0 = damp(this.phi0, this.phi, 3, dt);
      this.checkLoss(dt, alR, v, rr, rf, as);
      if (this.saveT > 0) this.saveT -= dt;
      return this;
    }

    checkLoss(dt, alR, v, rr, rf, as) {
      const lean = Math.abs(this.phi), vs = Math.abs(v * Math.tan(clamp(alR, -1, 1)));
      this.lossF = damp(this.lossF || 0, Math.max(0, rf - 1), 5, dt); this.lossR = damp(this.lossR || 0, Math.max(0, rr - 1), 5, dt);
      if (vs > 4.6 && Math.abs(alR) > .15 && rr > 1.15) this.slideHold = Math.max(this.slideHold, vs);
      // Highside: la trasera cruzada recupera agarre de golpe y la energía lateral pasa al balanceo
      if (this.slideHold > 0) {
        const back = this.slideHold - vs, regain = rr < 1.32 || (this.thr < .25 && this.kapR < .03);
        if (regain && vs > 3.4 && Math.abs(alR) > .09 && lean > .3 && this.gR.surf !== 'gravel' && this.gR.surf !== 'grass') {
          const kick = vs * .95 * clamp(this.gR.mu / 1.45, .35, 1.05);
          this.slideHold = 0;
          if (kick > 5.2) { this.dphi -= Math.sign(this.phi) * kick; return this.fall('highside', 'La rueda trasera ha derrapado y ha recuperado el agarre de golpe'); }
          this.dphi -= Math.sign(this.phi) * kick * .42; this.wob = 1; this.saveT = 1.2; this.event = 'save';
        } else if (vs < 2.5 || back > 6) this.slideHold = 0;
      }
      this.wob = Math.max(0, this.wob - dt * 1.4);
      if (lean > 1.085 && !this.scraping) { this.scraping = true; } else if (lean < 1.0 && this.scraping) { this.scraping = false; if (!this.crash) { this.saveT = 1.2; this.event = 'save'; } }
      this.scrape = smooth(.93, 1.06, lean);
      if (lean > 1.17) return this.fall('lowside', this.lossF > this.lossR ? 'Se ha cerrado la dirección: la rueda delantera ha perdido agarre' : 'La rueda trasera se ha ido y la moto ha caído al suelo', this.lossF > this.lossR ? 'front' : 'rear');
      if (Math.abs(alR) > .85) return this.fall('lowside', 'La moto se ha cruzado por completo', 'rear');
      if (this.th > 1.12) return this.fall('loop', 'Demasiado gas: la moto se ha ido hacia atrás en el caballito');
      if (this.th < -.92) return this.fall('endo', 'Demasiado freno delantero: la moto ha dado la vuelta sobre la rueda delantera');
      if (this.surf === 'gravel' && v > 14 && lean > lerp(.42, .8, as.lean || 0)) return this.fall('lowside', 'La grava ha atrapado las ruedas con la moto inclinada', 'front');
    }
    fall(type, why, end) { if (!this.crash) this.crash = { type, why, end, v: this.speed, s: this.s, d: this.d, phi: this.phi, dphi: this.dphi }; return this.crash; }

    // Transformación visual: posición del punto de contacto, guiñada, inclinación y cabeceo
    pose(o) {
      o.x = this.x; o.y = this.y; o.z = this.z; o.psi = this.psi; o.phi = this.phi * 1.07; o.th = this.th; o.steer = this.steer + this.wob * .16 * Math.sin(performance.now() * .045) ;
      const mg = M * g; o.sf = clamp((this.Fzf || mg / 2) / mg - .49, -.5, .62) + this.bump * .1; o.sr = clamp((this.Fzr || mg / 2) / mg - .51, -.5, .5) - this.bump * .08; o.slope = this.slope; return o;
    }
  };

  // Piloto automático: persecución de un punto de la trazada y velocidad objetivo.
  G.autopilot = (b, prof, o = {}) => {
    const T = b.T, v = b.u, ld = 9 + v * (o.look ?? .62), s2 = b.s + ld, p = T.at(s2), dl = o.off ? o.off(s2) : T.lin(T.line, s2);
    const tx = p.x + p.rx * dl - b.x, tz = p.z + p.rz * dl - b.z, sn = Math.sin(b.chi), cs = Math.cos(b.chi);
    const lat = -tx * cs + tz * sn, k = 2 * lat / Math.max(20, tx * tx + tz * tz);
    const want = Math.atan(v * v * k / g), vT = (o.vmax ? Math.min(o.vmax, T.lin(prof, b.s + v * .12)) : T.lin(prof, b.s + v * .12)) * (o.pace || 1), e = vT - v - (b.th > .05 ? 20 * b.th : 0);
    return { want, lean: clamp(want / (o.phiMax || 1.0), -1, 1), thr: clamp(e * .55 + .35, 0, 1) * (e > -.8 ? 1 : 0), brk: clamp(-e * .22 - .08, 0, 1), rear: 0, vT };
  };
}
