// Todos los ajustes del juego en una lista: pestaña, tipo, textos, opciones y valor de fábrica. La pantalla de Ajustes se dibuja sola a partir de aquí.
{
  const { clamp } = G, yn = [[true, 'Sí'], [false, 'No']], man = o => o.asM;
  // [clave, título, explicación, opciones | [mín, máx, paso, formato], valor de fábrica, condición]
  const pc = v => Math.round(v * 100) + ' %', T = [
    ['Controles', [
      ['steer', 'Inclinar la moto', 'Arrastra el pulgar o usa dos botones.', [['stick', 'Deslizar'], ['btn', 'Botones']], 'stick'],
      ['sens', 'Sensibilidad', 'Más alta: menos recorrido del dedo.', { r: [.6, 1.7, .1], f: pc }, 1],
      ['curve', 'Respuesta', 'Suave afina al centro. Directa tumba enseguida.', [['s', 'Suave'], ['n', 'Normal'], ['d', 'Directa']], 'n'],
      ['dead', 'Zona muerta', 'Movimiento del dedo o de la palanca que no cuenta.', [[0, 'Ninguna'], [.05, 'Normal'], [.14, 'Amplia']], .05],
      ['autoGas', 'Gas automático', 'La moto acelera sola; tú frenas e inclinas.', yn, false],
      ['pedal', 'Pedales', 'Graduales: más arriba, más fuerza.', [['g', 'Graduales'], ['t', 'Todo o nada']], 'g'],
      ['cbs', 'Frenada combinada', 'El freno delantero también usa un poco del trasero.', yn, false],
      ['left', 'Mandos para zurdos', 'Gas y freno a la izquierda.', yn, false],
      ['bts', 'Tamaño de los botones', '', [[.85, 'Pequeños'], [1, 'Normales'], [1.18, 'Grandes']], 1],
      ['bto', 'Opacidad de los botones', '', { r: [.3, 1, .1], f: pc }, 1],
      ['vib', 'Vibración', 'En los móviles que la permiten.', yn, true]
    ]],
    ['Gráficos', [
      ['q', 'Calidad', 'Auto elige según tu móvil. Cambia al empezar la próxima carrera.', [['auto', 'Auto'], [0, 'Baja'], [1, 'Media'], [2, 'Alta'], [3, 'Ultra']], 'auto'],
      ['lum', 'Brillo', '', { r: [.7, 1.4, .05], f: pc }, 1],
      ['con', 'Contraste', '', { r: [.8, 1.3, .05], f: pc }, 1],
      ['sat', 'Color', '', { r: [0, 1.6, .1], f: pc }, 1],
      ['res', 'Resolución', 'Automática baja sola si el móvil se calienta o va lento.', [['a', 'Automática'], [.5, '50 %'], [.75, '75 %'], [1, '100 %']], 'a'],
      ['cap', 'Imágenes por segundo', 'Con 30 gastas menos batería.', [[30, '30'], [60, '60'], [0, 'Sin límite']], 0],
      ['sh', 'Sombras', '', [['a', 'Auto'], [0, 'No'], [1, 'Suaves'], [2, 'Definidas'], [3, 'Máximas']], 'a'],
      ['ao', 'Sombras de contacto', 'Oscurecen rincones, bajos y uniones con el suelo.', [['a', 'Auto'], [0, 'No'], [1, 'Normales'], [2, 'Finas']], 'a'],
      ['ry', 'Rayos de sol', 'Se cuelan entre árboles y gradas.', [['a', 'Auto'], [0, 'No'], [1, 'Sí']], 'a'],
      ['gr', 'Hierba en 3D', 'Se mueve con el viento y al pasar las motos.', [['a', 'Auto'], [0, 'No'], [1, 'Poca'], [2, 'Normal'], [3, 'Mucha']], 'a'],
      ['dof', 'Fondo desenfocado', 'En las repeticiones.', yn, true],
      ['aa', 'Suavizado de bordes', '', [['a', 'Auto'], [0, 'No'], [2, '2x'], [4, '4x']], 'a'],
      ['bl', 'Resplandor', 'Halo del sol, los focos y las chispas.', [['a', 'Auto'], [0, 'No'], [1, 'Normal'], [2, 'Intenso']], 'a'],
      ['mb', 'Desenfoque de velocidad', '', { r: [0, 1.5, .1], f: pc }, 1],
      ['pt', 'Humo, polvo y agua', '', [['a', 'Auto'], [.5, 'Poco'], [1, 'Normal'], [1.8, 'Mucho']], 'a'],
      ['dt', 'Detalle del asfalto y los árboles', '', [['a', 'Auto'], [0, 'Básico'], [1, 'Alto']], 'a'],
      ['pub', 'Público', 'Cambia al empezar la próxima carrera.', [['a', 'Auto'], [.4, 'Poco'], [1, 'Normal'], [1.4, 'Lleno']], 'a'],
      ['veg', 'Árboles y hierba', 'Cambia al empezar la próxima carrera.', [['a', 'Auto'], [.5, 'Poca'], [1, 'Normal'], [1.6, 'Mucha']], 'a'],
      ['fl', 'Destello del sol', '', yn, true],
      ['drp', 'Gotas en la cámara', 'Cuando llueve.', yn, true],
      ['sf', 'Ver imágenes por segundo', '', yn, false]
    ]],
    ['Cámara', [
      ['cd', 'Distancia', '', [[.8, 'Cerca'], [1, 'Normal'], [1.3, 'Lejos']], 1],
      ['ch', 'Altura', '', [[.75, 'Baja'], [1, 'Normal'], [1.35, 'Alta']], 1],
      ['fov', 'Campo de visión', 'Más amplio: ves más a los lados.', { r: [.85, 1.25, .05], f: pc }, 1],
      ['roll', 'Inclinar la cámara', 'Cuánto gira el horizonte en las curvas.', { r: [0, 1, .1], f: pc }, .5],
      ['vf', 'Sensación de velocidad', 'La imagen se abre al correr.', { r: [0, 1.5, .1], f: pc }, 1],
      ['shk', 'Vibración de la cámara', '', { r: [0, 2, .1], f: pc }, 1],
      ['slow', 'Cámara lenta en las caídas', '', yn, true]
    ]],
    ['Marcador', [
      ['hsz', 'Tamaño', '', [[.85, 'Pequeño'], [1, 'Normal'], [1.15, 'Grande']], 1],
      ['hop', 'Fondo', 'Cuánto tapa la pista.', [[.25, 'Casi nada'], [.72, 'Normal'], [.92, 'Oscuro']], .72],
      ['unit', 'Velocímetro', '', [['k', 'km/h'], ['m', 'mph']], 'k'],
      ['tow', 'Clasificación', '', [[0, 'No'], [1, 'Corta'], [2, 'Larga']], 1],
      ['mapa', 'Mapa', '', yn, true],
      ['lg', 'Inclinación', '', yn, true],
      ['tyh', 'Neumáticos', '', yn, true],
      ['fh', 'Tus fuerzas', '', yn, true],
      ['fc', 'Previsión del tiempo', 'En el marcador y por radio.', [[1, 'Sí'], [0, 'No']], 1],
      ['rad', 'Mensajes de radio', '', [[2, 'Todos'], [1, 'Importantes'], [0, 'Ninguno']], 2]
    ]],
    ['Sonido', [
      ['vol', 'General', '', { r: [0, 1, .05], f: pc }, .8],
      ['mus', 'Música', 'Suena en los menús, la espera, la pausa y los resultados.', { r: [0, 1, .05], f: pc }, .6],
      ['vE', 'Tu motor', '', { r: [0, 1.5, .1], f: pc }, 1],
      ['vR', 'Motores rivales', '', { r: [0, 1.5, .1], f: pc }, 1],
      ['vF', 'Golpes y neumáticos', '', { r: [0, 1.5, .1], f: pc }, 1],
      ['vA', 'Público, lluvia y viento', '', { r: [0, 1.5, .1], f: pc }, 1],
      ['vU', 'Botones y avisos', '', { r: [0, 1.5, .1], f: pc }, 1]
    ]],
    ['Carrera', [
      ['rN', 'Motos en la parrilla', 'Contigo dentro. Estos ajustes valen para Gran Premio y Campeonato. El modo carrera tiene sus propias reglas.', [[8, '8'], [12, '12'], [16, '16'], [22, '22']], 22],
      ['rG', 'Tu puesto de salida', 'Si no hay clasificación.', [['m', 'Mitad'], ['p', 'Primero'], ['u', 'Último'], ['z', 'Al azar']], 'm'],
      ['rP', 'Ritmo de los rivales', 'Afina la dificultad.', { r: [-.08, .08, .01], f: v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v * 100)) + ' %' }, 0],
      ['rA', 'Carácter de los rivales', '', [[.5, 'Prudentes'], [1, 'Normal'], [1.6, 'Agresivos']], 1],
      ['rE', 'Errores de los rivales', '', [[.3, 'Pocos'], [1, 'Normales'], [2.5, 'Muchos']], 1],
      ['rD', 'Daños de la moto', '', [['a', 'Dificultad'], [.25, 'Leves'], [.6, 'Reales'], [1.15, 'Extremos']], 'a'],
      ['rF', 'Averías', 'Motores que se rompen.', [[0, 'No'], [1, 'Normales'], [5, 'Muchas']], 1],
      ['rT', 'Cansancio', '', [[1, 'Sí'], [0, 'No']], 1],
      ['rW', 'Desgaste de neumáticos', '', [[.05, 'No'], [1, 'Normal'], [2, 'Doble'], [3, 'Triple']], 1],
      ['rC', 'Neumáticos en la salida', '', [[1, 'Fríos'], [0, 'Calientes']], 1],
      ['rL', 'Límites de pista', '', [[0, 'Libres'], [1, 'Avisos'], [2, 'Estrictos']], 1]
    ]]
  ];
  const DF = {}, KIND = {}; for (const [, ls] of T) for (const a of ls) { DF[a[0]] = a[4]; KIND[a[0]] = a[3]; }

  // Lo que hace cada calidad con los detalles que se dejan en Auto
  const Q = [{ pr: 1.25, sh: 0, aa: 2, pt: .7, pub: .7, veg: .7, bl: 0, dt: 0, ao: 0, ry: 0, gr: 0 }, { pr: 1.75, sh: 1, aa: 4, pt: 1, pub: 1, veg: 1, bl: 1, dt: 1, ao: 1, ry: 1, gr: 1 }, { pr: 2, sh: 2, aa: 4, pt: 1, pub: 1, veg: 1, bl: 1, dt: 1, ao: 1, ry: 1, gr: 2 }, { pr: 2.6, sh: 3, aa: 4, pt: 1.8, pub: 1.4, veg: 1.6, bl: 1, dt: 1, ao: 2, ry: 1, gr: 3 }];

  G.Opts = {
    TABS: T.map(t => t[0]), T, DF,
    // guarda solo valores que existen, venga de donde venga
    fix(o) { const r = Object.assign({}, DF); for (const k in DF) { const v = o && o[k], d = KIND[k]; if (v === undefined) continue; if (Array.isArray(d)) { const x = d.find(e => String(e[0]) === String(v)); if (x) r[k] = x[0]; } else if (typeof v === 'number' && isFinite(v)) r[k] = clamp(v, d.r[0], d.r[1]); } return r; },
    gfx(o, q) { const b = Object.assign({}, Q[q]); for (const k of ['sh', 'aa', 'pt', 'pub', 'veg', 'bl', 'dt', 'ao', 'ry', 'gr']) if (o[k] !== 'a' && o[k] !== undefined) b[k] = o[k]; b.q = q; b.res = o.res === 'a' || o.res === undefined ? 0 : o.res; return b; },
    // reglas de Gran Premio y Campeonato
    rules(o, d) { return { diff: Object.assign({}, d, o.rD === 'a' ? null : { dmg: o.rD }, { err: d.err * o.rE }), as: { tired: o.rT, stew: o.rS, wearK: o.rW, lim: o.rL }, boost: 1 + o.rP, o: { count: o.rN, agg: o.rA, failK: o.rF, warm: o.rC ? 0 : 1, gridPos: o.rG === 'p' ? 1 : o.rG === 'u' ? o.rN : o.rG === 'z' ? 1 + (Math.random() * o.rN | 0) : undefined } }; },
    // contenido de una pestaña
    html(o, i) {
      const [, ls] = T[i]; return ls.map(([k, t, d, c, , ok, big]) => { if (ok && !ok(o)) return ''; const v = o[k]; const ct = Array.isArray(c) ? `<div class="seg${big || c.length > 5 ? ' many' : ''}">${c.map(([x, n]) => `<button data-a="opt" data-v="${k}:${x}" aria-pressed="${String(v) === String(x)}">${n}</button>`).join('')}</div>` : `<label class="rng"><input type="range" data-r="${k}" min="${c.r[0]}" max="${c.r[1]}" step="${c.r[2]}" value="${v}" aria-label="${t}"><output>${c.f(v)}</output></label>`; return `<div class="row w${big || Array.isArray(c) && c.length > 5 ? ' tall' : ''}"><div><b>${t}</b>${d ? `<span>${d}</span>` : ''}</div>${ct}</div>`; }).join('') + `<p class="rst"><button class="chip" data-a="optdef" data-v="${i}">Volver a los valores de fábrica</button></p>`;
    },
    txt: (k, v) => KIND[k].f(v), def(o, i) { for (const a of T[i][1]) o[a[0]] = a[4]; }
  };
}
