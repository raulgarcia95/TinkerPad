/* =====================================================================
   papallona/fisica.js — Mundo físico del Efecto Mariposa.

   PP.crearMon(eventos) devuelve un mundo con todo lo que Rapier no trae:
     cuerdas     distancia máxima entre dos enganches, pasando o no por
                 poleas; inextensibles, solo tiran (nunca empujan)
     imanes      polos iguales se repelen y distintos se atraen; el acero
                 siempre se acerca. La fuerza cae muy deprisa con la distancia
     viento      chorro de aire que pierde fuerza al alejarse y que las
                 piezas fijas tapan
     fuego y agua la llama quema cuerdas, derrite hielo y revienta globos; el
                 viento y el agua la apagan. El agua se guarda en los cubos y pesa
     tijeras     al cerrarse cortan la cuerda que tengan entre las hojas
     engranajes  el motor arrastra las ruedas que engranan; dos ruedas
                 seguidas giran en sentidos contrarios

   EL EFECTO MARIPOSA (cadena causal)
   Solo cuenta lo que empieza en la bola de salida. Un objeto se «activa»
   cuando otro ya activo lo empuja, tira de él, lo atrae, lo sopla, lo
   enciende o le quita lo que lo sostenía. Un objetivo solo vale si lo
   consigue un objeto activo y si todas las piezas obligatorias del reto
   (cal) se han activado: dejar caer una pieza encima no sirve.
   ===================================================================== */
(function () {
  const S = TK.S;
  const PAS = 1 / 120, VMAX = 40;
  const IMAN = { acer: 1.6, pol: 1.2 };
  PP.PAS = PAS;

  const suma = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const resta = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const norma = (a) => Math.hypot(a.x, a.y);
  const punt = (a, b) => a.x * b.x + a.y * b.y;

  /** Enganche k de una pieza: cuerpo y punto local (px). */
  PP.ancora = (rec, k) => {
    const def = PP.PECES[rec.tipo], [x, y] = def.ganxos[k];
    return { rb: rec.inst.cuerpos[def.cosGanxo || 0], x, y };
  };
  PP.puntAncora = (rec, k) => { const a = PP.ancora(rec, k); return PP.mon(a.rb, a.x, a.y); };

  /**
   * Camino de una cuerda (unidades) entre A y B por encima de sus poleas.
   * Devuelve los puntos, el largo total y las direcciones en que tira de cada extremo.
   */
  PP.camiCorda = (A, B, vies) => {
    const r = PP.RPOL * S, punts = [A];
    let llarg = 0, antic = A;
    vies.forEach((v, j) => {
      const c = { x: TK.X(v.x), y: TK.Y(v.y) };
      const seg = j + 1 < vies.length ? { x: TK.X(vies[j + 1].x), y: TK.Y(vies[j + 1].y) } : B;
      const esq = antic.x <= seg.x; // ¿se llega por la izquierda?
      const tangent = (p, deEsq) => {
        const d = resta(p, c), D = Math.max(norma(d), r * 1.001), b = Math.atan2(d.y, d.x), al = Math.acos(r / D);
        return deEsq ? b - al : b + al;
      };
      const t1 = tangent(antic, esq), t2 = tangent(seg, !esq);
      let arc = esq ? t1 - t2 : t2 - t1;
      arc = ((arc % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      if (arc > 1.75 * Math.PI) arc = 0;
      const P1 = { x: c.x + r * Math.cos(t1), y: c.y + r * Math.sin(t1) };
      llarg += norma(resta(P1, antic)) + arc * r;
      punts.push(P1);
      for (let k = 1; k <= 5; k++) { const a = t1 + (esq ? -1 : 1) * arc * (k / 5); punts[punts.length - 1].arc = true; punts.push({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) }); }
      antic = punts[punts.length - 1];
    });
    llarg += norma(resta(B, antic));
    punts.push(B);
    const dir = (a, b) => { const d = resta(b, a), l = norma(d) || 1e-6; return { x: d.x / l, y: d.y / l }; };
    return { punts, llarg, uA: dir(A, punts[1]), uB: dir(B, punts[punts.length - 2]) };
  };

  PP.crearMon = function (avisos = {}) {
    const R = TK.R;
    const mon = { recs: [], ctx: { mundo: new R.World({ x: 0, y: -TK.GRAVEDAD }), mapa: new Map() }, passos: 0, cadena: [], superat: false };
    const ctx = mon.ctx, cua = new R.EventQueue(true);
    ctx.mundo.timestep = PAS;
    const avisa = (nom, ...a) => avisos[nom] && avisos[nom](...a);

    // Marco del panel
    const murs = ctx.mundo.createRigidBody(R.RigidBodyDesc.fixed());
    { const w = (TK.W * S) / 2, h = (TK.H * S) / 2, g = 0.5;
      mon.murs = [[0, -h - g, w + 2, g], [0, h + g, w + 2, g], [-w - g, 0, g, h + 2], [w + g, 0, g, h + 2]].map(([x, y, hw, hh]) =>
        ctx.mundo.createCollider(R.ColliderDesc.cuboid(hw, hh).setTranslation(x, y).setFriction(0.5).setRestitution(0.2), murs)); }

    mon.afegir = (rec) => {
      // Las piezas de madera van atornilladas: para js/piezas.js son «fijas»
      rec.fija = true;
      if (rec.tipo === "corda") actualitzaCorda(rec);
      rec.inst = PP.PECES[rec.tipo].crear(rec, ctx);
      if (rec.tipo === "corda") { rec.inst.dibuixa = () => dibuixaCorda(rec); rec.inst.dibuixa(); }
      if (!mon.recs.includes(rec)) mon.recs.push(rec);
      if (rec.inst.gel) {
        // El agua es otro eslabón de la cadena: sus cuerpos son las gotas
        if (!rec.aigua) rec.aigua = { tipo: "aigua", x: rec.x, y: rec.y };
        rec.aigua.inst = rec.inst.instAigua = { p: rec.aigua, cuerpos: rec.inst.cosAigua, quitar() {}, sync() {} };
        if (!mon.recs.includes(rec.aigua)) mon.recs.push(rec.aigua);
      }
      return rec;
    };
    mon.treure = (rec) => { if (rec.aigua) { mon.recs.splice(mon.recs.indexOf(rec.aigua), 1); rec.aigua = null; } if (rec.inst) rec.inst.quitar(); rec.inst = null; const k = mon.recs.indexOf(rec); if (k >= 0) mon.recs.splice(k, 1); };
    mon.alliberar = () => { cua.free(); ctx.mundo.free(); };

    /* ---------- Cuerdas ---------- */
    const cami = (c) => PP.camiCorda(PP.puntAncora(c.a.rec, c.a.k), PP.puntAncora(c.b.rec, c.b.k), c.vies);
    /** Puntos de la cuerda en px (para poder tocarla) y largo: el que hace falta para que quede tensa. */
    function actualitzaCorda(c) {
      const q = cami(c);
      c.llarg = q.llarg;
      c.punts = q.punts.map((p) => ({ x: p.x / S + TK.W / 2, y: -p.y / S + TK.H / 2 }));
    }
    mon.actualitzaCorda = actualitzaCorda;
    function dibuixaCorda(c) {
      c.inst.raiz.visible = !c.trencada || !!c.cues;
      if (c.cues && c.a.rec.inst && c.b.rec.inst) { c.inst.cues([[PP.puntAncora(c.a.rec, c.a.k), c.cues[0]], [PP.puntAncora(c.b.rec, c.b.k), c.cues[1]]]); return; }
      if (c.trencada || !c.a.rec.inst || !c.b.rec.inst) return;
      const q = cami(c);
      c.inst.traca(q.punts, c.llarg - q.llarg);
    }
    function massaInversa(rb, P, u, senseGir) {
      if (!rb.isDynamic()) return 0;
      const com = rb.worldCom(), rx = P.x - com.x, ry = P.y - com.y, cr = rx * u.y - ry * u.x, I = rb.principalInertia();
      return 1 / rb.mass() + (senseGir || !I ? 0 : (cr * cr) / I);
    }
    function velocitat(rb, P) {
      if (!rb.isDynamic()) return { x: 0, y: 0 };
      const v = rb.linvel(), w = rb.angvel(), c = rb.worldCom();
      return { x: v.x - w * (P.y - c.y), y: v.y + w * (P.x - c.x) };
    }
    function cordes() {
      const llista = mon.recs.filter((c) => c.tipo === "corda" && !c.trencada);
      llista.forEach((c) => (c.tensio = 0));
      for (let it = 0; it < 6; it++) for (const c of llista) {
        const A = PP.ancora(c.a.rec, c.a.k), B = PP.ancora(c.b.rec, c.b.k), PA = PP.mon(A.rb, A.x, A.y), PB = PP.mon(B.rb, B.x, B.y);
        const q = it === 0 ? (c.q = PP.camiCorda(PA, PB, c.vies)) : c.q, exces = q.llarg - c.llarg;
        if (exces < -0.004) continue;
        const k = massaInversa(A.rb, PA, q.uA, c.a.rec.inst.senseGir) + massaInversa(B.rb, PB, q.uB, c.b.rec.inst.senseGir);
        if (!k) continue;
        const sep = -punt(velocitat(A.rb, PA), q.uA) - punt(velocitat(B.rb, PB), q.uB);
        // Solo tira: el impulso acumulado nunca es negativo
        let J = (sep + (0.12 * Math.max(0, exces - 0.004)) / PAS) / k;
        const nou = Math.max(0, c.tensio + J); J = nou - c.tensio; c.tensio = nou;
        if (A.rb.isDynamic()) A.rb.applyImpulseAtPoint({ x: q.uA.x * J, y: q.uA.y * J }, PA, true);
        if (B.rb.isDynamic()) B.rb.applyImpulseAtPoint({ x: q.uB.x * J, y: q.uB.y * J }, PB, true);
      }
      for (const c of llista) {
        c.tensio /= PAS;
        c.vies.forEach((v) => { if (v.inst.roda && c.q) v.inst.roda.rotation.z = -c.q.punts[0].y / (PP.RPOL * S); });
      }
    }

    /* ---------- Imanes ---------- */
    function imants() {
      const ims = mon.recs.filter((r) => r.inst.pols).map((r) => ({ r, pols: r.inst.pols() }));
      if (!ims.length) return;
      const empeny = (rb, f, P) => { if (rb.isDynamic()) rb.applyImpulseAtPoint({ x: f.x * PAS, y: f.y * PAS }, P, true); };
      for (let a = 0; a < ims.length; a++) {
        for (let b = a + 1; b < ims.length; b++) {
          let total = 0;
          for (const p of ims[a].pols) for (const q of ims[b].pols) {
            const d = resta(q, p), D = norma(d);
            if (D > 3.2 || D < 1e-4) continue;
            const F = (IMAN.pol * p.q * q.q) / (D * D + 0.06), f = { x: (d.x / D) * F, y: (d.y / D) * F };
            total += Math.abs(F);
            empeny(q.rb, f, q);
            empeny(p.rb, { x: -f.x, y: -f.y }, p);
          }
          if (total > 0.8) enllaca(ims[a].r, ims[b].r);
        }
        for (const m of mon.recs) {
          if (!m.inst.metall) continue;
          const rb = m.inst.metall[0], c = rb.translation();
          let total = 0;
          for (const p of ims[a].pols) {
            const d = resta(p, c), D = norma(d);
            if (D > 2.6 || D < 1e-4) continue;
            const F = IMAN.acer / (D * D * D + 0.044);
            total += F;
            empeny(rb, { x: (d.x / D) * F, y: (d.y / D) * F }, c);
            empeny(p.rb, { x: (-d.x / D) * F, y: (-d.y / D) * F }, p);
          }
          if (total > 1.2) enllaca(ims[a].r, m);
        }
      }
    }
    /** Dos piezas que se atraen o repelen: la activa arrastra a la otra en la cadena. */
    function enllaca(x, y) { if (!x.actiu) [x, y] = [y, x]; if (x.actiu && !y.actiu && mou(x)) { y.perIman = true; activa(y, x); } }

    /* ---------- Engranajes y viento ---------- */
    let grups = null;
    function engranatges() {
      const rodes = mon.recs.filter((r) => r.inst.engranaje);
      if (!rodes.length) return;
      if (!grups) {
        grups = [];
        for (const m of rodes) {
          if (!m.inst.motor) continue;
          const g = { motor: m, w: new Map([[m, -PP.MOTOR]]), encallat: false }, cua2 = [m];
          while (cua2.length) {
            const a = cua2.shift(), ea = a.inst.engranaje;
            for (const b of rodes) {
              const eb = b.inst.engranaje;
              if (b === a || Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - ea.r - eb.r) > 4) continue;
              const w = (-g.w.get(a) * ea.r) / eb.r;
              if (!g.w.has(b)) { g.w.set(b, w); cua2.push(b); } else if (Math.abs(g.w.get(b) - w) > 0.01) g.encallat = true; // tres ruedas en corro no pueden girar
            }
          }
          grups.push(g);
        }
      }
      for (const g of grups) {
        if (!g.motor.inst.engegat) continue;
        for (const [r, w] of g.w) {
          const rb = r.inst.engranaje.rb, v = rb.angvel(), obj = g.encallat ? 0 : w;
          rb.setAngvel(v + (obj - v) * 0.04, true);
          if (g.motor.actiu && !r.actiu && Math.abs(v) > 1) activa(r, g.motor);
        }
      }
      for (const r of rodes) if (r.inst.ventilador) { const w = r.inst.engranaje.rb.angvel(); r.inst.bufa = Math.abs(w) < 0.3 ? 0 : w; }
    }
    function vent() {
      for (const f of mon.recs) {
        if (!f.inst.ventilador || Math.abs(f.inst.bufa) < 0.8) continue;
        const s = Math.sign(f.inst.bufa), d = { x: f.inst.dir.x * s, y: f.inst.dir.y * s }, v0 = (PP.VENT.v * Math.abs(f.inst.bufa)) / PP.MOTOR;
        const o = s > 0 ? f.inst.boca : { x: TK.X(f.x) + d.x * 0.48, y: TK.Y(f.y) + d.y * 0.48 }, abast = PP.VENT.abast * S;
        // Las llamas que están en el chorro se apagan
        for (const m of mon.recs) if (m.inst.encesa) {
          const t = m.inst.flama(), e = resta(t, o), al = punt(e, d), D = norma(e);
          if (al < 0 || al > abast * 0.85 || Math.abs(e.x * d.y - e.y * d.x) > 0.42 + 0.16 * al) continue;
          const tapa = ctx.mundo.castRay(new R.Ray(o, { x: e.x / D, y: e.y / D }), D, true, R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, f.inst.cuerpos[0]);
          if (tapa && (tapa.timeOfImpact ?? tapa.toi) < D - 0.36) continue;
          m.inst.encesa = false; avisa("apaga", m);
        }
        for (const m of mon.recs) {
          const vela = m.inst.vela;
          if (!vela || m.inst.rebentat) continue;
          const t = vela.rb.translation(), e = resta(t, o), al = punt(e, d), lat = Math.abs(e.x * d.y - e.y * d.x), ample = 0.42 + 0.16 * al;
          if (al < 0 || al > abast || lat > ample + 0.2) continue;
          // Las piezas fijas hacen de pantalla
          const D = norma(e), raig = new R.Ray(o, { x: e.x / D, y: e.y / D });
          const tapa = ctx.mundo.castRay(raig, D, true, R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, f.inst.cuerpos[0]);
          if (tapa && (tapa.timeOfImpact ?? tapa.toi) < D - 0.36) continue;
          const va = v0 * (1 - (0.8 * al) / abast) * (1 - 0.5 * Math.min(1, (lat / ample) ** 2)), v = vela.rb.linvel();
          const rel = { x: d.x * va - v.x, y: d.y * va - v.y }, n = norma(rel);
          if (va - punt(v, d) <= 0) continue;
          const F = Math.min(vela.k * n, (0.3 * vela.rb.mass()) / PAS);
          vela.rb.applyImpulse({ x: rel.x * F * PAS, y: rel.y * F * PAS }, true);
          if (f.actiu && !m.actiu && F * n > 0.15) activa(m, f);
        }
      }
    }

    /* ---------- Fuego, hielo, agua y tijeras ---------- */
    const aProp = (p, a, b) => { const d = resta(b, a), k = Math.max(0, Math.min(1, punt(resta(p, a), d) / (punt(d, d) || 1))); return norma(resta(p, { x: a.x + d.x * k, y: a.y + d.y * k })); };
    const creua = (a, b, c, d) => { const g = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); return g(a, b, c) * g(a, b, d) <= 0 && g(c, d, a) * g(c, d, b) <= 0; };
    /** Corta una cuerda: lo que sostenía queda suelto. */
    function talla(c, eina, P) {
      if (c.trencada) return;
      const PA = PP.puntAncora(c.a.rec, c.a.k), PB = PP.puntAncora(c.b.rec, c.b.k);
      c.trencada = true;
      c.cues = [Math.min(0.5, norma(resta(P, PA))), Math.min(0.5, norma(resta(P, PB)))];
      if (eina.actiu || c.actiu) {
        activa(eina, c); activa(c, eina);
        for (const r of [c.a.rec, c.b.rec]) if (r.inst.cuerpos.some((x) => x.isDynamic())) activa(r, c);
      }
      avisa("talla", c, eina);
    }
    function foc() {
      const cordes = mon.recs.filter((c) => c.tipo === "corda" && !c.trencada), gels = mon.recs.filter((r) => r.inst.gel), galledes = mon.recs.filter((r) => r.inst.aigua);
      for (const f of mon.recs) {
        if (!f.inst.encesa) continue;
        const P = f.inst.flama();
        for (const g of gels) if (g.inst.gotes.some((q) => norma(resta(q.rb.translation(), P)) < 0.13)) f.inst.encesa = false;
        if (!f.inst.encesa) { avisa("apaga", f); continue; }
        for (const c of cordes) {
          if (c.trencada || !c.q) continue;
          const q = c.q.punts; let d = 9;
          for (let k = 1; k < q.length; k++) d = Math.min(d, aProp(P, q[k - 1], q[k]));
          if (d < 0.17 && (c.calor = (c.calor || 0) + PAS) > 0.5) talla(c, f, P);
        }
        for (const m of mon.recs) {
          if (m === f || !m.inst) continue;
          if (m.inst.globus && !m.inst.rebentat) { const q = m.inst.cuerpos[0].collider(0).projectPoint(P, true); if (q && (q.isInside || norma(resta(q.point, P)) < 0.1)) rebenta(m, f); }
          if (m.inst.encesa === false && m.inst.flama && !m.inst.mullada && norma(resta(m.inst.flama(), P)) < 0.3) { m.inst.encesa = true; if (f.actiu) activa(m, f); else if (m.actiu) activa(f, m); avisa("encen", m); }
          if (m.inst.gel && !m.inst.fos) {
            const q = m.inst.cuerpos[0].collider(0).projectPoint(P, true);
            if (!q || (!q.isInside && norma(resta(q.point, P)) > 0.38)) continue;
            if (f.actiu) activa(m, f); else if (m.actiu) activa(f, m);
            m.inst.escalfa(PAS, P);
          }
        }
      }
      for (const g of gels) {
        if (g.actiu && g.inst.gotes.length) activa(g.aigua, g);
        for (const q of [...g.inst.gotes]) {
          const t = q.rb.translation(); q.t += PAS;
          const b = galledes.find((r) => { const c = r.inst.cuerpos[0], o = c.translation(), w = -c.rotation(), dx = t.x - o.x, dy = t.y - o.y, x = dx * Math.cos(w) - dy * Math.sin(w), y = dx * Math.sin(w) + dy * Math.cos(w); return Math.abs(x) < 0.32 && y > -0.24 && y < 0.16; });
          if (b) { b.inst.aigua(g.inst.massaGota); if (g.aigua.actiu) activa(b, g.aigua); avisa("gota"); }
          if (b || q.t > 12) g.inst.treuGota(q);
        }
      }
      for (const s of mon.recs) {
        if (!s.inst.tisores) continue;
        const o = s.inst.obertura();
        if (o > 0.6) s.inst.armada = true;
        else if (o < 0.15 && s.inst.armada) {
          s.inst.armada = false;
          const [a, b] = s.inst.tall(); let n = 0;
          for (const c of cordes) if (!c.trencada && c.q) for (let k = 1; k < c.q.punts.length; k++) if (creua(a, b, c.q.punts[k - 1], c.q.punts[k])) { talla(c, s, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); n++; break; }
          if (!n) avisa("tancades", s);
        }
      }
    }

    /* ---------- Cadena causal ---------- */
    function mou(rec) {
      return rec.inst.cuerpos.some((rb) => { if (!rb.isDynamic()) return false; const v = rb.linvel(); return Math.hypot(v.x, v.y) > 0.2 || Math.abs(rb.angvel()) > 0.3; });
    }
    function activa(rec, de) {
      if (rec.actiu) return;
      rec.actiu = true;
      rec.de = de || null;
      mon.cadena.push(rec);
      avisa("activat", rec, de);
    }
    function propaga() {
      // El agua solo cuenta cuando llena un cubo (foc): que una gota salpique algo no lo mueve
      for (const r of mon.recs) {
        if (r.actiu || r.tipo === "corda" || r.tipo === "aigua" || !r.inst.cuerpos.some((rb) => rb.isDynamic())) continue;
        for (const rb of r.inst.cuerpos) {
          if (!rb.isDynamic() || r.actiu) continue;
          for (let k = 0; k < rb.numColliders() && !r.actiu; k++) {
            const col = rb.collider(k);
            ctx.mundo.contactPairsWith(col, (altre) => {
              if (r.actiu) return;
              const info = ctx.mapa.get(altre.handle), q = info && info.pieza && info.pieza.p;
              if (!q || q === r || !q.actiu || q.tipo === "aigua" || !altre.parent().isDynamic() || !mou(q)) return;
              let toca = false;
              ctx.mundo.contactPair(col, altre, (m) => { if (m.numContacts() > 0) toca = true; });
              if (toca) activa(r, q);
            });
          }
        }
      }
      // Una cuerda tensa pasa el movimiento de una punta a la otra
      for (const c of mon.recs) {
        if (c.tipo !== "corda" || c.trencada || !(c.tensio > 0.3)) continue;
        const a = c.a.rec, b = c.b.rec;
        for (const [p, q] of [[a, b], [b, a]]) if (p.actiu && mou(p) && mou(q) && !q.actiu) { if (!c.actiu) activa(c, p); c.vies.forEach((v) => activa(v, c)); activa(q, c); }
      }
    }

    /* ---------- Contactos, pulsadores y objetivos ---------- */
    function rebenta(globus, punxa) {
      if (globus.inst.rebentat) return;
      globus.inst.rebentat = true;
      const rb = globus.inst.cuerpos[0];
      rb.collider(0).setSensor(true);
      rb.setBodyType(R.RigidBodyType.Fixed, true);
      globus.inst.raiz.visible = false;
      const causal = punxa.actiu || globus.actiu;
      if (causal) { activa(punxa, globus); activa(globus, punxa); globus.petat = true; }
      for (const c of mon.recs) {
        if (c.tipo !== "corda" || (c.a.rec !== globus && c.b.rec !== globus)) continue;
        c.trencada = true;
        if (causal) { const altre = c.a.rec === globus ? c.b.rec : c.a.rec; activa(c, globus); if (altre.inst.cuerpos.some((x) => x.isDynamic())) activa(altre, c); }
      }
      avisa("rebenta", globus);
      if (causal && globus.fi) assoleix(globus);
    }
    function assoleix(rec) { if (!rec.assolit) { rec.assolit = true; avisa("assolit", rec); } }
    /** Algo llega a un objetivo: solo vale si forma parte de la cadena (y es el objeto que pide el reto). */
    function arriba(fi, qui) {
      if (fi.assolit) return;
      if (qui.actiu && (!fi.amb || fi.amb === qui.tipo || fi.amb === qui.id)) { activa(fi, qui); assoleix(fi); return; }
      avisa("noCompta", fi, qui);
    }
    function contactes() {
      cua.drainCollisionEvents((h1, h2, comenca) => {
        if (!comenca) return;
        const i1 = ctx.mapa.get(h1) || {}, i2 = ctx.mapa.get(h2) || {}, c1 = ctx.mundo.getCollider(h1), c2 = ctx.mundo.getCollider(h2);
        if (!c1 || !c2) return;
        for (const [a, b] of [[i1, i2], [i2, i1]]) {
          const ra = a.pieza && a.pieza.p, rb = b.pieza && b.pieza.p;
          if (!ra || !rb || ra === rb) continue;
          if (a.etiqueta === "globus" && b.etiqueta === "punxa") rebenta(ra, rb);
          if (a.etiqueta === "campana" || a.etiqueta === "meta") {
            const cos = (a === i1 ? c2 : c1).parent();
            // La caja de llegada tiene el fondo acolchado: lo que entra se queda dentro
            if (cos && cos.isDynamic() && a.etiqueta === "meta") { const v = cos.linvel(); cos.setLinvel({ x: v.x * 0.3, y: v.y * 0.3 }, true); cos.setLinearDamping(3); cos.setAngularDamping(3); }
            if (cos && cos.isDynamic()) { if (a.etiqueta === "campana") { if (ra.inst.sonar) ra.inst.sonar(); avisa("campana"); } arriba(ra, rb); }
          }
        }
        if (!c1.isSensor() && !c2.isSensor()) {
          const v1 = c1.parent() ? c1.parent().linvel() : { x: 0, y: 0 }, v2 = c2.parent() ? c2.parent().linvel() : { x: 0, y: 0 }, v = Math.hypot(v1.x - v2.x, v1.y - v2.y);
          if (v > 2) avisa("cop", v);
        }
      });
      for (const r of mon.recs) {
        const i = r.inst;
        if (i.boto && !r.premut) {
          ctx.mundo.intersectionPairsWith(i.boto, (altre) => {
            const info = ctx.mapa.get(altre.handle), q = info && info.pieza && info.pieza.p, rb = altre.parent();
            if (r.premut || !q || q === r || q.inst.globus || !rb || !rb.isDynamic() || rb.mass() < 0.03) return;
            if (i.motor) { r.premut = true; i.premer(); if (q.actiu) activa(r, q); avisa("boto", r); return; }
            if (!q.actiu) { avisa("noCompta", r, q); return; }
            r.premut = true;
            arriba(r, q);
            avisa("boto", r);
          });
        }
        // Un motor que arrancó solo entra en la cadena si después lo toca algo activo
        if (i.bandera && !r.assolit && r.actiu && i.bandera() > 0.96) assoleix(r);
      }
    }
    /** Piezas obligatorias que aún no han hecho su papel (un globo, hasta que se pincha). */
    mon.pendents = () => [...mon.recs.filter((r) => r.cal && !(r.tipo === "globus" ? r.petat : r.actiu)), ...sensePaper()];
    /**
     * Lo que pide el enunciado (mon.regles.exigeix): tipos de pieza por los que tiene
     * que pasar la cadena hasta un objetivo. "iman" = un empujón magnético, sin contacto.
     */
    function sensePaper() {
      const falten = [...((mon.regles && mon.regles.exigeix) || [])];
      for (const fi of mon.recs) if (fi.fi && fi.assolit) {
        const vistos = new Set();
        for (let r = fi; r && !vistos.has(r); r = r.de) {
          vistos.add(r);
          for (const x of [r.tipo, r.perIman && "iman"]) { const k = falten.indexOf(x); if (x && k >= 0) falten.splice(k, 1); }
        }
      }
      for (const x of (mon.regles && mon.regles.participa) || []) if (!mon.recs.some((r) => r.tipo === x && r.actiu)) falten.push(x);
      return falten.map((tipo) => ({ tipo }));
    }
    /** Retos en que los coches se empujan sin contacto (mon.regles.senseTocar): si se tocan, ya no vale. */
    function vigilaCotxes() {
      if (!mon.regles || !mon.regles.senseTocar || mon.tocats || mon.superat) return;
      const c = mon.recs.filter((r) => r.tipo === "cotxeIman");
      for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) for (const x of solids(c[a])) for (const y of solids(c[b])) {
        const k = x.contactCollider(y, 0);
        if (k && k.distance <= 0.002) { mon.tocats = true; avisa("tocats"); return; }
      }
    }
    function comprova() {
      if (mon.superat) return;
      const fis = mon.recs.filter((r) => r.fi);
      if (!fis.length || !fis.every((r) => r.assolit)) return;
      if (mon.tocats) { if (!mon.avisatCal) { mon.avisatCal = true; avisa("tocats"); } return; }
      const falten = mon.pendents();
      if (falten.length) { if (!mon.avisatCal) { mon.avisatCal = true; avisa("falta", falten); } return; }
      mon.superat = true;
      fis.forEach((r) => r.tipo === "llum" && r.inst.premer());
      avisa("superat");
    }

    /** Un paso de simulación (1/120 s). */
    mon.pas = () => {
      if (mon.passos === 0) for (const r of mon.recs) if (r.tipo === "salida") activa(r, null);
      mon.passos++;
      ctx.mundo.step(cua);
      contactes();
      for (const r of mon.recs) if (r.inst.paso) r.inst.paso();
      engranatges();
      vent();
      imants();
      cordes();
      foc();
      propaga();
      vigilaCotxes();
      comprova();
      ctx.mundo.forEachRigidBody((rb) => {
        if (!rb.isDynamic()) return;
        const v = rb.linvel(), m = norma(v);
        if (m > VMAX) rb.setLinvel({ x: (v.x * VMAX) / m, y: (v.y * VMAX) / m }, true);
      });
    };

    /* ---------- Consultas para el montaje ---------- */
    const solids = (rec) => { const out = []; for (const rb of rec.inst.cuerpos) for (let k = 0; k < rb.numColliders(); k++) { const c = rb.collider(k); if (!c.isSensor()) out.push(c); } return out; };
    mon.solids = solids;
    /** ¿La pieza se mete dentro de otra (o del marco)? Tocarse sí se puede. */
    mon.solapa = (rec) => {
      if (rec.tipo === "corda") return false;
      const meus = solids(rec);
      for (const m of mon.murs) for (const c of meus) { const k = c.contactCollider(m, 0); if (k && k.distance < -0.03) return true; }
      for (const o of mon.recs) {
        if (o === rec || o.tipo === "corda" || !o.inst) continue;
        const ea = rec.inst.engranaje, eb = o.inst.engranaje;
        for (const c1 of meus) for (const c2 of solids(o)) {
          // Dos ruedas dentadas pueden engranar (ejes a r1 + r2), pero no montarse
          if (ea && eb && c1.parent().isDynamic() && c2.parent().isDynamic()) { if (Math.hypot(rec.x - o.x, rec.y - o.y) < ea.r + eb.r - 5) return o; continue; }
          const k = c1.contactCollider(c2, 0);
          if (k && k.distance < -0.03) return o;
        }
      }
      return false;
    };
    /** Baja un objeto suelto hasta posarlo en lo que tenga debajo (como mucho `max` px). */
    mon.posa = (rec, max = 60) => {
      if (!PP.PECES[rec.tipo].cau || mon.recs.some((c) => c.tipo === "corda" && (c.a.rec === rec || c.b.rec === rec))) return;
      const cossos = rec.inst.cuerpos, ori = cossos.map((rb) => ({ ...rb.translation() }));
      const va = (d) => { cossos.forEach((rb, k) => rb.setTranslation({ x: ori[k].x, y: ori[k].y - d * S }, false)); ctx.mundo.propagateModifiedBodyPositionsToColliders(); };
      const toca = () => { const meus = solids(rec); for (const c of meus) { for (const m of mon.murs) { const k = c.contactCollider(m, 0); if (k && k.distance < -0.002) return true; } for (const o of mon.recs) if (o !== rec && o.tipo !== "corda") for (const c2 of solids(o)) { const k = c.contactCollider(c2, 0); if (k && k.distance < -0.002) return true; } } return false; };
      if (toca()) { va(0); return; }
      let d = 0;
      while (d <= max && !toca()) va((d += 2));
      if (d > max) { va(0); return; }
      while (d > 0 && toca()) va((d -= 0.25));
      va(0);
      rec.y += d;
    };
    return mon;
  };
})();
