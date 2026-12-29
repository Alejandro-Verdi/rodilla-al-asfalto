// Extras de imagen: hierba en 3D junto a la pista, sombras de las nubes y sierras en el horizonte.
{
  const { clamp, lerp, smooth, mod, rng, noise2, fbm } = G, TH = THREE;

  // Sombra de las nubes: se suma a cualquier material del escenario. Solo oscurece la luz directa del sol
  const CS = 'uniform sampler2D uNc; uniform vec4 uCs; varying vec2 vCw; float csh(vec2 w){ vec2 p=w*.00042+uCs.xy; float n=texture2D(uNc,p).a*.62+texture2D(uNc,p*2.9).r*.38; return 1.-uCs.z*smoothstep(uCs.w,uCs.w+.1,n); }';
  Object.assign(G.World.prototype, {
    cloudU() { return this._cu || (this._cu = { uNc: { value: this.noise }, uCs: { value: new TH.Vector4(0, 0, 0, .56) } }); },
    shade(m) {
      if (!m || m.userData.cs) return m; m.userData.cs = 1; const f = m.onBeforeCompile, U = this.cloudU(), key = f.toString() + '|nubes'; m.customProgramCacheKey = () => key;
      m.onBeforeCompile = (s, r) => {
        f.call(m, s, r); Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCw;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 cw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ncw=instanceMatrix*cw;\n#endif\nvCw=(modelMatrix*cw).xz; }');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + CS).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float ck=csh(vCw); reflectedLight.directDiffuse*=ck; reflectedLight.directSpecular*=ck; }');
      }; return m;
    },
    // Avanza con las nubes; con el cielo cubierto ya no hay sombras sueltas
    clouds() {
      const W = this.W, c = W.cloud, U = this.cloudU().uCs.value, t = this.skyU.uT.value; U.x = t * .0011; U.y = t * .0004; U.z = this.night ? 0 : .62 * (1 - smooth(.55, .9, c)) * (1 - W.fog); U.w = lerp(.575, .3, smooth(0, .9, c));
    },
    // Dos sierras más cerca que la del fondo, cada una con su perfil y su bruma
    ranges() {
      const b = this.T.box, th = this.th, far = new TH.Color(th.far), hz = new TH.Color(th.haze); this.rg = [];
      for (const [R, k, sd, mix, base] of [[2700, 3.2, 21, .5, 26], [1950, 1.5, 47, .78, 12]]) {
        const K = 150, P = [], C = [], I = [], hill = Math.max(th.hill, 26), c = far.clone().multiplyScalar(.55); for (let i = 0; i <= K; i++) {
          const a = i / K * 6.2832, x = Math.cos(a), z = Math.sin(a), sea = th.sea ? 1 - smooth(-.1, .35, x * .97 + z * .24) : 1, n = fbm(x * 5 + sd, z * 5 + sd * 2, 5), y = Math.max(-60, ((n - .3) * hill * k + base + (noise2(x * 90 + sd, z * 90) - .5) * 9) * sea - (1 - sea) * 60), s = th.hill > 200 && R > 2000 ? smooth(190, 300, y) : 0;
          P.push(b.cx + x * R, -90, b.cz + z * R, b.cx + x * R, y * .45, b.cz + z * R, b.cx + x * R, y, b.cz + z * R); const v = .85 + .3 * noise2(x * 40 + sd, z * 40); C.push(0, 0, 0, mix * .55, 0, 0, mix * v, s, 0); if (i < K) for (const e of [0, 1]) { const q = i * 3 + e; I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
        }
        const g = new TH.BufferGeometry(); g.setAttribute('position', new TH.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new TH.Float32BufferAttribute(C, 3)); g.setIndex(I); const U = { uH: { value: hz.clone() }, uC: { value: c }, uL: { value: 1 }, uF: { value: 0 } };
        const m = new TH.Mesh(g, new TH.ShaderMaterial({ side: TH.DoubleSide, uniforms: U, vertexShader: 'attribute vec3 aK; varying vec3 vK; varying vec2 vP; void main(){ vK=aK; vP=vec2(atan(position.x,position.z)*900.,position.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vK; varying vec2 vP; uniform vec3 uH,uC; uniform float uL,uF; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } void main(){ float t=n(vP*vec2(.022,.05))*.6+n(vP*vec2(.07,.16))*.4; vec3 c=mix(uC*(.55+.9*t),vec3(.86,.9,.95),vK.y*step(.35,t+vK.y*.4))*uL; gl_FragColor=vec4(mix(uH,c,vK.x*(1.-uF)),1.); }' })); m.frustumCulled = false; m.renderOrder = -5; this.scene.add(m); this.rg.push(U);
      }
    }
  });

  // ---- hierba en 3D ----
  const LEN = 24;
  G.Blades = class {
    // k: 1 poca, 2 normal, 3 mucha
    constructor(w, k) {
      this.w = w; this.k = k; const T = this.T = w.T, th = w.th, dry = T.def.theme === 'desierto' ? .1 : 1; this.D = [0, 46, 66, 96][k]; this.wd = [0, 5, 6.5, 9][k]; this.den = [0, 5, 8, 12][k] * dry; this.n = Math.floor(T.len / LEN); this.N = Math.ceil(LEN * this.wd * 2 * this.den); this.c = new Float32Array(this.n * 3); for (let i = 0; i < this.n; i++) { const p = T.at((i + .5) * LEN); this.c.set([p.x, p.y, p.z], i * 3); }
      this.on = new Map(); this.free = []; this.cuts = new Map(); this.grp = new TH.Group(); w.scene.add(this.grp);
      // una mata: varias briznas que se abren
      const r = rng(77), P = [], S = [], I = [], NB = k > 1 ? 6 : 7, sg = k > 1 ? [0, .5, 1] : [0, 1]; for (let b = 0; b < NB; b++) { const a = b * 2.4 + r(), o = .03 + .1 * r(), ln = .25 + .75 * r(), h = .55 + .45 * r(), x = Math.cos(a), z = Math.sin(a), b0 = P.length / 3; for (const y of sg) { const e = o + ln * y * y * .09; for (const q of y < 1 ? [-1, 1] : [0]) { P.push(x * e, y * h, z * e); S.push(-z * q * (1 - y * .5), x * q * (1 - y * .5), y); } } if (k > 1) I.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2, b0 + 2, b0 + 3, b0 + 4); else I.push(b0, b0 + 1, b0 + 2); }
      this.pos = new TH.Float32BufferAttribute(P, 3); this.side = new TH.Float32BufferAttribute(S, 3); this.idx = I; const U = this.U = { uN: { value: w.noise }, uG1: { value: new TH.Color(th.grass) }, uG2: { value: new TH.Color(th.grass2) }, uT: { value: 0 }, uD: { value: this.D }, uWi: { value: .3 }, uPl: { value: new TH.Vector4() }, uPv: { value: new TH.Vector2() }, uNow: { value: 1e9 }, uWt: { value: 0 } };
      const m = this.m = new TH.MeshLambertMaterial({ side: TH.DoubleSide }); m.onBeforeCompile = s => {
        Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aP; attribute vec3 aS; attribute float aC; uniform sampler2D uN; uniform vec3 uG1,uG2; uniform float uT,uD,uWi,uNow; uniform vec4 uPl; uniform vec2 uPv; varying vec3 vGc;')
          .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(aS.y*.35,1.,-aS.x*.35));')
          .replace('#include <begin_vertex>', `float sc=fract(aP.w), ro=floor(aP.w)*.0982, cs=cos(ro), sn=sin(ro), y=aS.z, dis=distance(aP.xyz,cameraPosition); float cut=step(aC,uNow); float h=sc*(1.-smoothstep(uD*.6,uD,dis))*mix(1.,.16,cut);
            vec3 q=position*vec3(1.,h,1.)*vec3(1.+sc*2.,1.,1.+sc*2.)+vec3(aS.x,0.,aS.y)*(.006+dis*.0009); q.xz=mat2(cs,-sn,sn,cs)*q.xz;
            float wv=sin(uT*2.3+aP.x*.31+aP.z*.27)+.5*sin(uT*5.1+aP.x*1.3-aP.z*.9); vec2 sw=vec2(.8,.6)*(wv*.35+.55)*uWi; vec2 dp=aP.xz-uPl.xz; float ws=exp(-dot(dp,dp)*.32)*uPl.w; sw+=uPv*ws*1.6+vec2(sin(uT*31.+aP.x*9.),cos(uT*27.+aP.z*9.))*ws*.5; q.xz+=sw*y*y*h*.75; q.y-=dot(sw,sw)*y*h*.12;
            vec3 transformed=aP.xyz+q; float g1=texture2D(uN,aP.xz*.035).r, g2=texture2D(uN,aP.xz*.31).b; float rn=fract(aP.w*7.13+aP.x); vGc=mix(uG1,uG2,g1)*(.66+.6*g2)*(.62+1.25*y)*(.82+.36*rn); vGc=mix(vGc,vGc*vec3(1.5,1.25,.7),step(.86,rn)*.6); vGc=mix(vGc,vec3(.06,.038,.02),cut*.7);`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGc; uniform float uWt;').replace('#include <color_fragment>', 'float gl0=dot(vGc,vec3(.3,.59,.11)); diffuseColor.rgb=mix(vec3(gl0),vGc,.86)*mix(1.,.72,uWt);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal*=faceDirection;');
      }; w.shade(m);
    }
    slot() { const g = new TH.InstancedBufferGeometry(); g.setAttribute('position', this.pos); g.setAttribute('aS', this.side); g.setIndex(this.idx); const p = new TH.InstancedBufferAttribute(new Float32Array(this.N * 4), 4), c = new TH.InstancedBufferAttribute(new Float32Array(this.N), 1); p.setUsage(TH.DynamicDrawUsage); c.setUsage(TH.DynamicDrawUsage); g.setAttribute('aP', p); g.setAttribute('aC', c); g.boundingSphere = new TH.Sphere(new TH.Vector3(), 22); const m = new TH.Mesh(g, this.m); m.receiveShadow = true; this.grp.add(m); return { m, g, p, c, n: 0 }; }
    build(i) {
      const T = this.T, s = this.free.pop() || this.slot(), r = rng(i * 91 + 7), A = s.p.array, w = this.w; let n = 0; const s0 = i * LEN, m = this.N / 2; s.i = i;
      for (const sd of [-1, 1]) for (let e = 0; e < m; e++) {
        const S = s0 + r() * LEN, u = r(), ro = r(), hr = r(), k = Math.floor(S / T.ds) % T.n, hw = T.hw[k], kb = (sd > 0 ? T.kerbR : T.kerbL)[k], B = (sd > 0 ? T.BR : T.BL)[k], a0 = hw + (kb > .05 ? 1.5 : .14), a1 = Math.min(B - .35, hw + this.wd); if (a1 <= a0) continue; const d = sd * (a0 + Math.pow(u, 1.35) * (a1 - a0)); if (T.surface(S, d) !== 'grass') continue;
        const x = T.lin(T.X, S) + T.lin(T.rx, S) * d, z = T.lin(T.Z, S) + T.lin(T.rz, S) * d, tl = smooth(.5, .8, noise2(x * .35 + 9, z * .35)), ed = smooth(hw + 1.2, hw + 4, Math.abs(d)); let h = .06 + .06 * hr + (.04 + .2 * tl * hr) * (.35 + .65 * ed); for (const l of w.logos || []) if (l.sd === sd && Math.abs(l.s - S) < l.l && Math.abs(d) > l.a && Math.abs(d) < l.b) h = .018; A[n * 4] = x; A[n * 4 + 1] = T.height(S, d) - .012; A[n * 4 + 2] = z; A[n * 4 + 3] = Math.floor(ro * 63) + clamp(h, .01, .9); n++;
      }
      // en desorden, para poder dibujar menos de lejos sin que se note
      for (let a = n - 1; a > 0; a--) { const b = (r() * (a + 1)) | 0; for (let q = 0; q < 4; q++) { const t = A[a * 4 + q]; A[a * 4 + q] = A[b * 4 + q]; A[b * 4 + q] = t; } }
      s.n = n; s.c.array.fill(2e9); for (const c of this.cuts.get(i) || []) this.mow(s, c); s.p.needsUpdate = s.c.needsUpdate = true; s.g.boundingSphere.center.set(this.c[i * 3], this.c[i * 3 + 1], this.c[i * 3 + 2]); s.m.visible = true; this.on.set(i, s);
    }
    mow(s, [x, z, w, t]) { const A = s.p.array, C = s.c.array, R = w * w; let h = false; for (let k = 0; k < s.n; k++) { const dx = A[k * 4] - x, dz = A[k * 4 + 2] - z; if (dx * dx + dz * dz < R && C[k] > t) { C[k] = t; h = true; } } return h; }
    // Una rueda o un cuerpo arranca la hierba aquí, en el momento t
    cut(x, z, w, t) { for (let i = 0; i < this.n; i++) { const dx = this.c[i * 3] - x, dz = this.c[i * 3 + 2] - z; if (dx * dx + dz * dz > 420) continue; const c = [x, z, Math.max(.24, w * 1.15), t], L = this.cuts.get(i) || []; if (L.length < 500) L.push(c); this.cuts.set(i, L); const s = this.on.get(i); if (s && this.mow(s, c)) s.c.needsUpdate = true; } }
    clear() { this.cuts.clear(); for (const s of this.on.values()) { s.c.array.fill(2e9); s.c.needsUpdate = true; } }
    update(dt, cam, wind, wet, eco) {
      const p = cam.position, U = this.U, D = this.D; U.uT.value = (U.uT.value + dt * (.7 + wind * .8)) % 3600; U.uWi.value = clamp(.18 + wind * .5, .1, 1); U.uWt.value = wet; const lp = this.lp || (this.lp = new TH.Vector3(1e9, 0, 0)); let bd = lp.distanceTo(p) > 25 ? 99 : 2; lp.copy(p);
      for (const [i, s] of this.on) { const d = Math.hypot(this.c[i * 3] - p.x, this.c[i * 3 + 1] - p.y, this.c[i * 3 + 2] - p.z); if (d > D + 40) { s.m.visible = false; this.on.delete(i); this.free.push(s); } else { s.m.visible = d < D + 13; s.g.instanceCount = Math.floor(s.n * lerp(1, .3, clamp((d - 14) / D, 0, 1)) * (eco ? .5 : 1)); } }
      for (let i = 0; i < this.n && bd; i++) if (!this.on.has(i)) { const dx = this.c[i * 3] - p.x, dz = this.c[i * 3 + 2] - p.z; if (dx * dx + dz * dz < (D + 20) ** 2) { this.build(i); bd--; } }
    }
  };
}
