// Ajustes de la moto: previsión, neumático y puesta a punto
(() => {
  const OPT = [
    ['gear', 'Desarrollo', [['c', 'Corto', { vk: .95 }], ['m', 'Medio', {}], ['l', 'Largo', { vk: 1.05 }]]],
    ['brk', 'Frenos', [['c', 'Suaves', { brk: .92 }], ['m', 'Normales', {}], ['l', 'Fuertes', { brk: 1.08 }]]],
    ['mot', 'Motor', [['c', 'Ahorro', { pw: .97, wear: .85 }], ['m', 'Normal', {}], ['l', 'Potencia', { pw: 1.03, wear: 1.18 }]]]
  ];
  let game;
  G.motoApply = (sp, set) => OPT.forEach(([k, , ls]) => { const x = ls.find(o => o[0] === set[k]); if (x) for (const p in x[2]) sp[p] *= x[2][p]; });
  const chips = (k, ls, cur) => `<div class="chips">${ls.map(([v, n]) => `<button class="chip" data-m="${k}" data-v="${v}" aria-pressed="${v === cur}">${n}</button>`).join('')}</div>`;
  G.motoHTML = (g, def, weather, wch, seed) => {
    game = g; const S = g.S, set = S.moto || (S.moto = {});
    let cast = '', wet = false;
    if (weather) { const ph = new G.Weather(def, weather, 600, seed, wch || 0).ph; wet = ph[0].id === 'llovizna' || ph[0].id === 'tormenta'; const n = ph.map(p => (G.WEATHERS.find(w => w.id === p.id) || { name: p.id }).name); cast = `<h3>Previsión del tiempo</h3><p class="note">Salida: <b>${n[0]}</b>. ${n.length > 1 ? 'Después: ' + n.slice(1).join(', ') + '.' : 'Sin cambios previstos.'}</p>`; }
    return `<h3>Ajustes de la moto</h3>${cast}<h3>Neumáticos</h3>${wet ? '<p class="note"><b>Sale con lluvia:</b> elige neumático de lluvia.</p>' : ''}${chips('tyre', [['auto', 'Elige el equipo'], ...Object.entries(G.TYRES).map(([k, y]) => [k, y.name])], S.tyre)}${OPT.map(([k, n, ls]) => `<h3>${n}</h3>${chips(k, ls, set[k] || 'm')}`).join('')}`;
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-m]'); if (!b || !game) return; const { m, v } = b.dataset, S = game.S;
    if (m === 'tyre') S.tyre = v; else S.moto[m] = v;
    b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); game.store();
  });
})();
