// Utilidades comunes: matemáticas, azar repetible y ruido.
var G = globalThis.G = globalThis.G || {};
{
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // Aproximación exponencial independiente del paso de tiempo
  const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
  const wrapPi = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
  const mod = (a, n) => ((a % n) + n) % n;
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const noise2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
  };
  const fbm = (x, y, o = 4) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); n += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / n; };
  const fmtTime = t => { if (!isFinite(t) || t <= 0) return '–:––.–––'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3); };
  Object.assign(G, { clamp, lerp, smooth, damp, wrapPi, mod, rng, hash2, noise2, fbm, fmtTime, GRAV: 9.81 });
}

// Pantalla: el juego es horizontal. Si el móvil está en vertical (o tiene el giro bloqueado) se dibuja girado 90°
G.view = { w: 844, h: 390, rot: false };
G.fit = () => {
  const V = G.view, w = innerWidth, h = innerHeight, a = document.activeElement, typing = a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !/range|checkbox/.test(a.type); if (typing && V.w0 === w) return V;   // el teclado encoge la pantalla: no se gira nada
  const rot = h > w, b = document.body, s = b.style; V.w0 = w; V.rot = rot; V.w = rot ? h : w; V.h = rot ? w : h; b.classList.toggle('rot', rot); s.width = rot ? h + 'px' : ''; s.height = rot ? w + 'px' : ''; s.transform = rot ? `translateX(${w}px) rotate(90deg)` : ''; return V;
};
G.px = e => G.view.rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
G.box = el => { const r = el.getBoundingClientRect(); if (!G.view.rot) return r; const W = innerWidth; return { left: r.top, right: r.bottom, top: W - r.right, bottom: W - r.left, width: r.height, height: r.width }; };
