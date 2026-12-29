// Tutorial jugable: enseña un mando cada vez. Se detiene para explicar y no avanza hasta que sale bien.
{
  const { clamp, lerp, mod } = G; const $ = s => document.querySelector(s);
  // t: título; d(táctil): explicación; go: lo que hay que hacer; hi: qué se señala; k(y): progreso 0..1; as: ayudas; hands: qué maneja quien juega
  const L = [
    { t: 'Acelerar', d: x => x ? 'Pon el pulgar derecho en Gas. Cuanto más arriba lo toques, más acelera.' : 'Mantén pulsada la flecha ↑.', go: 'Llega a 100 km/h', hi: 'gas', v0: 0, k: q => q.b.u / 27.8, hands: ['thr'] },
    { t: 'Frenar', d: x => x ? 'Pasa el pulgar de Gas a Freno. También es gradual: arriba frena fuerte.' : 'Suelta ↑ y mantén pulsada la flecha ↓.', go: 'Baja a 50 km/h', hi: 'brake', v0: 34, k: q => q.brk ? (34 - q.b.u) / 20 : 0, hands: ['thr', 'brk'] },
    { t: 'Inclinar', d: x => x ? 'Apoya el pulgar izquierdo donde quieras y deslízalo a los lados. La moto gira porque se tumba.' : 'Usa las flechas ← y →. La moto gira porque se tumba.', go: 'Túmbala a los dos lados', hi: 'stick', v0: 24, k: q => (clamp(q.R / .3, 0, 1) + clamp(q.L / .3, 0, 1)) / 2, hands: ['lean'] },
    { t: 'La trazada', d: () => 'Sigue la línea del suelo: en verde das gas, en rojo frenas. Entra abierto, roza el piano de dentro y sal abierto. En esta vuelta la moto te ayuda a frenar.', go: 'Pasa las dos primeras curvas', v0: 30, k: q => q.cor / 2, hands: ['thr', 'brk', 'lean'], as: { brakeHelp: true, line: 2, steer: .35 }, from: 0 },
    { t: 'Frenar por tu cuenta', d: () => 'Ahora sin ayuda de freno. Frena con la moto recta, suelta poco a poco y túmbala. Si frenas fuerte inclinado, te vas al suelo.', go: 'Pasa otras dos curvas', v0: 30, k: q => q.cor / 2, hands: ['thr', 'brk', 'lean'], as: { brakeHelp: false, line: 2, steer: .25 }, from: 2 },
    { t: 'El marcador', d: () => 'Las dos barras son tus neumáticos: azules están fríos, verdes agarran y rojos se queman. Al lado ves cuánto te inclinas, la marcha y la velocidad.', hi: '#d-row', info: 1 },
    { t: 'Boxes', d: () => 'Si llueve o la moto está tocada, pulsa Boxes y entra por la calle de la derecha en la recta de meta. Los mecánicos la reparan y cambian las gomas.', hi: '#b-box', info: 1 },
    { t: 'Caerse y levantarse', d: () => 'Vamos a provocar una caída. Mira qué piezas se rompen y pulsa Volver a la moto. En carrera, si se rompe algo vital, tienes que abandonar.', go: 'Vuelve a subirte', btn: 'Provocar la caída', v0: 27, k: q => q.back ? 1 : q.fell ? .5 : 0, hands: [], fall: 1 }
  ];
  G.Tutor = class {
    static plan(g) { const T = new G.Tutor(g); return { kind: 'tutor', cls: 'gp', track: G.CIRCUITS[0], diff: G.DIFF[0], weather: 'sol', laps: 99, seq: ['tutor'], i: 0, player: { ...g.me() }, start: () => T.start(), tutor: T }; }
    constructor(g) { this.g = g; this.i = 0; }
    start() { this.R = this.g.race; this.g.tut = this; const h = $('#hud'); h.classList.add('tu'); let e = $('#tut'); if (!e) { e = document.createElement('div'); e.id = 'tut'; document.body.append(e); e.addEventListener('click', x => { const b = x.target.closest('[data-u]'); if (!b) return; const T = this.g.tut; if (!T) return; this.g.audio.click(); b.dataset.u === 'ok' ? T.ok() : T.end(false); }); } this.el = e; e.hidden = false; this.step(0); }
    // Coloca la moto en la recta, o antes de la curva que toque, a la velocidad de la lección
    place(l) { const R = this.R, T = R.T, b = R.bike, c = l.from ? T.corners[l.from - 1].b + 25 : T.len - 235, s = mod(c, T.len), d = T.lin(T.line, s), y = R.you; if (y.grp) return; b.reset(s, d, l.v0); y.s = y.ps = s; y.d = d; y.v = l.v0; y.lap = 0; y.state = 'ride'; for (const k in b.temp) b.temp[k] = b.ty.opt; b.damage.reset(); this.g.yaw = undefined; this.g.cs = null; }
    step(i) { this.i = i; const l = this.l = L[i]; if (!l) return this.end(true); this.hold = true; this.q = { b: this.R.bike, brk: 0, L: 0, R: 0, cor: 0 }; if (!l.info) this.place(l); this.g.input.reset(); this.mark(l.hi); this.draw(true); }
    mark(h) { for (const e of document.querySelectorAll('.hint')) e.classList.remove('hint'); if (!h) return; if (h[0] !== '#' && !this.g.input.touch) return; const I = this.g.input, ls = h === 'stick' && I.opt.mode === 'btn' ? ['l', 'r'] : [h]; for (const k of ls) { const e = k[0] === '#' ? $(k) : $(`[data-t=${k}]`); if (e) e.classList.add('hint'); } }
    draw(card) {
      const l = this.l, x = this.g.input.touch, n = `${this.i + 1} de ${L.length}`; this.el.className = card ? 'card' : 'bar'; this.bk = -1;
      this.el.innerHTML = card ? `<small>Lección ${n}</small><h2>${l.t}</h2><p>${l.d(x)}</p>${l.go ? `<p class="g">${l.go}</p>` : ''}<div><button class="lk2" data-u="no">Salir del tutorial</button><button class="go" data-u="ok">${l.btn || (l.info ? 'Entendido' : 'Probar')}</button></div>` : `<b>${l.go}</b><u style="--k:0"></u>`;
    }
    ok() { const l = this.l; if (this.won) { this.won = false; return this.step(this.i + 1); } if (l.info) return this.step(this.i + 1); this.hold = false; this.draw(false); this.t = 0; this.g.last = 0; if (l.fall) { this.q.fell = 1; this.R.fall(this.R.you, { type: 'lowside', why: 'Caída de práctica' }); } }
    // Solo deja pasar los mandos de la lección; el resto los lleva Carmen
    filter(I) {
      const l = this.l, R = this.R, b = R.bike, h = l.hands || [], as = R.as; as.tc = 3; as.abs = true; as.aw = 1; as.lean = 1; as.auto = true; const a = l.as || {}; as.brakeHelp = !!a.brakeHelp; as.steer = a.steer ?? (h.includes('lean') ? 0 : 1); as.line = a.line || 0; this.g.world.gU.uLineOn.value = as.line; const o = { ...I }; if (!h.includes('lean')) o.lean = 0; if (!h.includes('brk')) o.brk = 0, o.rear = 0; if (!h.includes('thr')) o.thr = clamp((23 - b.u) * .3 + .25, 0, .8); return o;
    }
    tick(raw) {
      if (this.hold || !this.l) return; const l = this.l, R = this.R, y = R.you, b = R.bike, q = this.q, T = R.T; this.t += raw; const down = y.state === 'crash' || y.state === 'stand'; this.el.hidden = down && !$('#crash').hidden; if (down) { this.dn = 1; return; }
      if (this.dn) { this.dn = 0; if (l.fall) q.back = 1; else { this.place(l); q.cor = 0; q.L = q.R = q.brk = 0; this.note('Otra vez, con calma.'); return; } }
      if (R.bike.brk > .25 || b.ax < -4) q.brk = 1; q.R = Math.max(q.R, b.phi); q.L = Math.max(q.L, -b.phi); if (l.from !== undefined) { let n = 0; for (let i = l.from; i < l.from + 2; i++) { const e = T.corners[i].b; if (y.s > e && y.s < e + 1500) n++; } q.cor = Math.max(q.cor, n); }
      const C1 = T.corners[0].a - 40; if (l.from === undefined && !l.fall && (y.s < T.len - 400 && y.s > C1 || Math.abs(b.d) > T.hw[b.loc.i] + .8)) { this.place(l); q.L = q.R = q.brk = 0; this.note('Volvemos a la recta.'); return; }
      const k = clamp(l.k(q), 0, 1); if (Math.abs(k - this.bk) > .01) { this.bk = k; const u = this.el.querySelector('u'); if (u) u.style.setProperty('--k', k.toFixed(2)); } if (k >= 1 && (!l.fall || y.state === 'ride')) this.win();
    }
    note(t) { const b = this.el.querySelector('b'); if (!b) return; b.textContent = t; clearTimeout(this.nt); this.nt = setTimeout(() => { if (this.g.tut === this && !this.hold && b.isConnected) b.textContent = this.l.go; }, 2200); }
    win() { this.hold = true; this.won = true; this.g.vib(40); this.g.audio.tone(660, .12, .2, 'triangle'); this.g.audio.tone(990, .2, .2, 'triangle', 0, .1); this.g.input.reset(); this.mark(null); this.el.className = 'card'; this.el.hidden = false; this.el.innerHTML = `<small>Lección ${this.i + 1} de ${L.length}</small><h2>${['¡Eso es!', '¡Bien frenado!', '¡Así se tumba!', '¡Buena trazada!', '¡Lo tienes!', '', '', '¡Arriba!'][this.i] || '¡Hecho!'}</h2><div><span></span><button class="go" data-u="ok">${this.i === L.length - 1 ? 'Terminar' : 'Siguiente'}</button></div>`; }
    stop() { this.g.tut = null; clearTimeout(this.nt); this.mark(null); if (this.el) this.el.hidden = true; $('#hud').classList.remove('tu'); }
    end(done) {
      const g = this.g, S = g.S, first = done && !(S.tut > 1); this.stop(); S.tut = done ? 2 : S.tut || 1; if (first) { S.pf.coins += 200; S.pf.xp += 120; } if (first) g.ui.gain = 200; g.store(); g.toMenu(done ? 'grad' : undefined);
    }
  }; G.Tutor.L = L;
}
