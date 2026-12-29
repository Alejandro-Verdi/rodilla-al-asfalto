// Reglas del modo carrera: tres estilos de fábrica que cada cual puede retocar, y qué significa cada ajuste.
{
  const si = [[0, 'No'], [1, 'Sí']];
  // [id, apartado, nombre, explicación, opciones, [tranquila, realista, extrema], se puede cambiar con la historia empezada]
  const L = [
    ['redo', 0, 'Repetir carreras', 'Si puedes volver a correr una carrera que ha salido mal.', [[9, 'Siempre'], [3, '3 por año'], [1, '1 por año'], [0, 'Nunca']], [9, 3, 0]],
    ['adapt', 0, 'Rivales a tu medida', 'Si ganas mucho aprietan; si te cuesta, aflojan.', si, [1, 0, 0], 1],
    ['grow', 0, 'Rivales que mejoran', 'Cada temporada van un poco más rápido.', [[0, 'No'], [1, 'Poco'], [2, 'Mucho']], [0, 1, 2]],
    ['mood', 0, 'Rivales con memoria', 'Quien te la guarda te cierra los huecos.', si, [1, 1, 1], 1],
    ['fire', 0, 'Te pueden despedir', 'Si el equipo pierde la paciencia te cambia por otro piloto a mitad de año.', si, [0, 1, 1]],
    ['fin', 0, 'Final por lesión', 'Una lesión crítica puede terminar con la historia.', si, [0, 0, 1]],
    ['cur', 1, 'Moneda', 'Con qué cobras y pagas.', [['eur', 'Euros'], ['usd', 'Dólares'], ['gbp', 'Libras'], ['jpy', 'Yenes']], ['eur', 'eur', 'eur'], 1],
    ['cash', 1, 'Dinero al empezar', '', [[0, 'Nada'], [25, 'Justo'], [120, 'Holgado'], [600, 'Mucho']], [120, 25, 0]],
    ['prize', 1, 'Premios y sueldo', '', [[.5, 'Bajos'], [1, 'Normales'], [2, 'Altos']], [2, 1, .5]],
    ['cost', 1, 'Precio de las mejoras', '', [[.6, 'Barato'], [1, 'Normal'], [1.6, 'Caro']], [.6, 1, 1.6]],
    ['bill', 1, 'Pagar la moto rota', 'Parte de la factura que sale de tu bolsillo.', [[0, 'Nada'], [1, 'Una parte'], [2, 'Todo']], [0, 1, 2]],
    ['ruin', 1, 'Ruina', 'Si debes demasiado al equipo, se acaba la historia.', si, [0, 0, 1]],
    ['inj', 2, 'Lesiones', '', [[0, 'No'], [1, 'Leves'], [2, 'Realistas'], [3, 'Duras']], [1, 2, 3]],
    ['dmg', 2, 'Daños en la moto', '', [[.4, 'Pocos'], [.8, 'Normales'], [1.15, 'Realistas']], [.4, .8, 1.15]],
    ['fail', 2, 'Averías de motor', '', [[0, 'Nunca'], [1, 'A veces'], [2.5, 'A menudo']], [0, 1, 2.5]],
    ['tired', 2, 'Cansancio', 'Al final de la carrera frenas peor y tiemblas más.', si, [0, 1, 1], 1],
    ['wear', 2, 'Desgaste de las gomas', '', [[.4, 'Lento'], [1, 'Normal'], [1.5, 'Rápido']], [.4, 1, 1.5], 1],
    ['wx', 2, 'Clima', 'Qué tiempo puede tocarte.', [['sol', 'Siempre seco'], ['azar', 'Según el país'], ['loco', 'Muy variable'], ['agua', 'Lluvioso']], ['azar', 'azar', 'loco'], 1],
    ['laps', 3, 'Vueltas por carrera', '', [[3, '3'], [5, '5'], [8, '8'], [12, '12'], [20, '20']], [3, 5, 12], 1],
    ['fmt', 3, 'Fin de semana', '', [['r', 'Carrera'], ['qr', 'Con parrilla'], ['full', 'Completo']], ['r', 'qr', 'full'], 1],
    ['cal', 3, 'Carreras por temporada', '', [[4, '4'], [6, '6'], [8, '8']], [4, 8, 8]],
    ['grid', 3, 'Motos en pista', '', [[12, '12'], [16, '16'], [22, '22']], [16, 22, 22]],
    ['cls', 3, 'Categoría inicial', '', [['m2', 'Moto2'], ['gp', 'MotoGP']], ['m2', 'm2', 'm2']],
    ['years', 3, 'Duración', 'Temporadas hasta la retirada.', [[0, 'Sin límite'], [3, '3 años'], [6, '6 años'], [10, '10 años']], [0, 0, 0]],
    ['train', 3, 'Tu progreso', 'Puntos de entrenamiento que ganas.', [[.5, 'Lento'], [1, 'Normal'], [2, 'Rápido']], [2, 1, .5]],
    ['evs', 3, 'Decisiones fuera de pista', '', [[.3, 'Pocas'], [1, 'Normales'], [1.6, 'Muchas']], [1, 1, 1.6], 1],
    ['hist', 3, 'Escenas de la historia', 'Conversaciones con tu gente entre carreras.', si, [1, 1, 1], 1],
  ];
  const P = [['calma', 'Tranquila', 'Para disfrutar: más dinero, menos golpes y puedes repetir siempre.', 'facil'], ['real', 'Realista', 'Lesiones, averías y sanciones como en la televisión. Tres repeticiones al año.', 'medio'], ['duro', 'Extrema', 'Sin ayudas, sin repetir y con el dinero justo. Una mala caída lo cambia todo.', 'dificil']];
  // Cómo eran las historias empezadas antes de que existieran estos ajustes
  const OLD = { redo: 0, help: 0, adapt: 0, grow: 0, mood: 1, fire: 0, fin: 0, cur: 'eur', cash: 25, prize: 1, cost: 1, bill: 1, ruin: 0, inj: 2, dmg: 0, fail: 1, tired: 1, stew: 1, wear: 1, wx: 'azar', cal: 8, grid: 22, cls: 'm2', years: 0, train: 1, evs: 1, hist: 1 };
  G.RULES = {
    L, P, TABS: ['Reglas', 'Dinero', 'Realismo', 'Temporada'], CUR: { eur: ['€', 1], usd: ['$', 1.1], gbp: ['£', .85], jpy: ['¥', 160] },
    base(id) { const k = Math.max(0, P.findIndex(p => p[0] === id)), o = { diff: P[k][3] }; for (const r of L) o[r[0]] = r[5][k]; return o; },
    // Lo que guarda cada cual encima del estilo de fábrica, comprobando que cada valor existe
    make(id, mine) { const o = G.RULES.base(id), m = (mine || {})[id] || {}; for (const r of L) if (r[4].some(x => x[0] === m[r[0]])) o[r[0]] = m[r[0]]; if (G.DIFF.some(d => d.id === m.diff)) o.diff = m.diff; return o; },
    get: (c, k) => c.o && c.o[k] !== undefined ? c.o[k] : OLD[k], text: (k, v) => { const r = L.find(x => x[0] === k), o = r && r[4].find(x => x[0] === v); return o ? o[1] : ''; }
  };
}
