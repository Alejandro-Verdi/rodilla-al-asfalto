// Estado del suelo durante la carrera: césped levantado que acaba en barro, grava y tierra que las motos arrastran a la pista, y aceite.
{
  const { clamp, smooth } = G;
  G.Ground = class {
    constructor(T, W) { this.T = T; this.W = W; this.c = new Map(); this.slk = []; this.tk = 0; }
    key(s, d) { const L = this.T.len; return Math.floor((((s % L) + L) % L) / 2) * 128 + clamp(Math.floor(d) + 64, 0, 127); }
    get(s, d) { return this.c.size ? this.c.get(this.key(s, d)) : undefined; }
    // k: m barro, g grava o tierra suelta sobre el asfalto, o aceite
    add(s, d, k, v) { const i = this.key(s, d); let q = this.c.get(i); if (!q) { if (this.c.size > 5000) this.c.delete(this.c.keys().next().value); q = { m: 0, g: 0, o: 0, t: 0 }; this.c.set(i, q); } q[k] = Math.min(1, q[k] + v); return q; }
    // Algo pesado resbala por aquí: levanta el césped (más si está mojado)
    dig(s, d, sf, l, w) { if (sf !== 'grass') return 0; const k = l * .32 * (1 + this.W.wet * 1.6); for (let x = -w; x <= w; x += 1) this.add(s, d + x, 'm', k); return this.get(s, d).m; }
    // Aceite: avisa una vez por zona para que salga la bandera a rayas
    oil(s, d, v) { const q = this.add(s, d, 'o', v); let z = null; for (const o of this.slk) { let e = Math.abs(o.s - s); e = Math.min(e, this.T.len - e); if (e < 7) { z = o; break; } } if (!z) { z = { s, d, q, t: this.tk, n: 0 }; this.slk.push(z); if (this.slk.length > 24) this.slk.shift(); return z; } return null; }
    // Pasa una moto: limpia un poco la grava suelta y se lleva algo de aceite
    pass(s, d) { const q = this.get(s, d); if (!q || !(q.g || q.o)) return null; const r = { g: q.g, o: q.o }; q.g = Math.max(0, q.g - .09); q.o = Math.max(0, q.o - .03); return r; }
    step(dt) { this.tk += dt; if ((this.at = (this.at || 0) - dt) > 0) return; this.at = 1; const r = this.W.rain; for (const q of this.c.values()) { if (q.o > 0) { q.t++; q.o = Math.max(0, q.o - (q.t > 22 ? .035 : .004) - r * .012); } if (q.g > 0 && r > .1) q.g = Math.max(0, q.g - .02 * r); } this.slk = this.slk.filter(o => o.q.o > .12); }   // pasado un rato los comisarios echan absorbente
  };

  G.DSF = ['asphalt', 'gravel', 'grass', 'mud']; G.dirtCol = (th, k) => k === 'gravel' ? G.THEMES[th].gravel : k === 'grass' ? '#5d5a34' : k === 'mud' ? '#6e4c30' : '#4a4a4c';

  // ---- Huellas: goma, surcos en césped y grava, arañazos, tierra arrastrada y aceite ----
  // tipos: 0 goma, 1 césped arrancado y barro, 2 surco en grava o arena, 4 arañazo de metal, 5 aceite, 6 tierra o polvo sobre el asfalto
  const TH = typeof THREE === 'undefined' ? null : THREE, V = 4;
  G.Marks = class {
    constructor(scene, th, n) {
      const N = this.N = n, g = this.g = new TH.BufferGeometry(), at = (k, c) => { const a = new Float32Array(N * V * c), b = new TH.BufferAttribute(a, c).setUsage(TH.DynamicDrawUsage); g.setAttribute(k, b); return a; }; this.P = at('position', 3); this.C = at('color', 4); this.U = at('aU', 4); this.now = 0; this.uNow = { value: 1e9 }; const nm = new Float32Array(N * V * 3); for (let i = 1; i < nm.length; i += 3) nm[i] = 1; g.setAttribute('normal', new TH.BufferAttribute(nm, 3));
      const I = []; for (let i = 0; i < N; i++) I.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3); g.setIndex(I); this.i = 0; this.L = {}; this.t = 0; this.lo = N; this.hi = -1; const cl = (h, k) => { const c = new TH.Color(h); return [c.r * k, c.g * k, c.b * k]; };
      const gv = cl(th.gravel, 1); this.col = [[.012, .012, .013], [.045, .026, .012], gv.map(x => x * .5), null, [.5, .5, .5], [.006, .006, .008], gv.map(x => x * .8)]; this.mud = [.055, .034, .017]; this.wU = { value: 0 };
      const m = new TH.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: TH.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); m.onBeforeCompile = s => {
        s.uniforms.uWt = this.wU; s.uniforms.uNow = this.uNow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aU; varying vec4 vMu; varying vec2 vMp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMu=aU; vMp=position.xz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMu; varying vec2 vMp; uniform float uWt,uNow; float mh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); } float mn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mh(i),mh(i+vec2(1.,0.)),f.x),mix(mh(i+vec2(0.,1.)),mh(i+vec2(1.,1.)),f.x),f.y); }')
          .replace('#include <color_fragment>', `#include <color_fragment>
          if(vMu.w>uNow) discard; float kd=floor(vMu.z+.5), e=abs(vMu.x); vec2 mp=mod(vMp,512.);
          if(kd<.5) diffuseColor.a*=1.-smoothstep(.72,1.,e);
          else if(kd<3.5){ float n=mn(mp*5.5), n2=mn(mp*12.)*.6+mn(mp*29.)*.4; diffuseColor.a*=1.-smoothstep(.42,.98,e+(n-.5)*.85); diffuseColor.rgb*=.62+.76*n2; diffuseColor.rgb*=kd>1.5?mix(.62,1.75,smoothstep(.25,.8,e)):mix(1.,1.5,smoothstep(.45,.9,e)); }
          else if(kd<4.5) diffuseColor.a*=smoothstep(.52,.6,mn(vec2(vMu.x*9.+vMu.y*.05,vMu.y*.7)))*(1.-smoothstep(.8,1.,e));
          else if(kd<5.5) diffuseColor.a*=1.-smoothstep(.55,1.,e+(mn(mp*3.)-.5)*.5);
          else { float n=mn(mp*8.)*.6+mn(mp*31.)*.4; diffuseColor.a*=smoothstep(.3,.62,n)*(1.-smoothstep(.6,1.,e)); }
          if(kd>.5&&kd<3.5||kd>5.5) diffuseColor.rgb*=mix(1.,.5,uWt);`);
      };
      this.m = new TH.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 1; this.m.receiveShadow = true; scene.add(this.m);
    }
    clear() { this.C.fill(0); this.L = {}; this.lo = 0; this.hi = this.N - 1; }
    // id distingue cada huella; w medio ancho; o opacidad; k tipo; c color propio
    add(id, x, y, z, w, o, k, c) {
      const l = this.L[id], now = this.t, st = k === 0 || k === 4 ? .35 : .22; if (l && now - l.t < .25 && l.k === k) {
        const dx = x - l.x, dz = z - l.z, L = Math.hypot(dx, dz); if (L < st) return false; if (L < 7) {
          const nx = -dz / L, nz = dx / L, n = this.i, P = this.P, C = this.C, U = this.U, a = n * 12, b = n * 16; if (l.nx === undefined) { l.nx = nx; l.nz = nz; } const m = l.l + L, cl = c || this.col[k];
          P[a] = l.x + l.nx * l.w; P[a + 1] = l.y; P[a + 2] = l.z + l.nz * l.w; P[a + 3] = l.x - l.nx * l.w; P[a + 4] = l.y; P[a + 5] = l.z - l.nz * l.w; P[a + 6] = x + nx * w; P[a + 7] = y; P[a + 8] = z + nz * w; P[a + 9] = x - nx * w; P[a + 10] = y; P[a + 11] = z - nz * w;
          for (let q = 0; q < 4; q++) { C[b + q * 4] = cl[0]; C[b + q * 4 + 1] = cl[1]; C[b + q * 4 + 2] = cl[2]; C[b + q * 4 + 3] = q < 2 ? l.o : o; U[b + q * 4] = q % 2 ? -1 : 1; U[b + q * 4 + 1] = q < 2 ? l.l : m; U[b + q * 4 + 2] = k; U[b + q * 4 + 3] = this.now; } if (k === 1 && this.onCut) this.onCut((x + l.x) / 2, (z + l.z) / 2, w, this.now);
          this.lo = Math.min(this.lo, n); this.hi = Math.max(this.hi, n); this.i = (n + 1) % this.N; this.L[id] = { x, y, z, t: now, nx, nz, o, k, w, l: m }; return true;
        }
      } this.L[id] = { x, y, z, t: now, o, k, w, l: 0 }; return false;
    }
    flush(dt, wet) { this.t += dt; this.wU.value = wet; if (this.hi < 0) return; const n = this.hi - this.lo + 1; for (const k of ['position', 'color', 'aU']) { const a = this.g.attributes[k]; a.clearUpdateRanges(); if (n < this.N) a.addUpdateRange(this.lo * V * a.itemSize, n * V * a.itemSize); a.needsUpdate = true; } this.lo = this.N; this.hi = -1; }
  };
}
