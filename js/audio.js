// Sonido sintetizado: motor V4, viento, neumáticos, lluvia, truenos, público y golpes. No usa grabaciones.
{
  const { clamp, lerp, smooth } = G;
  // Un ciclo de motor (720°) con cuatro explosiones a intervalos irregulares, repetido con pequeñas variaciones.
  function engineLoop(ctx, rpm, load, seed) {
    const sr = 22050, cyc = Math.round(sr * 120 / rpm), nC = Math.max(10, Math.round(sr * .55 / cyc)), N = cyc * nC, b = ctx.createBuffer(1, N, sr), o = b.getChannelData(0), r = G.rng(seed); const fire = [0, .125, .278, .653], amp = [1, .84, .95, .78];
    const res = load ? [[310, .012, 1], [760, .006, .62], [1650, .0032, .36], [3300, .0015, .2]] : [[210, .016, 1], [520, .008, .4], [1200, .004, .16]];
    for (let c = 0; c < nC; c++) for (let f = 0; f < 4; f++) { const t0 = (c + fire[f] + (r() - .5) * (load ? .006 : .02)) * cyc, A = amp[f] * (.86 + r() * .28) * (load ? 1 : .55 + r() * .5); const L = Math.min(N, Math.round(sr * .034)); const ph = r() * .5; for (let k = 0; k < L; k++) { const t = k / sr; let v = 0; for (const [fr, d, g] of res) v += Math.sin(6.2832 * fr * t + ph) * Math.exp(-t / d) * g; v += (r() - .5) * (load ? .9 : .5) * Math.exp(-t / .0035); const i = (Math.floor(t0) + k + N) % N; o[i] += v * A; } }
    let m = 0; for (let i = 0; i < N; i++) m = Math.max(m, Math.abs(o[i])); for (let i = 0; i < N; i++) o[i] = Math.tanh(o[i] / m * 1.9) * .8; return b;
  }
  function noiseBuf(ctx, sec, brown) { const sr = 22050, N = Math.floor(sr * sec), b = ctx.createBuffer(1, N, sr), o = b.getChannelData(0); let l = 0; for (let i = 0; i < N; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + .025 * w) / 1.025; o[i] = l * 3.2; } else o[i] = w; } for (let i = 0; i < 900; i++) { const k = i / 900; o[i] = o[i] * k + o[N - 900 + i] * (1 - k); } return b; }

  G.Audio = class {
    constructor() {
      this.on = false; this.vol = .8; this.mus = .6; this.last = {}; this.tune = null; this.quiet = true; this.fixes = 0;
      document.addEventListener('visibilitychange', () => { if (!this.on) return; if (document.hidden) this.x.suspend().catch(() => { }); else this.wake(); }); for (const t of ['pageshow', 'focus']) addEventListener(t, () => this.wake());
      // El navegador solo deja sonar tras el primer toque
      const go = () => this.init(); for (const t of ['pointerup', 'touchend', 'keydown', 'click']) document.addEventListener(t, go, { capture: true, passive: true });
    }
    init() {
      if (this.on) { this.wake(true); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.small = matchMedia('(pointer:coarse)').matches; this.session();
      try {
        const x = this.x = new AC(), out = this.out = x.createGain(), cp = x.createDynamicsCompressor(); out.gain.value = this.vol; cp.threshold.value = -14; cp.ratio.value = 5; cp.release.value = .18; // los graves que un móvil no puede reproducir se quitan antes del compresor: si no, un trueno o un golpe bajaba todo lo demás
        const lo = x.createBiquadFilter(); lo.type = 'highpass'; lo.frequency.value = this.small ? 95 : 32; lo.Q.value = .6; out.connect(lo); lo.connect(cp); cp.connect(x.destination); this.an = x.createAnalyser(); this.an.fftSize = 256; cp.connect(this.an); this.ab = new Float32Array(256); this.sfx = x.createGain(); this.sfx.gain.value = this.quiet ? 0 : 1; this.sfx.connect(out); this.ui = x.createGain(); this.ui.gain.value = .5; this.ui.connect(out); this.bus = {}; for (const k of ['vE', 'vR', 'vF', 'vA']) { const b = this.bus[k] = x.createGain(); b.connect(this.sfx); }
        this.white = this.white || noiseBuf(x, 2.2); this.brown = this.brown || noiseBuf(x, 4, true); const eb = this.eb || (this.eb = {}); const loop = (buf, f, q, type = 'bandpass') => { const s = x.createBufferSource(); s.buffer = buf; s.loop = true; const fl = x.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = x.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.bus.vF); s.start(0, Math.random() * 1.5); return { s, f: fl, g }; };
        const R = this.refs = [4200, 8200, 13200]; this.eng = R.map((rpm, i) => [1, 0].map(ld => { const s = x.createBufferSource(); s.buffer = eb[i * 2 + ld] || (eb[i * 2 + ld] = engineLoop(x, rpm, ld, 11 + i * 7 + ld)); s.loop = true; const g = x.createGain(); g.gain.value = 0; s.connect(g); s.start(); return { s, g }; }));
        const lp = this.engLP = x.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000; lp.Q.value = .5; const pk = x.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1150; pk.gain.value = 5; pk.Q.value = .8; this.engG = x.createGain(); this.engG.gain.value = 0; for (const p of this.eng) for (const e of p) e.g.connect(lp); lp.connect(pk); pk.connect(this.engG); this.engG.connect(this.bus.vE);
        const rb = this.eng[1][0].s.buffer; this.riv = [0, 1, 2, 3].map(() => { const s = x.createBufferSource(); s.buffer = rb; s.loop = true; const f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; const g = x.createGain(); g.gain.value = 0; const p = x.createStereoPanner ? x.createStereoPanner() : x.createGain(); s.connect(f); f.connect(g); g.connect(p); p.connect(this.bus.vR); s.start(0, Math.random() * .4); return { s, f, g, p }; });
        this.wind = loop(this.brown, 420, .4, 'lowpass'); this.wind2 = loop(this.white, 1500, .5); this.skid = loop(this.white, 1050, 5); this.skid2 = loop(this.white, 640, 9); this.scr = loop(this.white, 2700, 1.4); this.grv = loop(this.brown, 900, .6); this.kerb = loop(this.brown, 170, 1.4); this.rainN = loop(this.white, 5200, .3); this.rain2 = loop(this.brown, 700, .5); this.crowd = loop(this.brown, 780, .8); this.crowd2 = loop(this.white, 1300, 1.2); this.spray = loop(this.white, 3300, .6); for (const l of [this.wind, this.wind2, this.rainN, this.rain2, this.crowd, this.crowd2]) { l.g.disconnect(); l.g.connect(this.bus.vA); } this.on = true; this.t = 0; this.setMix(this.mix);
        const old = this.mu; this.mu = new G.Music(x, out); if (old) { this.mu.pos = old.pos; if (old.cur) this.mu.pos[old.cur.n] = old.cur.b; } this.mu.out.gain.value = this.mus * this.mus * 1.5; clearInterval(this.bt); this.bt = setInterval(() => this.beat(), 110); this.stuck = this.tries = 0; this.ct = -1; x.onstatechange = () => { if (x === this.x && x.state !== 'running' && x.state !== 'closed') this.wake(); }; this.beat();
      } catch (e) { this.on = false; }
    }
    // Llamadas, notificaciones, auriculares o cambiar de app paran el sonido ('suspended', y en iPhone también 'interrupted'): se intenta reanudar siempre
    wake(tap) {
      if (!this.on || document.hidden) return; const x = this.x; if (x.state === 'running') { this.tries = 0; return; } if (x.state === 'closed') { this.remake(); return; }
      if (tap) this.tries++; const r = x.resume(); if (r && r.catch) r.catch(() => { }); if (this.tries > 2) this.remake();       // si ni tocando la pantalla vuelve, motor de sonido nuevo
    }
    remake() { const t = performance.now(); if (t - (this.rmT || -1e4) < 4000) return; this.rmT = t; this.fixes++; const o = this.x; this.on = false; clearInterval(this.bt); o.onstatechange = null; try { this.out.disconnect(); o.close().catch(() => { }); } catch (e) { } this.init(); }
    // Vigila que el sonido siga vivo: reloj parado o señal estropeada (NaN) obligan a rehacerlo
    guard() {
      const x = this.x; if (x.state !== 'running') { this.wake(); return; } this.tries = 0; if (x.currentTime === this.ct) { if (++this.stuck > 1) this.remake(); return; } this.ct = x.currentTime; this.stuck = 0;
      this.an.getFloatTimeDomainData(this.ab); for (const v of this.ab) if (v !== v || v > 1e6 || v < -1e6) { this.remake(); return; }
    }
    // En iPhone, el interruptor de silencio callaba el juego: se pide sonido de reproducción, o de llamada si el micrófono está abierto
    session(mic) { try { if (navigator.audioSession) navigator.audioSession.type = mic ? 'play-and-record' : 'playback'; } catch (e) { } }
    // Banda sonora: el juego dice qué momento es y aquí se cambia de tema
    beat() { if (!this.on || document.hidden) return; if ((this.gn = (this.gn || 0) + 1) % 9 === 0) { this.guard(); if (!this.on) return; } if (this.x.state !== 'running') return; const n = this.tune ? this.tune() : null; if (n !== undefined && this.mus > .01) this.mu.play(n); else if (this.mus <= .01) this.mu.play(null); this.mu.fill(this.x.currentTime + .45); }
    setMus(v) { this.mus = v; if (this.on) this.mu.out.gain.setTargetAtTime(v * v * 1.5, this.x.currentTime, .1); }
    duck(k) { if (this.on) this.mu.out.gain.setTargetAtTime(this.mus * this.mus * 1.5 * (k ? .35 : 1), this.x.currentTime, .15); }
    // volumen de cada grupo de sonidos
    setMix(o) { if (!o) return; this.mix = o; if (!this.on) return; const t = this.x.currentTime; for (const k in this.bus) this.bus[k].gain.setTargetAtTime(o[k], t, .05); this.ui.gain.setTargetAtTime(.5 * o.vU, t, .05); }
    setVol(v) { this.vol = v; if (this.on) this.out.gain.setTargetAtTime(v, this.x.currentTime, .05); }
    // Cambia un parámetro solo si hace falta y limpia de vez en cuando su cola de cambios: miles de órdenes acumuladas ahogaban el sonido en carreras largas
    to(p, v, tc = .04) {
      if (v !== v || v > 1e6 || v < -1e6) return; const l = p.v1; if (l !== undefined && Math.abs(v - l) <= Math.abs(l) * .004 + 1e-4) return; p.v1 = v; const t = this.x.currentTime;
      if ((p.n1 = (p.n1 || 0) + 1) > 300) { p.n1 = 0; const c = p.value; p.cancelScheduledValues(0); p.setValueAtTime(c, t); } p.setTargetAtTime(v, t, tc);
    }
    set(n, v, tc) { this.to(n.gain, v, tc); }
    hush(k) { this.quiet = !!k; if (this.on) this.sfx.gain.setTargetAtTime(k ? 0 : 1, this.x.currentTime, .12); }
    // st: {race, cam, right, attract, rate, onboard}
    update(dt, st) {
      if (!this.on) return; const x = this.x, now = x.currentTime, R = st.race, b = R.bike, y = R.you, W = R.W, rate = st.rate || 1; this.t += dt; const rideP = !st.attract && (y.state === 'ride' || y.state === 'grid' || y.state === 'pit' || y.state === 'done'); const sr = lerp(.45, 1, rate);
      // motor propio
      const rpm = clamp(b.rpm, 3500, 18600) * (1 + (Math.random() - .5) * .006), ld = clamp(b.thr * 1.15 * (b.shift > 0 && b.gear > 1 ? .25 : 1), 0, 1) * (1 - b.tcOn * .45 * (Math.sin(this.t * 95) > 0 ? 1 : .2)); const w = this.refs.map(r => Math.max(0, 1 - Math.abs(Math.log2(rpm / r)) / .72)), ws = w[0] + w[1] + w[2] || 1;
      this.eng.forEach((p, i) => p.forEach((e, k) => { this.to(e.s.playbackRate, clamp(rpm / this.refs[i], .3, 2.4) * sr, .018); this.set(e.g, w[i] / ws * (k ? (1 - ld) * .75 : ld * .95 + .05), .025); })); this.to(this.engLP.frequency, (900 + rpm * .32 + ld * 3600) * (st.onboard ? 1 : .8) * sr, .03); this.set(this.engG, rideP ? .34 + .2 * ld : 0, .06);
      // rivales más cercanos con Doppler
      const c = st.cam, ls = []; for (const q of R.riders) { if ((q === y && !st.attract) || (q.state !== 'ride' && q.state !== 'done' && q.state !== 'grid')) continue; const p = q.pp, dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz, p.y - c.y); if (d < 260) ls.push([d, q, dx, dz]); } ls.sort((a, b2) => a[0] - b2[0]);
      this.riv.forEach((v, i) => { const e = ls[i]; if (!e) { this.set(v.g, 0, .1); return; } const [d, q, dx, dz] = e, vv = q.v, gr = G.GEARS.findIndex((g, k) => k && g > vv) || 6, rp = vv < 3 ? 5200 + 2500 * Math.abs(Math.sin(this.t * 2 + q.i)) : clamp(vv / G.GEARS[gr < 0 ? 6 : gr], .45, 1) * 17200; const rv = (Math.sin(q.pp.psi) * vv - (st.camV ? st.camV.x : 0)) * dx / d + (Math.cos(q.pp.psi) * vv - (st.camV ? st.camV.z : 0)) * dz / d, dop = 340 / (340 + clamp(rv, -120, 120)); this.to(v.s.playbackRate, clamp(rp / this.refs[1] * dop, .3, 2.6) * sr, .05); this.to(v.f.frequency, 700 + 6500 / (1 + d * .06) * (q.ax > 0 ? 1 : .6), .06); this.set(v.g, (q.ax > -1 ? .42 : .26) / (1 + d * .11) * (st.attract ? 1.6 : 1) * smooth(260, 170, d), .06); if (v.p.pan) this.to(v.p.pan, clamp((dx * st.right.x + dz * st.right.z) / Math.max(5, d) * .85, -.9, .9), .06); });
      const v = rideP ? b.u : 0, sf = b.surf, hd = sf === 'asphalt' || sf === 'paint' || sf === 'kerb', wet = Math.max(W.lineWet, b.gR.pud || 0);
      this.set(this.wind.g, .75 * smooth(8, 95, v) ** 1.3 + W.gust * .05); this.to(this.wind.f.frequency, 260 + v * 9, .1); this.set(this.wind2.g, .13 * smooth(25, 95, v) ** 2 * (st.onboard ? 1.3 : .8));
      const sl = rideP && hd ? clamp(Math.max(b.rhoF - 1, (b.rhoR - 1) * .9) * 1.5, 0, 1) * smooth(3, 14, v) : 0; this.set(this.skid.g, sl * .5 * (1 - wet * .8), .03); this.set(this.skid2.g, sl * .55 * (1 - wet * .8), .03); this.to(this.skid.f.frequency, 850 + v * 7 + Math.random() * 90, .03); this.set(this.scr.g, rideP ? smooth(.55, 1, b.scrape) * .16 * smooth(8, 20, v) : 0, .03); this.set(this.grv.g, rideP && !hd ? .8 * smooth(1, 20, v) : 0); this.set(this.kerb.g, rideP && sf === 'kerb' ? 1.5 * smooth(3, 30, v) : 0, .02); this.to(this.kerb.f.frequency, 60 + v * 4, .05); this.set(this.spray.g, wet * .22 * smooth(6, 55, v));
      this.set(this.rainN.g, W.rain * .075, .4); this.set(this.rain2.g, W.rain * .3, .4);
      const s = y.s, L = R.T.len, ds = Math.min(s, L - s), near = smooth(420, 40, ds); this.cheer = Math.max(0, (this.cheer || 0) - dt * .16); this.set(this.crowd.g, near * (.22 + this.cheer * .9) * (st.attract ? .5 : 1), .3); this.set(this.crowd2.g, near * (.012 + this.cheer * .11) + this.cheer * .02, .3);
      // detalles: petardeo al cortar gas, limitador en boxes, adelantamientos, charcos, pasos y bocinas
      if (rideP && this.ld0 > .55 && ld < .12 && rpm > 11000) for (let i = 0, m = 2 + Math.random() * 3; i < m; i++) this.play(this.brown, { g: .9 * (.5 + Math.random() * .5), f: 900, to: 130, d: .06, dly: .05 + i * (.05 + Math.random() * .08) }); this.ld0 = ld;
      if (y.state === 'pit' && y.v > 2) this.set(this.engG, Math.sin(this.t * 92) > -.1 ? .34 : .06, .006);
      const c0 = ls[0]; if (rideP && c0 && c0[0] < 5 && Math.abs(c0[1].v - v) > 7 && now - (this.last.pass || 0) > .7) { this.last.pass = now; const rv = Math.abs(c0[1].v - v), pan = st.right ? clamp((c0[2] * st.right.x + c0[3] * st.right.z) / 3, -1, 1) : 0; this.play(this.white, { g: clamp(rv / 30, .15, .6), f: 700, to: 260, type: 'bandpass', q: .8, d: .38, a: .06, pan }); }
      if (rideP && b.gR.pud > .25 && v > 12 && now - (this.last.spl || 0) > .22) { this.last.spl = now; this.play(this.white, { g: .3 * smooth(12, 50, v), f: 1700, to: 600, type: 'bandpass', q: .6, d: .25, a: .015 }); }
      if (y.go && y.state === 'stand' && !y.go.st && now - (this.last.st || 0) > .27) { this.last.st = now; this.play(this.brown, { g: .8, f: 420, d: .06 }); this.play(this.white, { g: .07, f: 2600, type: 'bandpass', d: .05, dly: .02 }); }
      if (near > .3 && Math.random() < dt * (.12 + this.cheer * .7)) this.horn(0, near * .8);
      if (this.mute2) { this.mute2 = Math.max(0, this.mute2 - dt); }
    }
    play(buf, { g = 1, r = 1, f = 0, type = 'lowpass', q = .7, d = .4, a = .002, pan = 0, dly = 0, to = null } = {}) { if (!this.on) return; const x = this.x, t = x.currentTime + dly, s = x.createBufferSource(); s.buffer = buf; s.playbackRate.value = r; s.loop = d > buf.duration; const e = x.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0008, t + a + d); let n = s; if (f) { const fl = x.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + d); fl.Q.value = q; n.connect(fl); n = fl; } n.connect(e); s.start(t, Math.random() * .8); s.stop(t + a + d + .05); e.connect(to2(this, pan)); }
    tone(f, d, g = .3, type = 'sine', to = 0, dly = 0, dest) { if (!this.on) return; const x = this.x, t = x.currentTime + dly, o = x.createOscillator(), e = x.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .004); e.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(e); e.connect(dest || this.ui); o.start(t); o.stop(t + d + .03); }
    // sonidos de accidente, llamados por los efectos
    crash(kind, v, x, y, z, cam) {
      if (!this.on) return; const now = this.x.currentTime; const d = cam ? Math.hypot(x - cam.x, y - cam.y, z - cam.z) : 5, k = 1 / (1 + d * .05); if (d > 160 || now - (this.last[kind] || 0) < (kind === 'hit' ? .06 : .09)) return; this.last[kind] = now; const p = clamp(v / 20, .1, 1);
      if (kind === 'hit') { this.play(this.brown, { g: 1.6 * p * k, f: 210, to: 60, d: .32 }); this.play(this.white, { g: .5 * p * k, f: 1900, type: 'bandpass', d: .16, q: .8 }); for (const f of [410, 967, 1730, 2590]) this.tone(f * (.9 + Math.random() * .25), .12 + Math.random() * .25, .05 * p * k, 'triangle', 0, Math.random() * .02, this.sfx); this.play(this.white, { g: .25 * p * k, f: 3600, type: 'bandpass', d: .3, dly: .05, q: 1.5 }); for (let i = 0; i < 2 + p * 6; i++) this.play(this.white, { g: .13 * p * k * Math.random(), f: 2300 + Math.random() * 3800, type: 'bandpass', q: 7, d: .05, dly: .12 + Math.random() * .9 }); }
      else if (kind === 'scrape') this.play(this.white, { g: .3 * p * k, f: 1500 + Math.random() * 1900, type: 'bandpass', q: 2.5, d: .22, a: .02 }); else this.play(this.brown, { g: .9 * p * k, f: 1100, d: .2, a: .01 });
    }
    ev(e) {
      if (!this.on) return; switch (e.ev) {
        case 'up': this.play(this.white, { g: .2, f: 1300, type: 'bandpass', d: .06 }); this.play(this.brown, { g: .7, f: 320, d: .08 }); break;
        case 'down': if (Math.random() < .75) { this.play(this.brown, { g: .9, f: 700, d: .07 }); this.play(this.white, { g: .16, f: 900, type: 'bandpass', d: .05, dly: .05 }); } break;
        case 'lights': this.tone(620, .16, .25, 'square'); break; case 'go': this.tone(1240, .4, .22, 'square'); this.cheer = 1; break;
        case 'pitplan': this.wrench(e.need || 4); break; case 'mbo': case 'mbo2': case 'dmg': this.blip('radio'); break; case 'remount': this.starter(); break; case 'pitout': this.tone(520, .09, .16, 'square'); break; case 'broke': this.play(this.brown, { g: 1, f: 500, to: 60, d: 1.4 }); break;
        case 'crashrest': if (e.inj >= 2) this.siren(); break; case 'sector': if (e.best) this.tone(1180, .07, .1); break;
        case 'thunder': this.play(this.brown, { g: 2.6, f: 420, to: 45, d: 3.8, a: .05, dly: e.t || 1 }); this.play(this.brown, { g: 1.4, f: 160, d: 5, a: .4, dly: (e.t || 1) + .3 }); break;
        case 'crash': this.cheer = .8; for (let i = 0; i < 3; i++) for (const d of [0, .24]) { this.tone(58, .2, d ? .3 : .45, 'sine', 40, .55 + i * .95 + d, this.out); this.tone(118, .16, d ? .16 : .24, 'triangle', 84, .55 + i * .95 + d, this.out); } this.whistle(1.7); break; case 'touch': this.play(this.brown, { g: .9, f: 500, d: .12 }); this.play(this.white, { g: .22, f: 1800, type: 'bandpass', d: .07 }); break; case 'scrape': this.play(this.white, { g: .3, f: 1300, type: 'bandpass', d: .2 }); break;
        case 'land': this.play(this.brown, { g: 1.1, f: 180, d: .14 }); break; case 'save': this.play(this.white, { g: .3, f: 900, type: 'bandpass', q: 6, d: .25 }); break;
        case 'lap': case 'fastlap': this.tone(880, .1, .16); this.tone(1320, .16, .16, 'sine', 0, .1); break; case 'penalty': case 'limits': this.tone(330, .22, .2, 'square'); break; case 'finish': this.cheer = 1.6; for (let i = 0; i < 6; i++) this.horn(.2 + i * .45 + Math.random() * .3); if (e.pos <= 3) for (let i = 0; i < 5; i++) this.firework(.8 + i * .7 + Math.random() * .4); break;
        case 'newbike': this.clank(1); this.clank(.7, .12); this.starter(.25); this.tone(660, .1, .2); this.tone(990, .15, .2, 'sine', 0, .1); break; case 'aicrash': this.cheer = Math.max(this.cheer || 0, .5); break;
      }
    }
    click(k = 0) { this.blip(k ? 'back' : 'tap'); }
    clank(v = 1, dly = 0) { for (const f of [720, 1290, 2140, 3380]) this.tone(f * (.95 + Math.random() * .1), .09 + Math.random() * .12, .09 * v, 'triangle', 0, dly, this.sfx); this.play(this.white, { g: .3 * v, f: 2600, type: 'bandpass', d: .05, dly }); this.play(this.brown, { g: .8 * v, f: 300, d: .09, dly }); }
    // pistola neumática, gato y golpes de herramienta mientras trabajan los mecánicos
    wrench(sec) { this.clank(1, .1); for (let t = .35, i = 0; t < sec - .4; t += .75 + Math.random() * .4, i++) { const n = 9 + (Math.random() * 7 | 0); for (let k = 0; k < n; k++) { this.play(this.white, { g: .26, f: 3100, type: 'bandpass', q: 1.2, d: .022, dly: t + k * .034 }); this.tone(170 + i * 14, .03, .12, 'square', 0, t + k * .034, this.sfx); } this.play(this.white, { g: .1, f: 5200, type: 'highpass', d: n * .034, dly: t, a: .02 }); if (Math.random() < .6) this.clank(.6, t + n * .034 + .1); } this.clank(1.1, Math.max(.3, sec - .15)); }
    starter(dly = 0) { for (let i = 0; i < 5; i++) this.play(this.brown, { g: .8, f: 260, d: .07, dly: dly + i * .085 }); this.play(this.brown, { g: 1.5, f: 900, to: 200, d: .5, a: .03, dly: dly + .45 }); }
    horn(dly = 0, v = .8) { const f = [233, 277, 311, 349][Math.random() * 4 | 0], d = .3 + Math.random() * .6; for (const k of [1, 1.26]) this.tone(f * k, d, .035 * v, 'sawtooth', f * k * .97, dly, this.sfx); }
    whistle(dly = 0) { for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) this.tone(2550 + (i % 2) * 190, .045, .022, 'sine', 0, dly + k * .55 + i * .036, this.sfx); }
    siren() { for (let i = 0; i < 7; i++) this.tone(i % 2 ? 585 : 440, .52, .035, 'triangle', 0, 1 + i * .55, this.sfx); }
    firework(dly = 0) { this.tone(700, .5, .02, 'sine', 1900, dly, this.sfx); this.play(this.brown, { g: 1.1, f: 700, to: 70, d: .8, dly: dly + .55 }); for (let i = 0; i < 8; i++) this.play(this.white, { g: .07, f: 4200 + Math.random() * 2500, type: 'bandpass', q: 3, d: .04, dly: dly + .7 + Math.random() * .7 }); }
    // sonidos de los menús
    blip(k) {
      if (!this.on) return; const T = (f, d, g, ty, to, dly) => this.tone(f, d, g, ty, to, dly); switch (k) {
        case '': break; case 'back': T(560, .06, .14, 'triangle', 380); break; case 'tab': T(880, .035, .1, 'triangle'); this.play2(3400, .03, .05); break; case 'opt': T(980, .03, .1, 'triangle'); T(1310, .05, .08, 'triangle', 0, .035); break; case 'go': this.play2(500, .32, .3, 3200); T(196, .3, .28, 'sawtooth', 392); T(784, .22, .14, 'triangle', 0, .12); break;
        case 'buy': [1047, 1319, 1568, 2093].forEach((f, i) => T(f, .14, .13, 'triangle', 0, i * .06)); for (let i = 0; i < 6; i++) this.play2(5200, .03, .08, 0, .05 + i * .05); break; case 'no': T(210, .16, .16, 'square', 170); break; case 'coins': for (let i = 0; i < 9; i++) T(1500 + (i % 3) * 260, .07, .07, 'triangle', 0, i * .075); break;
        case 'level': [523, 659, 784, 1047, 1319].forEach((f, i) => { T(f, .3, .13, 'sawtooth', 0, i * .1); T(f * 2, .3, .07, 'triangle', 0, i * .1); }); break; case 'page': this.play2(2600, .09, .13, 1300); T(620, .04, .06, 'triangle', 0, .02); break; case 'msg': T(740, .08, .12, 'sine'); T(988, .12, .12, 'sine', 0, .09); break;
        case 'join': T(587, .1, .15, 'triangle'); T(880, .18, .15, 'triangle', 0, .1); break; case 'chat': T(1175, .06, .12, 'sine'); break; case 'radio': this.play2(1900, .07, .18); T(1480, .05, .09, 'square', 0, .07); this.play2(2300, .05, .1, 0, .14); break; default: T(760, .045, .12, 'triangle', 900);
      }
    }
    play2(f, d, g, to = 0, dly = 0) { const x = this.x, t = x.currentTime + dly, s = x.createBufferSource(), b = x.createBiquadFilter(), e = x.createGain(); s.buffer = this.white; b.type = 'bandpass'; b.Q.value = 1; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .006); e.gain.exponentialRampToValueAtTime(.0008, t + d + .02); s.connect(b); b.connect(e); e.connect(this.ui); s.start(t, Math.random()); s.stop(t + d + .05); }
  };
  function to2(A, pan) { if (!pan || !A.x.createStereoPanner) return A.bus.vF; const p = A.x.createStereoPanner(); p.pan.value = pan; p.connect(A.bus.vF); return p; }
}
