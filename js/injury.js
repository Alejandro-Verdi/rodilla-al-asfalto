// Lesiones: qué zona del cuerpo recibe el golpe, cómo de grave es y qué cuesta pilotar así.
{
  const { clamp } = G;
  // p: piezas del muñeco; v: fragilidad; l: [leve, media, grave, muy grave] = [nombre, carreras de baja]; f: qué empeora al pilotar; t: cómo se nota
  const Z = G.ZONES = {
    cabeza: { n: 'Cabeza', p: [7], v: .8, l: [['Golpe en la cabeza', 0], ['Conmoción leve', 1], ['Conmoción cerebral', 1], ['Traumatismo en la cabeza', 3]], f: { rate: .09 }, t: 'reaccionas más tarde' },
    hombro: { n: 'Hombro', p: [8, 9], v: 1.05, l: [['Hombro golpeado', 0], ['Esguince de hombro', 1], ['Clavícula rota', 1], ['Clavícula rota y hombro luxado', 3]], f: { rate: .1, brk: .05 }, t: 'te cuesta tumbar y aguantar la frenada', s: 1 },
    muneca: { n: 'Muñeca', p: [10, 11], v: 1.1, l: [['Mano magullada', 0], ['Muñeca fisurada', 1], ['Escafoides roto', 2], ['Fractura de muñeca', 3]], f: { brk: .13, rate: .04 }, t: 'frenas con menos fuerza', s: 1 },
    costillas: { n: 'Costillas', p: [6], v: .95, l: [['Costillas doloridas', 0], ['Costilla fisurada', 1], ['Dos costillas rotas', 1], ['Costillas rotas y pulmón tocado', 3]], f: { rate: .08, brk: .03 }, t: 'te falta el aire en los cambios de dirección' },
    espalda: { n: 'Espalda', p: [6], v: .8, l: [['Espalda cargada', 0], ['Contractura cervical', 1], ['Vértebra fisurada', 2], ['Fractura de vértebra', 4]], f: { rate: .09, mu: .008 }, t: 'no puedes colgarte bien de la moto' },
    cadera: { n: 'Cadera', p: [5], v: .8, l: [['Cadera golpeada', 0], ['Hematoma en la cadera', 1], ['Pelvis fisurada', 2], ['Fractura de pelvis', 4]], f: { rate: .08 }, t: 'cambias de lado más despacio' },
    pierna: { n: 'Pierna', p: [12, 13, 14, 15], v: .9, l: [['Rodilla golpeada', 0], ['Esguince de rodilla', 1], ['Ligamento de la rodilla roto', 2], ['Fractura de tibia y peroné', 4]], f: { rate: .09 }, t: 'cambias de lado más despacio', s: 1 },
    tobillo: { n: 'Tobillo', p: [16, 17], v: 1, l: [['Pie golpeado', 0], ['Esguince de tobillo', 1], ['Tobillo roto', 1], ['Fractura de tobillo', 3]], f: { rate: .05, start: .12 }, t: 'sales peor y te cuesta cambiar de marcha', s: 1 }
  };
  // Qué zonas castiga más cada tipo de caída
  const BIAS = {
    lowside: { muneca: 1.5, cadera: 1.5, hombro: 1.1, cabeza: .5, espalda: .5, tobillo: .8 }, highside: { hombro: 1.7, muneca: 1.4, cabeza: 1.3, espalda: 1.3, tobillo: 1.1, cadera: 1 }, endo: { muneca: 1.6, hombro: 1.5, cabeza: 1.4, espalda: 1.3 }, loop: { espalda: 1.8, cadera: 1.7 },
    muro: { costillas: 1.7, hombro: 1.4, pierna: 1.3, cabeza: 1.1, espalda: 1.1 }, toque: { pierna: 1.6, tobillo: 1.5, costillas: 1.2, hombro: 1.2 }, alcance: { hombro: 1.4, muneca: 1.3, costillas: 1.3, cabeza: 1.1, pierna: 1.1 }, golpe: { pierna: 1.7, tobillo: 1.7, cadera: 1.2 }, atropello: { costillas: 1.8, pierna: 1.7, espalda: 1.4, cadera: 1.4, hombro: 1.2, cabeza: 1.1 }
  };
  G.Injury = {
    // gr: grupo del accidente; lv: gravedad 0-4; weak: zonas ya castigadas { zona: 1 }. Devuelve null o { z, lv, n, side, races, k }
    make(gr, type, lv, rnd, weak = {}) {
      if (!lv) return null;
      const B = BIAS[type] || BIAS.lowside, H = gr.hit || []; let best = null, bs = -1, bp = 0; for (const z in Z) { let h = 2, p = Z[z].p[0]; for (const i of Z[z].p) if ((H[i] || 0) > h) { h = H[i]; p = i; } const s = Math.sqrt(h) * Z[z].v * (B[z] || .7) * (weak[z] ? 1.25 : 1) * (.55 + rnd() * .9); if (s > bs) { bs = s; best = z; bp = p; } }
      if (weak[best] && lv < 4 && rnd() < .35) lv++; if (best === 'cabeza' && lv === 2) lv = 3; const L = Z[best].l[lv - 1]; return { z: best, lv, n: L[0], side: Z[best].s ? (bp % 2 ? 1 : -1) : 0, races: L[1] };
    },
    // Accidente a gran velocidad: casi nunca se rompe una sola cosa. x: fuerza del accidente (ver Damage.force). Añade más heridas y, si es crítico, meses de baja
    more(w, gr, type, x, rnd) {
      if (!w || x < 53) return w; const n = x > 84 ? 3 : x > 72 ? 2 : 1, H = gr.hit || [], B = BIAS[type] || BIAS.lowside, l = Object.keys(Z).filter(z => z !== w.z).map(z => [Math.sqrt(Math.max(2, ...Z[z].p.map(i => H[i] || 0))) * Z[z].v * (B[z] || .7) * (.5 + rnd()), z]).sort((a, b) => b[0] - a[0]).slice(0, n);
      w.more = l.map(([, z], k) => { const lv = clamp(w.lv - 1 - (rnd() < .5 ? 1 : 0) + (x > 84 && !k ? 1 : 0), 1, 4), q = Z[z].l[lv - 1]; return { z, lv, n: q[0], side: Z[z].s ? (rnd() < .5 ? 1 : -1) : 0, races: q[1] }; });
      if (x > 84) { w.crit = 1; w.races += 2; } return w;
    },
    // Heridas por deslizarse: el asfalto quema a través del mono y la grava araña. No impiden seguir, pero se notan. sk: metros en cada suelo
    scrape(sk, rnd, sand) {
      const o = [], z = l => l[Math.floor(rnd() * l.length)], a = sk.asphalt, g = sk.gravel, h = sk.grass, side = rnd() < .5 ? 1 : -1; if (a > 22) o.push({ z: z(['cadera', 'hombro', 'pierna']), lv: a > 90 ? 2 : 1, n: a > 90 ? 'Quemadura profunda por el asfalto' : 'Quemadura por el asfalto', side, races: 0, skin: 1 });
      if (g > 4) o.push({ z: z(['muneca', 'pierna', 'hombro']), lv: g > 38 ? 2 : 1, n: g > 38 ? (sand ? 'Heridas abiertas por la arena' : 'Cortes por la grava') : (sand ? 'Rasguños por la arena' : 'Rasguños por la grava'), side: -side, races: 0, skin: 1 }); if (h > 30 && !o.length) o.push({ z: 'pierna', lv: 1, n: 'Rozaduras por la hierba', side, races: 0, skin: 1 }); return o;
    },
    all: w => w ? [w, ...(w.more || [])] : [],
    // Nombre con el lado: «Muñeca fisurada, derecha»
    name: w => w.n + (w.side ? (w.side > 0 ? ' (lado derecho)' : ' (lado izquierdo)') : ''),
    // Cuánto resta al pilotar. k: 0-1
    fx(z, k) { const f = Z[z].f, o = { rate: 1, brk: 1, start: 1, mu: 1 }; for (const i in f) o[i] = 1 - f[i] * clamp(k * 2.2, 0, 2.2); return o; },
    pain: lv => [0, .35, .8, 1.15, 1.3][lv], feel: z => Z[z].t,
    // Un hueso roto se puede operar; la cabeza y la espalda no admiten correr con dolor
    canOp: w => w.lv >= 3 && /hombro|muneca|pierna|tobillo/.test(w.z), canRide: w => w.lv < 4 && !(w.lv > 2 && /cabeza|espalda/.test(w.z))
  };
}
// Silueta de frente con las zonas tocadas. marks: [{ z, lv, side }]; side 1 = lado derecho del piloto (a la izquierda del dibujo)
G.bodySvg = marks => {
  const col = {}, C = ['#c9c6bc', '#e2a100', '#e8650a', '#c81e2b', '#8f0f1c'], put = (k, lv) => { col[k] = Math.max(col[k] || 0, lv); };
  for (const m of marks) if (m.side) put(m.z + (m.side > 0 ? 'R' : 'L'), m.lv); else for (const s of ['', 'L', 'R']) put(m.z + s, m.lv);
  const f = k => C[Math.min(4, col[k] || 0)], ln = (k, d, w) => `<path d="${d}" stroke="${f(k)}" stroke-width="${w}" fill="none"/>`;
  const side = (s, x) => { const X = v => (x > 0 ? 40 + v : 40 - v).toFixed(1); return ln('hombro' + s, `M${X(13)} 30L${X(18)} 48`, 8) + ln('muneca' + s, `M${X(19)} 53L${X(20)} 70`, 7) + ln('pierna' + s, `M${X(7)} 82L${X(8.5)} 122`, 9.5) + ln('tobillo' + s, `M${X(9)} 128L${X(9.5)} 134L${X(14)} 136`, 6.5); };
  return `<svg class="sil" viewBox="0 0 80 142" aria-hidden="true"><g stroke-linecap="round" stroke-linejoin="round">${side('R', -1)}${side('L', 1)}<circle cx="40" cy="13" r="9" fill="${f('cabeza')}"/><path d="M30 28h20l-1.500 24h-17z" fill="${f('costillas')}" stroke="${f('costillas')}" stroke-width="3"/>${ln('espalda', 'M40 27V53', 4)}<path d="M31.500 60h17l1 11h-19z" fill="${f('cadera')}" stroke="${f('cadera')}" stroke-width="3"/></g></svg>`;
};
