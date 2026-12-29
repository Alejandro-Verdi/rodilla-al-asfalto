// Estado mecánico de la moto: cada pieza se daña según cómo ha sido la caída y tiene su propio efecto al pilotar.
{
  const { clamp, lerp, smooth } = G;
  // n: nombre, fx: qué notas, t: segundos de arreglo en boxes, w: peso en el estado general
  G.PARTS = {
    fairing: { n: 'Carenado', fx: 'Más resistencia al aire: corre menos en recta', t: 4, w: .5 },
    wing: { n: 'Alerones', fx: 'Menos apoyo: flota en las curvas rápidas', t: 2.5, w: .4 },
    bar: { n: 'Manillar', fx: 'Doblado: la moto se va hacia un lado', t: 5, w: 1 },
    lever: { n: 'Maneta de freno', fx: 'Frena mucho menos con la rueda delantera', t: 3, w: .8 },
    peg: { n: 'Estribera', fx: 'Te cuesta más cambiar la moto de lado', t: 3, w: .5 },
    shift: { n: 'Palanca de cambio', fx: 'Las marchas entran tarde', t: 3, w: .5 },
    rad: { n: 'Radiador', fx: 'Pierde agua: el motor se calienta', t: 10, w: 1 },
    oil: { n: 'Cárter de aceite', fx: 'Pierde aceite: el motor se va rompiendo', t: 12, w: 1.2 },
    fork: { n: 'Horquilla', fx: 'Vibra y agarra menos delante', t: 13, w: 1.2 },
    wheelF: { n: 'Rueda delantera', fx: 'Llanta golpeada: vibra y pierde aire', t: 5, w: 1 },
    wheelR: { n: 'Rueda trasera', fx: 'Llanta golpeada: tracciona peor', t: 5, w: 1 },
    chain: { n: 'Cadena', fx: 'Salta y pierde fuerza', t: 8, w: 1 },
    engine: { n: 'Motor', fx: 'Le falta potencia', t: 16, w: 1.4 },
    ecu: { n: 'Electrónica', fx: 'Sin control de tracción ni ABS', t: 4, w: .7 }
  };
  const KEYS = Object.keys(G.PARTS), VITAL = { wheelF: 'Has perdido la rueda delantera', wheelR: 'La rueda trasera está destrozada', fork: 'La horquilla está partida', bar: 'El manillar está roto', chain: 'La cadena se ha roto', engine: 'El motor está roto', oil: 'El cárter está abierto y no queda aceite' };
  const LV = v => v < .02 ? 0 : v < .34 ? 1 : v < .68 ? 2 : 3;
  G.INJ = [
    { n: 'Sin lesiones', races: 0 }, { n: 'Contusiones', races: 0 }, { n: 'Muñeca fisurada', races: 0 }, { n: 'Conmoción cerebral', races: 1 }, { n: 'Clavícula rota', races: 1 }
  ];

  G.Damage = class {
    constructor() { this.reset(); }
    reset() { for (const k of KEYS) this[k] = 0; this.bend = 0; this.water = 1; this.temp = 82; this.air = 1; this.died = null; this.seen = {}; return this; }
    add(k, v) { if (v > 0) this[k] = Math.min(1, this[k] + v); }
    get any() { for (const k of KEYS) if (this[k] > .02) return true; return false; }
    get total() { let s = 0; for (const k of KEYS) s += this[k] * G.PARTS[k].w; return Math.min(1, s / 5); }
    list(min = .02) { return KEYS.filter(k => this[k] > min).sort((a, b) => this[b] * G.PARTS[b].w - this[a] * G.PARTS[a].w).map(k => ({ k, n: G.PARTS[k].n, v: this[k], lv: this[k] >= .97 ? 4 : LV(this[k]), fx: G.PARTS[k].fx })); }
    // Rotura que impide seguir en cualquier dificultad
    get dead() { for (const k in VITAL) if (this[k] >= .97) return VITAL[k]; return null; }
    // Avería peligrosa para los demás: bandera negra con disco naranja
    get hazard() { return this.oil > .36 ? 'pierdes aceite' : this.rad > .5 && this.water > 0 ? 'pierdes agua' : this.fairing > .82 ? 'llevas el carenado suelto' : this.fork > .72 ? 'la horquilla está dañada' : this.wheelF > .78 ? 'la rueda delantera está dañada' : null; }
    get fixable() { return this.engine < .8 && this.fork < .97; }
    get repair() { let t = 0, m = 0; for (const k of KEYS) if (this[k] > .12) { const x = G.PARTS[k].t * (.45 + .55 * this[k]); t += x; m = Math.max(m, x); } return Math.min(28, m + (t - m) * .3); }   // varios mecánicos a la vez
    fix() { const e = this.engine; this.reset(); this.engine = e * .6; }

    // Traduce la caída (lo que ha medido el simulador) en piezas dañadas. D: dureza de la dificultad
    crash(gr, D, rnd) {
      const E = G.Damage.energy(gr.v0 || 0, gr.vn || 0, gr.type); D = (.25 + .75 * D) * (1 + 1.4 * E); const m = gr.dm, r = () => .55 + rnd() * .9, before = {}; for (const k of KEYS) before[k] = this[k];
      const L = m.slide[0], R = m.slide[1], S = L + R, fr = m.front, re = m.rear, sd = m.side, tp = m.top, gv = m.gravel, k = D;
      this.add('fairing', (S / 120 + (fr + sd) * .016 + tp * .02) * r() * k); this.add('wing', (S / 90 + fr * .04 + sd * .022 + tp * .02) * r() * k);
      this.add('lever', (R / 130 + sd * .01 + tp * .02) * r() * k * (rnd() < .6 ? 1 : .25)); this.add('shift', (L / 130 + sd * .01) * r() * k * (rnd() < .6 ? 1 : .25)); this.add('peg', (S / 150 + sd * .012) * r() * k);
      const b = (S / 260 + tp * .03 + sd * .012 + fr * .01) * r() * k * (rnd() < .75 ? 1 : .3); this.add('bar', b); if (b > .04) this.bend = clamp(this.bend + (R > L ? 1 : -1) * b * 1.3, -1, 1);
      this.add('fork', Math.max(0, fr - 5) * .03 * r() * k); this.add('wheelF', Math.max(0, fr - 4) * .034 * r() * k); this.add('wheelR', Math.max(0, re - 5) * .034 * r() * k);
      this.add('rad', (Math.max(0, fr - 2) * .055 + S / 300 + gv / 60 + Math.max(0, tp - 4) * .03) * r() * k * (rnd() < .6 ? 1 : .15)); this.add('oil', (Math.max(0, sd - 2) * .05 + S / 170 + Math.max(0, tp - 5) * .03) * r() * k * (rnd() < .4 ? 1 : .1));
      this.add('engine', (Math.max(0, sd + tp - 6) * .03 + gv / 90) * r() * k * (rnd() < .5 ? 1 : .2)); this.add('chain', (Math.max(0, re - 5) * .035 + gv / 90) * r() * k * (rnd() < .35 ? 1 : .1)); this.add('ecu', (tp * .035 + Math.max(0, sd - 5) * .02) * r() * k * (rnd() < .45 ? 1 : .15));
      if (gr.wheels.length) { this.wheelF = 1; this.add('fork', .6); }
      // A mucha velocidad la moto no sobrevive, sea cual sea la dificultad
      if (rnd() < smooth(.36, .78, E)) { const q = ['fork', 'wheelF', 'bar', 'engine'][Math.floor(rnd() * 4)]; this[q] = 1; for (const z of ['fairing', 'wing', 'lever', 'fork', 'rad', 'oil', 'ecu', 'peg']) this.add(z, (.25 + rnd() * .6) * E); }
      return KEYS.filter(q => this[q] - before[q] > .03);
    }
    // Energía de la caída, de 0 a 1 y pico: 1 es caerse a 300 km/h dando vueltas. Resbalar castiga menos que volar o chocar
    static energy(v0, vn = 0, type = '') { const k = { lowside: .74, loop: .8, toque: .95, highside: 1.05, endo: 1.05, alcance: 1.05, muro: .8, golpe: 1.1 }[type] || .9; return (v0 / 76) ** 1.75 * k + (vn / 40) ** 2 * 1.15; }
    // Fuerza del accidente: deceleración del tronco (en G), golpe más fuerte en el cuerpo (en m/s) y energía que llevabas
    static force(g, D, rnd, hit = 0, E = 0) { return (Math.max(g, hit * 2.2) * (.9 + rnd() * .2) + E * 54 * (.72 + rnd() * .56)) * lerp(.82, 1.08, D); }
    static level(x) { return x > 66 ? 4 : x > 53 ? 3 : x > 39 ? 2 : x > 25 ? 1 : 0; }
    // A gran velocidad nadie se levanta como si nada. v0 en m/s; run: velocidad a la que te han atropellado, en m/s
    static floor(lv, v0, type, run, rnd) {
      const k = { lowside: .78, loop: .85, toque: .95, muro: 1 }[type] || 1; if (rnd() < smooth(40, 64, v0) * k) lv = Math.max(lv, 3); else if (v0 > 47) lv = Math.max(lv, 2); else if (v0 > 30) lv = Math.max(lv, 1);
      if (run > 5) lv = Math.max(lv, 1); if (run > 11) lv = Math.max(lv, rnd() < .5 ? 3 : 2); if (run > 20) lv = Math.max(lv, rnd() < .6 ? 4 : 3); return lv;
    }
    static injury(g, D, rnd, hit = 0, E = 0) { return G.Damage.level(G.Damage.force(g, D, rnd, hit, E)); }

    // Evolución en marcha: fugas, temperatura, presión. Devuelve los avisos nuevos
    tick(dt, b) {
      const out = [], say = (id, t) => { if (!this.seen[id]) { this.seen[id] = 1; out.push(t); } }, load = b.thr * clamp(b.rpm / G.RPM_MAX, 0, 1);
      if (this.rad > .12) this.water = Math.max(0, this.water - dt * this.rad * this.rad * .02);
      const tG = 82 + (1 - this.water) * 78 * (.45 + .55 * load) - smooth(10, 60, b.u) * 8 * this.water + this.oil * 14; this.temp += (tG - this.temp) * dt * .06;
      if (this.temp > 118) { this.add('engine', dt * (this.temp - 118) * .0011); say('hot', 'Motor muy caliente: baja el ritmo o entra en boxes'); }
      if (this.oil > .15) { this.add('engine', dt * this.oil * .0045 * (.4 + load)); say('oil', 'Pierdes aceite'); }
      if (this.wheelF > .3 || this.wheelR > .3) this.air = Math.max(.25, this.air - dt * Math.max(this.wheelF, this.wheelR) * .004);
      if (this.chain > .5 && load > .6) this.add('chain', dt * .003);
      if (this.engine > .6) say('eng', 'El motor suena mal'); const d = this.dead; if (d && !this.died) { this.died = d; out.push(d); } return out;
    }
    // Efectos sobre la física
    get kDown() { return 1 - .75 * this.wing - .15 * this.fairing; } get kDrag() { return 1 + .22 * this.fairing; }
    get kPow() { return this.engine >= .97 || this.chain >= .97 ? 0 : (1 - .65 * this.engine) * (1 - .45 * this.chain) * (1 - .3 * smooth(112, 135, this.temp)); }
    get kBrk() { return 1 - .68 * this.lever; } get kRate() { return 1 - .4 * this.peg - .18 * this.bar; }
    get kF() { return (1 - .28 * this.fork) * (1 - .2 * this.wheelF) * lerp(.82, 1, this.air); } get kR() { return (1 - .2 * this.wheelR) * lerp(.86, 1, this.air) * (1 - .08 * this.oil); }
    get vib() { return Math.min(1, this.fork * .5 + this.wheelF * .7 + this.wheelR * .4 + (1 - this.air) * .3); }
    get smoke() { return clamp(smooth(108, 128, this.temp) * .8 + smooth(.45, 1, this.engine) * .9 + this.oil * .5, 0, 1); }
  };
}
