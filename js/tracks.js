// Circuitos: definición por rectas y curvas, geometría, trazada ideal y velocidad de paso.
{
  const { clamp, lerp, smooth, mod, noise2 } = G;
  const S = (len, name) => ({ t: 's', len, name });
  const C = (r, ang, name) => ({ t: 'c', r, ang, name });      // ang > 0 derechas, < 0 izquierdas

  G.CIRCUITS = [
    {
      id: 'sur', gp: 'Gran Premio de España', name: 'Circuito del Sur', place: 'Andalucía', flag: ['#c60b1e', '#ffc400', '#c60b1e'],
      theme: 'dehesa', airT: 27, trackT: 44, rain: .12, startBack: 330, seed: 11,
      hill: [[0, 6], [.08, 4], [.16, -2], [.27, 0], [.36, 8], [.46, 14], [.55, 9], [.63, 1], [.74, 3], [.86, 9], [.94, 8]],
      seg: [S(300), C(62, 88, 'Expo'), S(215), C(30, 128, 'Michelena'), S(190), C(120, -42), S(120), C(62, -94, 'Olivar'), S(150), C(130, 118, 'Sito'), S(560), C(27, 150, 'Dehesa'), S(150), C(70, -98), S(110), C(60, -82), S(120), C(48, 88), S(60), C(66, 78, 'Peluquí'), S(230), C(150, 64), S(60), C(80, 96, 'Ferrari'), S(210), C(26, -134, 'Última'), S(330)]
    },
    {
      id: 'colli', gp: 'Gran Premio de Italia', name: 'Autodromo dei Colli', place: 'Toscana', flag: ['#009246', '#f4f5f0', '#ce2b37'],
      theme: 'colinas', airT: 24, trackT: 38, rain: .2, startBack: 520, seed: 23,
      hill: [[0, 0], [.07, 4], [.12, 8], [.2, 26], [.27, 34], [.33, 24], [.4, 8], [.46, 2], [.54, 18], [.62, 26], [.7, 12], [.79, -2], [.88, -4], [.95, -2]],
      seg: [S(560), C(48, 168, 'San Donato'), S(230), C(68, -72, 'Luco'), S(40), C(70, 74, 'Poggio'), S(260), C(64, -66), S(40), C(66, 68), S(430), C(78, 96, 'Casanova'), S(120), C(105, -70, 'Savelli'), S(130), C(76, 130, 'Arrabbiata'), S(260), C(54, -62, 'Scarperia'), S(36), C(52, 72, 'Palagio'), S(400), C(42, 128, 'Correntaio'), S(170), C(90, -84), S(40), C(92, 84), S(210), C(84, -166, 'Bucine'), S(520)]
    },
    {
      id: 'noord', gp: 'Gran Premio de los Países Bajos', name: 'Circuit Noorderveen', place: 'Drenthe', flag: ['#ae1c28', '#ffffff', '#21468b'],
      theme: 'prado', airT: 17, trackT: 24, rain: .55, startBack: 300, seed: 37,
      hill: [[0, 0], [.2, 1.5], [.4, .4], [.6, 2], [.8, .6]],
      seg: [S(260), C(52, 100, 'Haarbocht'), S(50), C(170, 40), S(80), C(34, 142, 'Strubben'), S(520), C(200, -40, 'Veen'), S(240), C(72, -92, 'Ruskenhoek'), S(60), C(80, 70), S(130), C(58, 88, 'De Bult'), S(190), C(120, -70, 'Mandeveen'), S(50), C(96, -66, 'Duikersloot'), S(180), C(64, 112, 'Meeuwen'), S(260), C(240, 44, 'Hoge Heide'), S(330), C(190, 60, 'Ramshoek'), S(150), C(44, 62), S(26), C(30, -90, 'Timmer'), S(18), C(40, 80), S(300)]
    },
    {
      id: 'rimal', gp: 'Gran Premio de Catar', name: 'Circuito Al Rimal', place: 'Desierto de noche', flag: ['#8a1538', '#8a1538', '#ffffff'],
      theme: 'desierto', night: true, airT: 25, trackT: 29, rain: .04, startBack: 520, seed: 53,
      hill: [[0, 0], [.25, 3], [.5, -1], [.75, 2.5]],
      seg: [S(540), C(74, 112, 'Primera'), S(100), C(80, -92), S(170), C(120, 60), S(130), C(92, 74), S(170), C(56, -84), S(210), C(34, -128, 'Dunas'), S(260), C(62, 108), S(120), C(66, 70), S(220), C(48, -104, 'Oasis'), S(150), C(44, -76), S(220), C(110, 62), S(60), C(125, 68), S(60), C(105, 74, 'Triple'), S(240), C(58, -70), S(170), C(62, 122, 'Final'), S(530)]
    },
    {
      id: 'alpen', gp: 'Gran Premio de Austria', name: 'Alpenkurs', place: 'Los Alpes', flag: ['#ed2939', '#ffffff', '#ed2939'],
      theme: 'alpes', airT: 19, trackT: 31, rain: .38, startBack: 380, seed: 71,
      hill: [[0, 0], [.08, 6], [.16, 20], [.24, 34], [.3, 44], [.36, 48], [.46, 32], [.55, 16], [.62, 12], [.7, 20], [.78, 26], [.88, 12], [.95, 2]],
      seg: [S(285), C(51, 86, 'Kapelle'), S(514), C(46, -57), S(27), C(55, 64, 'Schikane'), S(249), C(33, 119, 'Gipfel'), S(658), C(45, 128, 'Talkehre'), S(292), C(116, -91, 'Almbogen'), S(133), C(105, -76), S(170), C(71, 87, 'Wald'), S(215), C(84, 55), S(161), C(60, 65, 'Mühle'), S(427)]
    },
    {
      id: 'sakura', gp: 'Gran Premio de Japón', name: 'Circuito Sakura', place: 'Honshu', flag: ['#ffffff', '#bc002d', '#ffffff'],
      theme: 'sakura', airT: 18, trackT: 27, rain: .42, startBack: 440, seed: 83,
      hill: [[0, 0], [.1, 3], [.22, 12], [.34, 20], [.44, 14], [.52, 10], [.62, 22], [.74, 4], [.85, -3], [.94, -1]],
      seg: [S(474), C(63, 93, 'Primera'), S(62), C(90, 54), S(238), C(97, -98, 'Cerezo'), S(191), C(62, -84), S(158), C(35, 101, 'Puente'), S(141), C(93, 70), S(222), C(47, -64, 'Abanico'), S(88), C(56, 74), S(338), C(30, 127, 'Horquilla'), S(746), C(48, 87, 'Noventa'), S(195), C(48, -110, 'Victoria'), S(83), C(50, 98), S(102), C(53, 78, 'Volcán'), S(487)]
    },
    {
      id: 'cape', gp: 'Gran Premio de Australia', name: 'Cape Southern', place: 'Junto al océano', flag: ['#00247d', '#ffffff', '#e4002b'],
      theme: 'costa', airT: 15, trackT: 26, rain: .34, startBack: 420, seed: 97,
      hill: [[0, 4], [.09, 1], [.18, -4], [.27, 2], [.36, 9], [.45, 6], [.54, 14], [.63, 20], [.72, 10], [.8, 5], [.9, 8]],
      seg: [S(492), C(140, -59, 'Bahía'), S(125), C(70, -124, 'Faro'), S(261), C(197, 39), S(113), C(35, 84, 'Gaviotas'), S(204), C(130, -63), S(163), C(214, -52, 'Acantilado'), S(234), C(105, -73, 'Siberia'), S(148), C(157, 73, 'Pradera'), S(289), C(69, 96, 'Colina'), S(96), C(34, -139, 'Marea'), S(227), C(103, -74), S(102), C(98, -79, 'Espuma'), S(459)]
    },
    {
      id: 'selva', gp: 'Gran Premio de Malasia', name: 'Circuito Rimba', place: 'Selva tropical', flag: ['#cc0001', '#ffffff', '#010066'],
      theme: 'selva', airT: 33, trackT: 52, rain: .5, startBack: 470, seed: 109,
      hill: [[0, 0], [.12, 2], [.25, 6], [.38, 3], [.5, 8], [.62, 5], [.75, 1], [.88, 2]],
      seg: [S(422), C(45, 133, 'Tigre'), S(72), C(64, -95), S(374), C(159, 67), S(208), C(56, 89, 'Bambú'), S(228), C(127, -55), S(80), C(117, -64, 'Lago'), S(220), C(61, 105, 'Monzón'), S(231), C(76, -84), S(62), C(74, 75), S(186), C(45, 81, 'Orquídea'), S(149), C(56, -82, 'Palmar'), S(75), C(162, 37), S(498), C(35, 135, 'Templo'), S(504)]
    }
  ];

  const DS = 2;                                                  // separación de muestras (m)

  function integrate(def, lens) {
    const ks = []; let total = 0; const marks = [];
    for (const g of def.seg) {
      const L = g.t === 's' ? lens[g.i] : g.r * Math.abs(g.ang) * Math.PI / 180;
      marks.push([total, total + L, g]); total += L;
    }
    const n = Math.round(total / DS), ds = total / n; let j = 0;
    for (let i = 0; i < n; i++) {
      const a = i * ds, b = a + ds; let k = 0;                   // integral exacta de la curvatura en la celda
      for (const [m0, m1, g] of marks) if (g.t === 'c' && m1 > a && m0 < b) k += (Math.min(b, m1) - Math.max(a, m0)) * Math.sign(g.ang) / g.r;
      ks.push(k / ds);
    }
    // Transiciones de entrada y salida: suavizado que conserva el ángulo total
    let cur = ks;
    for (let p = 0; p < 3; p++) {
      const w = 6, out = new Array(n); let acc = 0;
      for (let i = -w; i <= w; i++) acc += cur[mod(i, n)];
      for (let i = 0; i < n; i++) { out[i] = acc / (2 * w + 1); acc += cur[mod(i + w + 1, n)] - cur[mod(i - w, n)]; }
      cur = out;
    }
    let x = 0, z = 0, h = 0; const X = [], Z = [], H = [];
    for (let i = 0; i < n; i++) { X.push(x); Z.push(z); H.push(h); const hm = h - cur[i] * ds / 2; x += Math.sin(hm) * ds; z += Math.cos(hm) * ds; h -= cur[i] * ds; }
    return { X, Z, H, K: cur, n, ds, total, ex: x, ez: z, eh: h, marks };
  }

  function closeLoop(def) {
    const st = def.seg.filter(g => g.t === 's'); st.forEach((g, i) => g.i = i);
    let sum = 0; for (const g of def.seg) if (g.t === 'c') sum += g.ang;
    // Reparte el pequeño error angular entre todas las curvas
    const err = Math.sign(sum) * 360 - sum, abs = def.seg.reduce((a, g) => a + (g.t === 'c' ? Math.abs(g.ang) : 0), 0);
    for (const g of def.seg) if (g.t === 'c') g.ang += err * Math.abs(g.ang) / abs;
    const lens = st.map(g => g.len); let r;
    for (let it = 0; it < 60; it++) {
      r = integrate(def, lens);
      if (Math.hypot(r.ex, r.ez) < .02) break;
      let h = 0, a = 0, b = 0, c = 0; const dir = [];
      for (const g of def.seg) {
        if (g.t === 's') { const w = lens[g.i] < 24 ? .02 : lens[g.i]; const dx = Math.sin(h), dz = Math.cos(h); dir.push([dx, dz, w]); a += w * dx * dx; b += w * dx * dz; c += w * dz * dz; }
        else h -= g.ang * Math.PI / 180;
      }
      const det = a * c - b * b, ex = -r.ex, ez = -r.ez, lx = (c * ex - b * ez) / det, lz = (a * ez - b * ex) / det;
      dir.forEach(([dx, dz, w], i) => lens[i] = Math.max(14, lens[i] + .8 * w * (dx * lx + dz * lz)));
    }
    r.lens = lens; r.sumErr = err;
    // Reparte el residuo de cierre
    for (let i = 0; i < r.n; i++) { r.X[i] -= r.ex * i / r.n; r.Z[i] -= r.ez * i / r.n; }
    return r;
  }

  function periodic(pts, n) {                                    // Catmull-Rom periódica sobre [fracción, valor]
    const m = pts.length, out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const f = i / n; let j = m - 1; for (let q = 0; q < m; q++) if (pts[q][0] <= f) j = q;
      const p1 = pts[j], p2 = pts[(j + 1) % m], p0 = pts[(j + m - 1) % m], p3 = pts[(j + 2) % m];
      let d = p2[0] - p1[0]; if (d <= 0) d += 1; let t = f - p1[0]; if (t < 0) t += 1; t /= d;
      const m1 = (p2[1] - p0[1]) / 2, m2 = (p3[1] - p1[1]) / 2, t2 = t * t, t3 = t2 * t;
      out[i] = (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
    }
    return out;
  }
  function blur(a, w, passes = 2) {
    const n = a.length; let c = a;
    for (let p = 0; p < passes; p++) { const o = new Float32Array(n); let acc = 0; for (let i = -w; i <= w; i++) acc += c[mod(i, n)]; for (let i = 0; i < n; i++) { o[i] = acc / (2 * w + 1); acc += c[mod(i + w + 1, n)] - c[mod(i - w, n)]; } c = o; }
    return c;
  }

  // Trazada de mínima curvatura (método de R. Coulom, multirresolución)
  function racingLine(T) {
    const n = Math.floor(T.n / 2), st = T.n / n, lane = new Float64Array(n).fill(.5), tx = new Float64Array(n), ty = new Float64Array(n);
    const lx = [], ly = [], rx = [], ry = [], W = [], marg = 1.0;
    for (let i = 0; i < n; i++) { const p = T.at(i * st * T.ds), hw = T.hw[Math.floor(i * st)]; lx.push(p.x + p.rx * hw); ly.push(p.z + p.rz * hw); rx.push(p.x - p.rx * hw); ry.push(p.z - p.rz * hw); W.push(2 * hw); }
    const upd = i => { tx[i] = lane[i] * rx[i] + (1 - lane[i]) * lx[i]; ty[i] = lane[i] * ry[i] + (1 - lane[i]) * ly[i]; };
    for (let i = 0; i < n; i++) upd(i);
    const rinv = (p, x, y, q) => { const x1 = tx[q] - x, y1 = ty[q] - y, x2 = tx[p] - x, y2 = ty[p] - y, x3 = tx[q] - tx[p], y3 = ty[q] - ty[p]; return 2 * (x1 * y2 - x2 * y1) / Math.sqrt((x1 * x1 + y1 * y1) * (x2 * x2 + y2 * y2) * (x3 * x3 + y3 * y3)); };
    const adj = (p, i, q, tr, sec) => {
      const old = lane[i];
      lane[i] = clamp((-(ty[q] - ty[p]) * (lx[i] - tx[p]) + (tx[q] - tx[p]) * (ly[i] - ty[p])) / ((ty[q] - ty[p]) * (rx[i] - lx[i]) - (tx[q] - tx[p]) * (ry[i] - ly[i])), -.2, 1.2);
      upd(i);
      const d = .0001, dr = rinv(p, tx[i] + d * (rx[i] - lx[i]), ty[i] + d * (ry[i] - ly[i]), q);
      if (dr > 1e-9) {
        lane[i] += d / dr * tr;
        const ext = Math.min(.5, (marg + sec) / W[i]), int = Math.min(.5, marg / W[i]);
        if (tr >= 0) { if (lane[i] < int) lane[i] = int; if (1 - lane[i] < ext) lane[i] = 1 - old < ext ? Math.min(old, lane[i]) : 1 - ext; }
        else { if (lane[i] < ext) lane[i] = old < ext ? Math.max(old, lane[i]) : ext; if (1 - lane[i] < int) lane[i] = 1 - int; }
      }
      upd(i);
    };
    for (let step = 64; step >= 1; step /= 2) {
      const last = Math.floor((n - step) / step) * step;
      for (let it = Math.floor(90 * Math.sqrt(step)); it-- > 0;) {
        let p = last, pp = p - step, q = step, qq = q + step;
        for (let i = 0; i <= n - step; i += step) {
          const r0 = rinv(pp, tx[p], ty[p], i), r1 = rinv(i, tx[q], ty[q], qq);
          const lp = Math.hypot(tx[i] - tx[p], ty[i] - ty[p]), ln = Math.hypot(tx[i] - tx[q], ty[i] - ty[q]);
          adj(p, i, q, (ln * r0 + lp * r1) / (ln + lp), lp * ln / 800);
          pp = p; p = i; q = qq; qq = q + step; if (qq > n - step) qq = 0;
        }
      }
      if (step > 1) for (let i = 0; i <= last; i += step) {      // interpola los puntos intermedios
        const q = i + step > last ? 0 : i + step, p = i === 0 ? last : i - step, qn = q + step > last ? 0 : q + step, end = i + step > last ? n : i + step;
        const r0 = rinv(p, tx[i], ty[i], q), r1 = rinv(i, tx[q], ty[q], qn);
        for (let k = end; --k > i;) { const x = (k - i) / (end - i); adj(i, k, q, x * r1 + (1 - x) * r0, 0); }
      }
    }
    const off = new Float32Array(T.n);
    for (let i = 0; i < T.n; i++) { const f = i / st, a = Math.floor(f) % n, b = (a + 1) % n; off[i] = (.5 - lerp(lane[a], lane[b], f - Math.floor(f))) * 2 * T.hw[i]; }
    return blur(off, 3, 2);
  }

  G.buildTrack = function (def) {
    if (def._T) return def._T;
    const r = closeLoop(def), n = r.n, ds = r.ds;
    const T = { def, n, ds, len: r.total, X: r.X, Z: r.Z, H: r.H, K: r.K, lens: r.lens, marks: r.marks };
    T.Y = blur(periodic(def.hill, n), 14, 2);
    T.rx = new Float32Array(n); T.rz = new Float32Array(n);
    for (let i = 0; i < n; i++) { T.rx[i] = -Math.cos(T.H[i]); T.rz[i] = Math.sin(T.H[i]); }
    // Anchura: más ancho en la recta principal
    const wA = new Float32Array(n); for (let i = 0; i < n; i++) { const s = i * ds, near = Math.min(s, T.len - s); wA[i] = near < 330 ? 7.4 : 6.2; } T.hw = blur(wA, 20, 2);
    // Peralte hacia el interior de la curva
    const bk = new Float32Array(n); for (let i = 0; i < n; i++) bk[i] = clamp(T.K[i] * 2.6, -.055, .055); T.bank = blur(bk, 12, 2);
    T.at = s => {
      s = mod(s, T.len); const f = s / ds, i = Math.floor(f) % n, j = (i + 1) % n, t = f - Math.floor(f);
      let dh = T.H[j] - T.H[i]; if (dh > 3) dh -= 2 * Math.PI; else if (dh < -3) dh += 2 * Math.PI; const h = T.H[i] + dh * t;
      return { x: lerp(T.X[i], T.X[j], t), y: lerp(T.Y[i], T.Y[j], t), z: lerp(T.Z[i], T.Z[j], t), h, rx: -Math.cos(h), rz: Math.sin(h), k: lerp(T.K[i], T.K[j], t), hw: lerp(T.hw[i], T.hw[j], t), bank: lerp(T.bank[i], T.bank[j], t), i, t };
    };
    T.lin = (arr, s) => { s = mod(s, T.len); const f = s / ds, i = Math.floor(f) % n; return lerp(arr[i], arr[(i + 1) % n], f - Math.floor(f)); };

    // ---- Boxes: carril a la derecha de la recta principal ----
    const back = Math.min(def.startBack, r.lens[r.lens.length - 1] - 20), fwd = Math.min(r.lens[0] - 30, 300);
    T.pit = { s0: T.len - back + 10, s1: fwd, lane: 13.2, entryLen: 90, exitLen: 80, boxS: T.len - 150, limit: 60 / 3.6 };
    T.pit.length = T.pit.s1 + T.len - T.pit.s0;
    T.pitU = s => { const u = mod(s - T.pit.s0, T.len); return u < T.pit.length ? u : -1; };
    T.pitOff = s => { const u = T.pitU(s); if (u < 0) return 0; return Math.min(smooth(0, T.pit.entryLen, u), smooth(0, T.pit.exitLen, T.pit.length - u)); };

    // ---- Escapatorias y muros ----
    const lim = side => {                                        // distancia libre antes de otra parte del circuito
      const o = new Float32Array(n).fill(400);
      for (let i = 0; i < n; i += 2) for (let j = 0; j < n; j += 2) {
        let gap = Math.abs(i - j); gap = Math.min(gap, n - gap); if (gap * ds < 60) continue;
        const dx = T.X[j] - T.X[i], dz = T.Z[j] - T.Z[i], lat = (dx * T.rx[i] + dz * T.rz[i]) * side, lon = Math.abs(dx * T.rz[i] - dz * T.rx[i]);
        if (lat > 0 && lon < lat * .7) { const d = Math.hypot(dx, dz) / 2; if (d < o[i]) o[i] = o[i + 1 < n ? i + 1 : i] = d; }
      }
      return o;
    };
    const vq = new Float32Array(n); { let v = 90; for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { const vm = Math.sqrt(14 / Math.max(1e-4, Math.abs(T.K[i]))); v = Math.min(Math.sqrt(v * v + 2 * 7 * ds), vm, 92); vq[i] = v; } }
    const mk = side => {
      const want = new Float32Array(n), L = lim(side);
      for (let i = 0; i < n; i++) {
        let need = 13;
        for (let b = 0; b < 60; b += 3) { const j = mod(i - b, n), o = -Math.sign(T.K[j]) * side; if (Math.abs(T.K[j]) > .0035 && o > 0) { const en = clamp(vq[mod(j - 45, n)] / 92, .35, 1); need = Math.max(need, (18 + 36 * en * en) * (1 - b / 90)); } }
        want[i] = need;
      }
      const w = blur(want, 16, 2);
      for (let i = 0; i < n; i++) {
        w[i] = Math.min(w[i] + T.hw[i], L[i] - 5);
        if (T.K[i] * side > 0) w[i] = Math.min(w[i], .82 / Math.abs(T.K[i]));   // no cruzar el centro de la curva
      }
      // mínimo local y suavizado, para que el muro nunca invada otra zona
      const m = new Float32Array(n); for (let i = 0; i < n; i++) { let v = 1e9; for (let q = -8; q <= 8; q++) v = Math.min(v, w[mod(i + q, n)]); m[i] = v; }
      const o = blur(m, 5, 2); for (let i = 0; i < n; i++) o[i] = Math.max(o[i], T.hw[i] + 4); return o;
    };
    T.BR = mk(1); T.BL = mk(-1);
    for (let i = 0; i < n; i++) { const u = T.pitU(i * ds); if (u >= 0) T.BR[i] = Math.max(T.BR[i], T.hw[i] + 30); }
    T.BR = blur(T.BR, 4, 1);
    T.wallR = new Float32Array(n);                               // muro efectivo a la derecha (el del pit lane si existe)
    for (let i = 0; i < n; i++) { const u = T.pitU(i * ds); T.wallR[i] = u > T.pit.entryLen * .75 && u < T.pit.length - T.pit.exitLen * .75 ? T.hw[i] + 3.6 : T.BR[i]; }

    // ---- Curvas numeradas ----
    T.corners = []; let num = 0;
    for (const [a, b, g] of T.marks) if (g.t === 'c') { num++; T.corners.push({ n: num, a, b, mid: (a + b) / 2, dir: Math.sign(g.ang), r: g.r, ang: Math.abs(g.ang), name: g.name }); }
    T.cornerAt = s => { let best = null, bd = 1e9; for (const c of T.corners) { let d = Math.abs(mod(s, T.len) - c.mid); d = Math.min(d, T.len - d); d = Math.max(0, d - (c.b - c.a) / 2); if (d < bd) { bd = d; best = c; } } return best; };

    // ---- Pianos: interior en el vértice y exterior a la salida ----
    T.kerbL = new Uint8Array(n); T.kerbR = new Uint8Array(n);
    for (const c of T.corners) {
      const inn = c.dir > 0 ? T.kerbR : T.kerbL, out = c.dir > 0 ? T.kerbL : T.kerbR, L = c.b - c.a;
      for (let s = c.a + L * .12; s < c.b - L * .05; s += ds) inn[mod(Math.round(s / ds), n)] = 1;
      for (let s = c.b - L * .22; s < c.b + 40; s += ds) out[mod(Math.round(s / ds), n)] = 1;
      for (let s = c.a - 26; s < c.a + 8; s += ds) out[mod(Math.round(s / ds), n)] = 1;
    }

    // ---- Trazada, curvatura de la trazada y velocidad ideal ----
    T.line = racingLine(T);
    const px = new Float64Array(n), pz = new Float64Array(n);
    for (let i = 0; i < n; i++) { px[i] = T.X[i] + T.rx[i] * T.line[i]; pz[i] = T.Z[i] + T.rz[i] * T.line[i]; }
    const lk = new Float32Array(n), ll = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = mod(i - 4, n), b = i, c = mod(i + 4, n), x1 = px[c] - px[b], y1 = pz[c] - pz[b], x2 = px[a] - px[b], y2 = pz[a] - pz[b], x3 = px[c] - px[a], y3 = pz[c] - pz[a];
      lk[i] = 2 * (x1 * y2 - x2 * y1) / Math.sqrt((x1 * x1 + y1 * y1) * (x2 * x2 + y2 * y2) * (x3 * x3 + y3 * y3));
      ll[i] = Math.hypot(px[mod(i + 1, n)] - px[i], pz[mod(i + 1, n)] - pz[i]);
    }
    T.lineK = blur(lk, 3, 2); T.lineL = ll;
    T.speedCache = {};
    T.speedProfile = grip => {                                   // grip: aceleración lateral disponible en g
      const pw = T.pw || 1, vk = T.vk || 1, key = grip.toFixed(2) + (pw === 1 ? '' : '/' + pw); if (T.speedCache[key]) return T.speedCache[key];
      const v = new Float32Array(n), g = G.GRAV, m = 247;
      for (let i = 0; i < n; i++) v[i] = Math.min(98 * vk, Math.sqrt(grip * g * (1 + T.bank[i] * Math.sign(T.lineK[i])) / Math.max(1e-4, Math.abs(T.lineK[i]))));
      for (let p = 0; p < 2; p++) for (let q = n - 1; q >= 0; q--) {
        const j = mod(q + 1, n), al = v[j] * v[j] * Math.abs(T.lineK[j]) / (grip * g), av = Math.sqrt(Math.max(0, 1 - Math.min(1, al * al)));
        const dec = Math.min(1.02, grip * .78) * g * (.12 + .88 * av) + .5 * 1.2 * .33 * v[j] * v[j] / m + g * (T.Y[j] - T.Y[q]) / ds;
        v[q] = Math.min(v[q], Math.sqrt(v[j] * v[j] + 2 * Math.max(1, dec) * T.lineL[q]));
      }
      for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) {
        const q = mod(i - 1, n), al = v[q] * v[q] * Math.abs(T.lineK[q]) / (grip * g), av = Math.sqrt(Math.max(0, 1 - Math.min(1, al * al)));
        const ac = Math.min(G.enginePower(v[q], pw) / m, Math.min(.92, grip * .7) * g * (.12 + .88 * av)) - .5 * 1.2 * .29 * v[q] * v[q] / m - .15 - g * (T.Y[i] - T.Y[q]) / ds;
        v[i] = Math.min(v[i], Math.sqrt(Math.max(9, v[q] * v[q] + 2 * ac * T.lineL[q])));
      }
      let t = 0; for (let i = 0; i < n; i++) t += T.lineL[i] / v[i]; v.lapTime = t;
      return T.speedCache[key] = v;
    };

    // ---- Localización: posición mundial -> (s, d) con pista del índice anterior ----
    T.locate = (x, z, o) => {
      let i = o.i | 0, best = 1e18, bi = i; const wide = o.i === undefined || o.i < 0;
      if (wide) for (let q = 0; q < n; q += 2) { const dx = x - T.X[q], dz = z - T.Z[q], d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
      else for (let q = -14; q <= 14; q++) { const k = mod(i + q, n), dx = x - T.X[k], dz = z - T.Z[k], d = dx * dx + dz * dz; if (d < best) { best = d; bi = k; } }
      const fx = T.rz[bi], fz = -T.rx[bi];                       // tangente
      const dx = x - T.X[bi], dz = z - T.Z[bi]; const u = dx * fx + dz * fz, d0 = dx * T.rx[bi] + dz * T.rz[bi];
      const kk = 1 - T.K[bi] * d0;                               // corrección por curvatura
      o.i = bi; o.s = mod(bi * ds + u / Math.max(.25, kk), T.len); o.d = d0 - T.K[bi] * u * u * .5 / Math.max(.25, kk); return o;
    };
    T.height = (s, d) => {                                       // altura del suelo en la franja del circuito
      s = mod(s, T.len); const f = s / ds, i = Math.floor(f) % n, j = (i + 1) % n, t = f - Math.floor(f);
      const y = lerp(T.Y[i], T.Y[j], t), b = lerp(T.bank[i], T.bank[j], t), hw = lerp(T.hw[i], T.hw[j], t), a = Math.abs(d);
      let h = y - b * clamp(d, -hw - 2, hw + 2);
      if (a > hw) {
        const k = (d > 0 ? T.kerbR : T.kerbL)[i];
        if (a < hw + 1.3) { if (k) h += .055 * Math.sin((a - hw) / 1.3 * Math.PI * .8) + (.012 * Math.sin(s * 5.2)); }
        else if (T.surface(s, d) === 'gravel') h -= .06;
      }
      return h;
    };
    T.surface = (s, d) => {
      const i = Math.floor(mod(s, T.len) / ds) % n, hw = T.hw[i], a = Math.abs(d);
      if (a < hw) return 'asphalt';
      const right = d > 0; if (a < hw + 1.3 && (right ? T.kerbR : T.kerbL)[i]) return 'kerb';
      if (right && T.pitU(i * ds) >= 0) return 'asphalt';
      const B = right ? T.BR[i] : T.BL[i];
      if (a < hw + 2.4) return B - hw > 16 ? 'paint' : 'grass';
      if (B - hw > 20 && a > hw + 6 && a < B - 1) return 'gravel';
      return 'grass';
    };
    // Charcos: zonas bajas con ruido repetible
    T.puddle = (s, d) => { const v = noise2(s * .055 + def.seed * 7, d * .32 + 40) * .75 + noise2(s * .21 + 9, d * .7) * .25; return smooth(.6, .8, v); };
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9; for (let i = 0; i < n; i++) { minx = Math.min(minx, T.X[i]); maxx = Math.max(maxx, T.X[i]); minz = Math.min(minz, T.Z[i]); maxz = Math.max(maxz, T.Z[i]); }
    T.box = { minx, maxx, minz, maxz, cx: (minx + maxx) / 2, cz: (minz + maxz) / 2 };
    return def._T = T;
  };

  // Curva de potencia en la rueda según velocidad (con el cambio siempre bien elegido), en newtons
  G.enginePower = (v, pw = 1) => Math.min(198000 * pw / Math.max(v, 8), 3400 * Math.sqrt(pw));
}
