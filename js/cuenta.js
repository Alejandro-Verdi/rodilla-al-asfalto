// Cuenta (correo y contraseña) y partida guardada.
// La partida vive en el móvil y, si se puede, en un documento privado de la nube. Sin nube queda el código de respaldo.
{
  const { clamp } = G, KEY = 'rodilla-al-asfalto-1', BAK = KEY + '-copia', $ = s => document.querySelector(s), { esc, IC } = G.uiKit, Pf = G.Profile;
  const rid = () => { const a = new Uint32Array(3); try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < 3; i++) a[i] = Math.random() * 4e9; } return [...a].map(x => x.toString(36)).join(''); }, wait = ms => new Promise(r => setTimeout(r, ms)), lim = (p, ms) => Promise.race([p, wait(ms).then(() => { throw Object.assign(new Error('lento'), { code: 'timeout' }); })]);
  // Quita de los textos lo que podría convertirse en etiquetas: un código de respaldo puede venir de otra persona
  const clean = (v, d = 0) => { if (typeof v === 'string') return v.replace(/[<>`]/g, '').slice(0, 4000); if (!v || typeof v !== 'object') return typeof v === 'number' && !isFinite(v) ? 0 : v; if (d > 14) return null; if (Array.isArray(v)) return v.slice(0, 20000).map(x => clean(x, d + 1)); const o = {}; for (const k of Object.keys(v).slice(0, 5000)) if (k !== '__proto__' && !/[<>"]/.test(k)) o[k] = clean(v[k], d + 1); return o; };
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), sum = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const pipe = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
  const Code = G.SaveCode = {
    async make(S) { const o = Object.assign({}, S, { ghosts: {} }); let u = new TextEncoder().encode(JSON.stringify(o)), k = 'A'; if (window.CompressionStream) try { u = await pipe(u, new CompressionStream('deflate')); k = 'B'; } catch (e) { } const b = b64(u); return `RODILLA${k}-${sum(b)}-${b}`; },
    async read(t) { const m = String(t).replace(/\s+/g, '').match(/RODILLA([AB])-([0-9a-z]+)-([A-Za-z0-9+/=]+)/); if (!m) throw new Error('Esto no es un código de respaldo. Tiene que empezar por RODILLA.'); if (sum(m[3]) !== m[2]) throw new Error('Al código le falta un trozo. Cópialo entero otra vez.'); let u = un64(m[3]); if (m[1] === 'B') { if (!window.DecompressionStream) throw new Error('Este navegador no puede abrir el código. Actualízalo.'); u = await pipe(u, new DecompressionStream('deflate')); } const o = JSON.parse(new TextDecoder().decode(u)); if (!o || typeof o !== 'object' || !o.pf) throw new Error('El código no contiene una partida.'); return clean(o); }
  };

  G.Cloud = class {
    // st: wait (conectando), on (con nube), local (sin nube). cs: nada, dos (dos partidas distintas)
    constructor(g) { this.g = g; this.st = 'wait'; this.rem = null; this.two = null; this.gh = {}; this.arch = {}; this.agh = {}; this.moving = false; this.busy = false; this.fail = 0; this.at = 0; this.err = ''; document.addEventListener('visibilitychange', () => { if (document.hidden) this.push(true); }); setInterval(() => this.tick(), 4000); this.start(); }
    get acc() { return this.g.S.acc; }
    // hay progreso en este móvil que se pueda perder
    get has() { const S = this.g.S; return !!(S.car || S.pf && (S.pf.xp > 0 || Object.keys(S.pf.own).length)); }
    get inn() { const a = this.acc; return !!(a && a.id && (a.mail || a.guest) && !a.out); }
    async start() {
      try {
        const C = window.claude; if (!C || !C.use) throw 0; const user = await C.use('user'); if (!user) throw 0; const id = await user.id(); if (!id) throw 0; this.uid = id; const db = await C.use('db'); if (!db) throw 0; this.db = db; this.dir = 'data/users/' + id;
        let q = null; for (let i = 0; i < 3 && !q; i++) { try { const s = await lim(db.collection(this.dir).get(), 10000); if (s.metadata && s.metadata.fromCache && !s.docs.length) { await wait(1500); continue; } q = s; } catch (e) { if (e && /permission|denied|unauth/.test(e.code || '')) throw e; await wait(1500 * (i + 1)); } } if (!q) throw 0;
        for (const d of q.docs) { const v = d.data(); if (d.id === 'save') this.rem = v; else if (d.id === 'sesion') this.sout = !!v.out; else if (d.id.startsWith('ghost-')) this.gh[d.id.slice(6)] = v; else if (d.id.startsWith('cuenta-')) this.arch[d.id.slice(7)] = v; else if (d.id.startsWith('cghost-')) this.agh[d.id.slice(7)] = v; } this.st = 'on'; try { db.doc(this.dir + '/save').onSnapshot(s => { if (s.metadata && s.metadata.fromCache || !s.exists) return; const v = s.data(); if (!this.moving && v.dev !== this.dev() && v.rev > (this.rem ? this.rem.rev : 0)) { this.rem = v; this.meet(); } }, () => { }); } catch (e) { }
      } catch (e) { this.st = 'local'; } this.meet(); this.draw();
    }
    dev() { try { let d = localStorage.getItem(KEY + '-movil'); if (!d) localStorage.setItem(KEY + '-movil', d = rid()); return d; } catch (e) { return this._d || (this._d = rid()); } }
    // Compara la partida del móvil con la de la nube
    meet() {
      const r = this.rem, a = this.acc; if (this.moving) return;
      // El móvil ha perdido su memoria: se entra solo con la partida privada de la nube, salvo que se cerrara sesión
      if (this.st === 'on' && r && !a && !this.has && !this.sout) { this.want = true; return this.take(); }
      if (this.st === 'on' && r && !a && this.has) { this.two = true; return; } if (this.st !== 'on' || !this.inn) return; if (!r) { this.push(true); return; } if (a.id === r.acc && a.base === r.rev) { if (a.dirty) this.push(); return; } if (a.id === r.acc && !a.dirty) { this.want = true; return this.take(); } if (r.dev === this.dev() && a.id === r.acc) { a.base = r.rev; return this.push(); } this.two = true; this.ask();
    }
    ask() { const g = this.g; if (this.two && g.state === 'menu' && g.ui.screen === 'menu') g.ui.account(); }
    // Trae la partida de la nube, solo desde los menús
    take() { const g = this.g; if (!this.want || g.state !== 'menu') return; this.want = false; const S = this.parse(this.rem); if (!S) return; this.two = false; this.swap(S); }
    parse(r) { try { const S = clean(JSON.parse(r.json)); if (!S || !S.pf) return null; S.ghosts = {}; for (const k in this.gh) try { S.ghosts[k] = clean(JSON.parse(this.gh[k].json)); } catch (e) { } S.acc = Object.assign({}, S.acc, { id: r.acc, base: r.rev, dirty: 0, out: 0, g: Object.fromEntries(Object.entries(S.ghosts).map(([k, v]) => [k, v.t])) }); return S; } catch (e) { return null; } }
    swap(S, keep = true) { const g = this.g; if (keep) this.copy(); g.S = G.fixSave(S); this.quiet = true; g.store(); this.quiet = false; g.apply(); g.dress(); if (g.state === 'menu') g.ui.menu(); }
    copy() { try { const s = JSON.stringify(Object.assign({}, this.g.S, { ghosts: {} })); if (this.acc || this.has) localStorage.setItem(BAK, s); } catch (e) { } }
    old() { try { const o = JSON.parse(localStorage.getItem(BAK)); return o && o.pf ? o : null; } catch (e) { return null; } }
    // cada vez que el juego guarda en el móvil
    touch() { const a = this.acc; if (!a || this.quiet) return; a.dirty = 1; a.upd = Date.now(); }
    tick() { this.ask(); if (this.want) this.take(); if (this.inn && this.acc.dirty && Date.now() - this.at > 12000) this.push(); }
    async push(now) {
      const g = this.g, a = this.acc; if (this.st !== 'on' || !this.inn || this.busy || this.moving || this.two || this.want || !now && this.next && Date.now() < this.next) return false; if (!a.dirty && this.rem) return true; this.busy = true; this.at = Date.now(); const S = g.S, up = a.upd, rev = (this.rem && this.rem.acc === a.id ? this.rem.rev : 0) + 1; let ok = false;
      try {
        const json = JSON.stringify(Object.assign({}, S, { ghosts: {}, acc: { id: a.id, name: a.name, t: a.t, mail: a.mail, salt: a.salt, ph: a.ph } })); if (json.length > 230000) throw Object.assign(new Error('grande'), { code: 'grande' }); const d = { v: 1, acc: a.id, rev, dev: this.dev(), upd: Date.now(), name: String(S.name).slice(0, 18), xp: S.pf.xp, coins: S.pf.coins, year: S.car ? S.car.year : 0, json };
        await lim(this.db.doc(this.dir + '/save').set(d), 15000); this.rem = d; a.base = rev; if (a.upd === up) a.dirty = 0; a.g = a.g || {}; for (const k in S.ghosts) if (a.g[k] !== S.ghosts[k].t) { const j = JSON.stringify(S.ghosts[k]); if (j.length < 230000) await lim(this.db.doc(this.dir + '/ghost-' + k).set({ json: j, t: S.ghosts[k].t }), 15000); a.g[k] = S.ghosts[k].t; } this.quiet = true; g.store(); this.quiet = false; this.fail = 0; this.next = 0; this.err = ''; this.last = Date.now(); ok = true;
      } catch (e) { const c = e && e.code || ''; if (/permission|denied|invalid_argument|unauth/.test(c)) { this.st = 'local'; this.why = 'perm'; } else { this.fail++; this.next = Date.now() + Math.min(300000, 15000 * 2 ** this.fail); this.err = c === 'grande' ? 'La partida es demasiado grande para la nube.' : 'No se ha podido guardar en la nube. Se intentará otra vez.'; } }
      this.busy = false; this.draw(); return ok;
    }
    create(name) { const S = this.g.S, n = String(name || '').replace(/[<>`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18); if (!n) return false; S.name = n; S.acc = { id: rid(), name: n, t: Date.now(), dirty: 1, upd: Date.now(), base: 0, out: 0 }; this.g.store(); this.g.dress(); this.push(true); return true; }
    session(out) { this.sout = !!out; if (this.db) return this.db.doc(this.dir + '/sesion').set({ out: out ? 1 : 0 }).catch(() => { }); }
    enter() { this.session(0); const r = this.rem, a = this.acc; if (r && (!a || a.id !== r.acc || !a.dirty)) { const S = this.parse(r); if (S) { this.swap(S, !!a && a.id !== r.acc); return; } } if (a) { a.out = 0; this.g.store(); this.meet(); if (!this.two) this.g.ui.menu(); } }
    pick(k) { if (k === 'c') { const S = this.parse(this.rem); this.keep(this.g.S, S); this.two = false; if (S) this.swap(S); return; } const S = this.g.S, a = S.acc = S.acc && S.acc.id ? S.acc : { id: rid(), name: S.name, t: Date.now(), base: 0 }; this.copyOf(this.rem); this.keep(this.parse(this.rem), S); this.rem = Object.assign({}, this.rem, { acc: a.id }); a.base = this.rem.rev; a.dirty = 1; a.out = 0; a.g = {}; this.two = false; this.push(true); this.g.ui.menu(); }
    copyOf(r) { try { const S = this.parse(r); if (S) { S.ghosts = {}; localStorage.setItem(BAK, JSON.stringify(S)); } } catch (e) { } }
    async out() { await Promise.race([Promise.all([this.push(true), this.session(1)]), wait(2500)]); this.acc.out = 1; this.quiet = true; this.g.store(); this.quiet = false; this.g.ui.account(); }
    // Cuentas guardadas: cada una se archiva aparte (en el móvil y en la nube) para poder volver a entrar con su correo
    slot(mail) { return sum(mail) + '-' + mail.length; }
    locals() { try { return JSON.parse(localStorage.getItem(KEY + '-cuentas')) || {}; } catch (e) { return {}; } }
    // La cuenta archivada más reciente de un correo
    found(mail) { const k = this.slot(mail), l = this.locals()[k], c = this.arch[k]; let S = null; if (c) try { S = clean(JSON.parse(c.json)); S.ghosts = {}; for (const id in this.agh) if (id.startsWith(k + '-')) S.ghosts[id.slice(k.length + 1)] = clean(JSON.parse(this.agh[id].json)); } catch (e) { S = null; } if (l && (!S || (l.upd || 0) >= (c.upd || 0))) S = clean(l.S); return S && S.pf && S.acc && S.acc.mail === mail ? S : null; }
    // Archiva una partida. Si es del mismo correo que "other", no hace falta
    async keep(S, other) {
      const a = S && S.acc; if (!a || !a.mail || other && other.acc && other.acc.mail === a.mail) return true; const k = this.slot(a.mail), upd = Date.now(), o = Object.assign({}, S, { acc: { id: a.id, name: a.name, t: a.t, mail: a.mail, salt: a.salt, ph: a.ph } }), ghosts = Object.assign({}, S.ghosts), bare = Object.assign({}, o, { ghosts: {} }), json = JSON.stringify(bare); let ok = false;
      const all = this.locals(); for (const x of [o, bare]) try { all[k] = { upd, S: x }; localStorage.setItem(KEY + '-cuentas', JSON.stringify(all)); ok = true; break; } catch (e) { }
      if (this.st === 'on') try { const d = { json, upd }; await lim(this.db.doc(this.dir + '/cuenta-' + k).set(d), 15000); this.arch[k] = d; for (const id in ghosts) { const g = { json: JSON.stringify(ghosts[id]) }; if (g.json.length < 230000) { await lim(this.db.doc(this.dir + '/cghost-' + k + '-' + id).set(g), 15000); this.agh[k + '-' + id] = g; } } ok = true; } catch (e) { ok = false; }
      return ok;
    }
    // Deja la cuenta actual archivada y pasa a otra: la de "next", o una partida de cero con los ajustes de fábrica
    async change(next) {
      if (this.moving) return false; this.moving = true;
      try {
        for (let i = 0; i < 100 && this.busy; i++) await wait(200); if (this.busy) return false;
        const S = this.g.S, cloud = this.rem ? this.parse(this.rem) : null, mine = S.acc && S.acc.mail ? S : null;
        // Si la nube tiene una copia más nueva de esta cuenta, o de otra cuenta, también se archiva
        if (cloud && !(await this.keep(cloud, mine))) return false;
        if (mine && !(await this.keep(cloud && !mine.acc.dirty && cloud.acc.mail === mine.acc.mail ? cloud : mine))) return false;
        if (this.st === 'on') try { const q = await lim(this.db.collection(this.dir).get(), 10000); for (const d of q.docs) if (d.id === 'save' || d.id.startsWith('ghost-')) await lim(this.db.doc(this.dir + '/' + d.id).delete(), 10000); } catch (e) { return false; }
        this.rem = null; this.gh = {}; this.two = false; this.want = false; this.session(0); try { localStorage.removeItem(BAK); } catch (e) { }
        const u = this.g.ui; u.pv = u.snp = u.om = u.wr = null;
        if (next) { next.acc = Object.assign({}, next.acc, { base: 0, dirty: 1, upd: Date.now(), out: 0, g: {} }); }
        this.swap(next || {}, false); this.g.size(); return true;
      } finally { this.moving = false; }
    }
    // Borra la cuenta: primero se cambia a una partida vacía y después se quita su archivo
    async remove() {
      const a = this.g.S.acc || this.acc, mail = a && a.mail; if (this.st === 'wait') return false;
      if (!(await this.change(null))) return false; if (!mail) return true; const k = this.slot(mail);
      try { const l = this.locals(); delete l[k]; localStorage.setItem(KEY + '-cuentas', JSON.stringify(l)); } catch (e) { }
      if (this.st === 'on') try { const q = await lim(this.db.collection(this.dir).get(), 10000); for (const d of q.docs) if (d.id === 'cuenta-' + k || d.id.startsWith('cghost-' + k + '-')) await lim(this.db.doc(this.dir + '/' + d.id).delete(), 10000); } catch (e) { return false; }
      delete this.arch[k]; return true;
    }
    restore(S) { const a = this.acc; S.acc = Object.assign({}, a && a.id ? a : { id: rid(), t: Date.now(), base: 0 }, { name: S.name, dirty: 1, upd: Date.now(), out: 0 }); if (this.rem) { this.rem = Object.assign({}, this.rem, { acc: S.acc.id }); S.acc.base = this.rem.rev; } this.two = false; this.swap(S); this.touch(); this.push(true); }
    draw() { const u = this.g.ui; if (u.screen === 'account') u.account(); }
  };

  const day = t => { try { return new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  const sheet = (n, xp, coins, year, when) => `<b>${esc(n || 'Piloto')}</b><span>Nivel ${Pf.level(xp || 0).n}, ${Math.round(coins || 0)} monedas</span><span>${year ? 'Modo carrera: temporada ' + (+year || 1) : 'Sin modo carrera'}</span>${when ? `<span>${day(when)}</span>` : ''}`;
  Object.assign(G.UI.prototype, {
    // Pantalla de entrada: crear cuenta, iniciar sesión o elegir entre dos partidas
    // La cuenta contra la que se comprueban el correo y la contraseña
    accRef() { const C = this.g.cloud, a = C.acc, r = C.rem; if (r && (!a || a.id !== r.acc || !a.dirty)) { const S = C.parse(r); if (S) return S.acc; } return a; },
    account() {
      const g = this.g, C = g.cloud, S = g.S, a = C.acc, r = C.rem, val = id => $(id) ? $(id).value : null, keep = ['#acc-n', '#acc-m', '#acc-p'].map(val), foc = document.activeElement && document.activeElement.id; this.screen = 'account'; g.view('home'); let h, b, f;
      const field = (id, t, type, v, x) => `<label class="fl">${t}<input type="${type}" id="${id}" value="${esc(v || '')}" ${x}></label>`, note = '<p class="note" id="acc-e" role="alert"></p>', ref = this.accRef();
      const mail = field('acc-m', 'Correo', 'email', keep[1], 'maxlength="80" autocomplete="email"'), pass = field('acc-p', 'Contraseña', 'password', keep[2], 'maxlength="64"');
      if (C.two) { const P = S.pf; h = 'Hay dos partidas'; b = `<p>¿Con cuál sigues? La otra queda guardada como copia en este móvil.</p><div class="two"><button data-a="apick" data-v="m"><small>En este móvil</small>${sheet(S.name, P.xp, P.coins, S.car && S.car.year, a && a.upd)}</button><button data-a="apick" data-v="c"><small>En la nube</small>${sheet(r.name, r.xp, r.coins, r.year, r.upd)}</button></div>`; f = ''; }
      else if (this.accD) { h = '¿Crear una cuenta nueva?'; b = `<p>Empiezas de cero, sin ajustes ni cosméticos. La cuenta actual queda guardada: para recuperarla, inicia sesión con su correo y contraseña.</p>${note}`; f = '<button class="go line" data-a="adno">Volver</button><button class="go" data-a="adyes">Empezar de cero</button>'; }
      else if (C.st === 'wait' && !this.accW && !(ref && ref.mail)) { h = 'Tu cuenta'; b = '<p>Cargando.</p><div class="spin"><i></i></div>'; f = '<button class="go line" data-a="aguest">Jugar como invitado</button>'; if (!this.accT) this.accT = setTimeout(() => { this.accW = true; if (this.screen === 'account') this.account(); }, 9000); }
      else if (ref && ref.mail || this.accL) { h = 'Iniciar sesión'; b = `${mail}${pass}${note}<p><button class="chip" data-a="${ref && ref.mail ? 'adel' : 'anewv'}">Crear una cuenta nueva</button></p>`; f = `${ref && ref.mail ? '' : '<button class="go line" data-a="aguest">Jugar como invitado</button>'}<button class="go" data-a="aenter">Entrar</button>`; }
      else { const nm = keep[0] !== null ? keep[0] : S.name === 'Tú' ? '' : S.name; h = 'Crea tu cuenta'; b = `${field('acc-n', 'Nombre de piloto', 'text', nm, 'maxlength="18" autocomplete="off"')}${mail}${pass}${note}${C.has || r ? '<p class="note">Tu progreso actual pasa a esta cuenta.</p>' : '<p class="note">O entra como invitado: tu progreso se guarda en este navegador, sin correo ni contraseña.</p>'}<p><button class="chip" data-a="alog">Ya tengo una cuenta</button></p>`; f = '<button class="go line" data-a="aguest">Jugar como invitado</button><button class="go" data-a="anew">Crear cuenta</button>'; }
      this.set(`<section class="side nw acc"><div class="pn"><header><h2>${h}</h2></header><div class="bd">${b}</div>${f ? `<footer><span></span>${f}</footer>` : ''}</div></section>`); if (foc && /^acc-/.test(foc) && $('#' + foc)) $('#' + foc).focus();
    },
    myAccount(sure, msg) {
      this.screen = 'myacc'; const a = this.g.cloud.acc, mail = a && a.mail ? `<p>${esc(a.mail)}</p>` : '';
      this.sheet('Ajustes de cuenta', sure ? `<p><b>¿Eliminar la cuenta?</b> Se borra todo tu progreso y no se puede recuperar.</p><p role="alert">${msg || ''}</p>` : mail + '<p><button class="chip" data-a="aout">Cerrar sesión</button></p><p><button class="chip" data-a="adel1">Eliminar cuenta</button></p>', sure ? '<button class="go line" data-a="myacc">Cancelar</button><button class="go" data-a="adel2">Sí, eliminar</button>' : '');
    },
    // Entrada sin cuenta: el progreso queda en este navegador (localStorage)
    accGuest() {
      const g = this.g, C = g.cloud, n = $('#acc-n') ? $('#acc-n').value.trim() : '';
      if (!C.acc && !C.create(n || 'Invitado')) return;
      if (n && g.S.name !== n) { g.S.name = n.slice(0, 18); if (C.acc) C.acc.name = g.S.name; }
      Object.assign(C.acc, { guest: 1, out: 0 }); this.accL = 0; g.store(); g.dress(); this.menu();
    },
    async accSend(isNew) {
      const g = this.g, C = g.cloud, err = t => { const e = $('#acc-e'); if (e) e.textContent = t; };
      const mail = $('#acc-m').value.trim().toLowerCase(), pw = $('#acc-p').value, name = isNew ? $('#acc-n').value.trim() : '';
      if (isNew && !name) return err('Escribe un nombre de piloto.');
      if (!/^[^\s@<>`]+@[^\s@<>`]+\.[^\s@<>`]+$/.test(mail)) return err('Escribe un correo válido.');
      if (pw.length < 6) return err('La contraseña necesita al menos 6 caracteres.');
      if (this.accBusy) return; this.accBusy = true;
      try {
        const cur = this.accRef(), old = C.found(mail), here = !!(cur && cur.mail === mail);
        if (isNew && (old || here)) return err('Ese correo ya está asociado a otra cuenta. Inicia sesión o usa otro.');
        const ref = isNew ? null : here ? cur : old && old.acc; if (!isNew && !ref) return err(C.st === 'wait' ? 'Espera unos segundos y prueba otra vez.' : 'El correo o la contraseña no coinciden.');
        const salt = isNew ? b64(crypto.getRandomValues(new Uint8Array(16))) : ref.salt;
        const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
        const ph = b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: un64(salt), iterations: 100000 }, key, 256)));
        if (!isNew) { if (mail !== ref.mail || ph !== ref.ph) return err('El correo o la contraseña no coinciden.'); if (here) C.enter(); else if (!(await C.change(old))) return err('No se ha podido cambiar de cuenta. Prueba con conexión.'); this.accL = 0; this.accBusy = false; if (!here) { C.push(true); this.menu(); } return; }
        if (C.rem && !C.has) { const S = C.parse(C.rem); if (S) C.swap(S, false); }
        if (!C.acc && !C.create(name)) return err('Escribe un nombre de piloto.');
        Object.assign(C.acc, { mail, salt, ph, out: 0 }); C.session(0); C.touch(); g.store(); C.push(true); this.menu();
      } catch (e) { err('No se ha podido completar. Prueba otra vez.'); } finally { this.accBusy = false; }
    },
    act6(a, v) {
      const C = this.g.cloud;
      switch (a) {
        case 'anew': this.accSend(true); break; case 'aenter': this.accSend(false); break; case 'aguest': this.accGuest(); break; case 'apick': C.pick(v); break; case 'aout': C.out(); break;
        case 'myacc': this.myAccount(); break; case 'adel1': this.myAccount(1); break;
        case 'adel2': C.remove().then(ok => { if (ok) this.menu(); else this.myAccount(1, 'No se ha podido eliminar. Prueba con conexión.'); }); break;
        case 'adel': this.accD = 1; this.account(); break; case 'adno': this.accD = 0; this.account(); break;
        case 'alog': this.accL = 1; this.account(); break; case 'anewv': this.accL = 0; this.account(); break;
        case 'adyes': if (C.st === 'wait') { $('#acc-e').textContent = 'Espera unos segundos y prueba otra vez.'; break; } C.change(null).then(ok => { if (ok) { this.accD = 0; this.accL = 0; this.account(); } else { const e = $('#acc-e'); if (e) e.textContent = 'No se ha podido guardar la cuenta actual. Prueba con conexión.'; } }); break;
        default: return false;
      } return true;
    }
  });
}
// Recordatorio de guardado manual cada 15 minutos. Si toca en plena carrera, espera a la pausa o al final.
{
  const EVERY = 15 * 60000; let last = Date.now(), box = null;
  const hide = () => { if (box) box.remove(); box = null; };
  G.Cloud.prototype.remind = function () {
    if (box || !this.inn || this.g.state === 'race' || Date.now() - last < EVERY) return;
    box = document.createElement('div'); box.setAttribute('role', 'status');
    box.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 6px);left:50%;transform:translateX(-50%);z-index:60;display:flex;gap:8px;align-items:center;padding:4px 6px 4px 12px;border-radius:99px;background:rgba(15,15,18,.92);color:#fff;font:600 13px Barlow,sans-serif;white-space:nowrap';
    const txt = document.createElement('span'), save = document.createElement('button'), x = document.createElement('button'), css = 'border:0;border-radius:99px;padding:5px 10px;font:inherit;color:#fff;cursor:pointer;';
    txt.textContent = 'Recuerda guardar'; save.textContent = 'Guardar'; save.style.cssText = css + 'background:#c8141d'; x.textContent = '✕'; x.setAttribute('aria-label', 'Cerrar'); x.style.cssText = css + 'background:transparent';
    const close = () => { last = Date.now(); hide(); };
    x.onclick = close;
    save.onclick = async () => { save.remove(); x.remove(); this.g.store(); this.next = 0; const ok = await this.push(true); txt.textContent = ok ? 'Partida guardada' : 'Guardada en este móvil'; setTimeout(close, 2500); };
    box.append(txt, save, x); document.body.append(box);
  };
  const tick = G.Cloud.prototype.tick;
  G.Cloud.prototype.tick = function () { tick.call(this); if (box && (this.g.state === 'race' || !this.inn)) hide(); this.remind(); };
}
// Aviso animado cada vez que entran monedas. En carrera o cargando, espera a salir.
{
  const start = G.Cloud.prototype.start;
  const show = n => {
    const box = document.createElement('div'); box.setAttribute('role', 'status');
    box.style.cssText = 'position:fixed;inset:0;z-index:70;pointer-events:none;display:flex;align-items:center;justify-content:center';
    const coin = 'width:18px;height:18px;border-radius:50%;background:#ffc23a;border:2px solid #a8740c;box-sizing:border-box';
    const tag = document.createElement('b'); tag.textContent = '+' + n + ' monedas';
    tag.style.cssText = 'padding:8px 20px;border-radius:99px;background:rgba(15,15,18,.94);color:#ffc23a;font:italic 800 30px "Barlow Condensed",sans-serif';
    box.append(tag); document.body.append(box);
    if (tag.animate) {
      tag.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: .15 }, { transform: 'scale(1)', opacity: 1, offset: .25 }, { transform: 'scale(1)', opacity: 1, offset: .8 }, { transform: 'translateY(-40px)', opacity: 0 }], { duration: 2200, fill: 'forwards' });
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) for (let i = 0; i < 16; i++) {
        const c = document.createElement('i'), a = i / 16 * 6.283, r = 90 + Math.random() * 90; c.style.cssText = 'position:absolute;' + coin; box.append(c);
        c.animate([{ transform: 'translate(0,0) rotateY(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) rotateY(720deg)`, opacity: 1, offset: .6 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + 120}px) rotateY(1080deg)`, opacity: 0 }], { duration: 1300 + Math.random() * 500, easing: 'ease-out', fill: 'forwards' });
      }
    }
    setTimeout(() => box.remove(), 2300);
  };
  G.Cloud.prototype.start = function () {
    let S = null, last = 0;
    setInterval(() => {
      const g = this.g, now = g.S && g.S.pf; if (!now) return;
      // Partida cambiada (nube o código de respaldo): no son monedas ganadas
      if (g.S !== S) { S = g.S; last = now.coins; return; }
      if (g.state === 'race' || g.state === 'load') return;
      const n = now.coins - last; last = now.coins;
      if (n > 0) { show(Math.round(n)); if (g.state !== 'results' && g.audio) try { g.audio.blip('coins'); } catch (e) { } }
    }, 400);
    return start.call(this);
  };
}
