/* =====================================================================
   papallona/peces.js — Piezas nuevas de la sección «Efecto Mariposa».

   Esta sección es independiente del resto de Tinker Pad: usa las piezas de
   siempre (js/piezas.js, sin tocarlas) y añade las de aquí. PP.PECES es el
   catálogo completo: cada entrada dice cómo se crea la pieza y cómo se usa.

     crear(p, ctx)  devuelve la instancia {cuerpos, raiz, sync, paso?, ...}
     gira           "pas" (de 15° en 15°), "mirall" (se da la vuelta) o nada
     graella        paso de la rejilla al colocarla (px)
     cau            true = es un objeto suelto: al soltarlo se posa en lo que tenga debajo
     ganxos         puntos (px locales) donde se puede atar una cuerda
     alterna        true = al tocarla cambia de estado (p.alt): tijeras cerradas, vela apagada

   Además de cuerpos y malla, una instancia puede llevar:
     pols()         polos magnéticos {x, y, q, rb} (q = +1 norte, −1 sur)
     metall         cuerpos de acero: los atraen los imanes
     vela           superficie frente al viento {rb, k}
     engranaje      {rb, r, x, y}: rueda dentada que engrana
     boto           sensor de un pulsador; premer() lo activa
     flama()        punta de la llama (si i.encesa): quema cuerdas, derrite hielo y revienta globos
     gel            bloque de hielo: escalfa(dt, llama) lo derrite y suelta gotas (i.gotes)
     aigua(massa)   recipiente que guarda el agua y pesa cada vez más
     obertura()     tijeras: 0 cerradas, 1 abiertas

   Unidades: 1 unidad = 100 px = 12,5 cm. Masas de referencia: canica 0,10;
   pelota 0,07; corcho 0,035; bola de acero 0,25.
   ===================================================================== */
(function () {
  const T = THREE, S = TK.S, Z = TK.Z, M = TK.MAT, G = Math.PI / 180;
  const R = () => TK.R;
  const PP = (window.PP = { PECES: {}, RADI: { canica: 11, pelota: 22, corcho: 20, bolaAcer: 14 } });

  /* ---------- Ayudantes (px locales, Y hacia abajo) ---------- */
  function cos(ctx, tipus, x, y, ang, o = {}) {
    const d = tipus === "fix" ? R().RigidBodyDesc.fixed() : R().RigidBodyDesc.dynamic();
    d.setTranslation(TK.X(x), TK.Y(y)).setRotation(-(ang || 0)).setLinearDamping(o.fre ?? 0.05).setAngularDamping(o.freGir ?? 0.1);
    if (o.ccd) d.setCcdEnabled(true);
    if (o.senseGir) d.lockRotations();
    return ctx.mundo.createRigidBody(d);
  }
  function acaba(ctx, rb, cd, mat, o) {
    const m = { ...TK.FIS[mat], ...(o.aj || {}) };
    cd.setFriction(m.f).setRestitution(m.r).setDensity(m.d);
    if (o.grups) cd.setCollisionGroups(o.grups);
    else if (rb.isFixed()) cd.setCollisionGroups(TK.GRUPO_FIJO);
    if (o.sensor) cd.setSensor(true);
    const col = ctx.mundo.createCollider(cd, rb);
    if (o.etiqueta) ctx.mapa.set(col.handle, { etiqueta: o.etiqueta });
    return col;
  }
  const caixa = (ctx, rb, w, h, mat, o = {}) => acaba(ctx, rb, R().ColliderDesc.cuboid((w / 2) * S, (h / 2) * S)
    .setTranslation((o.x || 0) * S, -(o.y || 0) * S).setRotation(-(o.ang || 0)), mat, o);
  const bola = (ctx, rb, r, mat, o = {}) => acaba(ctx, rb, R().ColliderDesc.ball(r * S).setTranslation((o.x || 0) * S, -(o.y || 0) * S), mat, o);
  const grup = (fills) => { const g = new T.Group(); fills.forEach((f) => f && g.add(f)); return g; };
  const fixat = (g, x, y, a) => { TK.pose(g, x, y, a || 0); return g; };
  function posa(g, rb) { const t = rb.translation(); g.position.x = t.x; g.position.y = t.y; g.rotation.z = rb.rotation(); }
  function instancia(p, ctx, cuerpos, raiz, sync, extra) {
    const i = Object.assign({ p, cuerpos, raiz, sync }, extra || {}), handles = [];
    for (const rb of cuerpos) for (let k = 0; k < rb.numColliders(); k++) {
      const col = rb.collider(k), info = ctx.mapa.get(col.handle) || {};
      info.pieza = i;
      ctx.mapa.set(col.handle, info);
      handles.push(col.handle);
      col.setActiveEvents(R().ActiveEvents.COLLISION_EVENTS);
    }
    i.quitar = () => { handles.forEach((h) => ctx.mapa.delete(h)); cuerpos.forEach((rb) => ctx.mundo.removeRigidBody(rb)); };
    i.sync();
    return i;
  }
  /** Pieza de un solo cuerpo. */
  function simple(p, ctx, tipus, fisica, malla, o, extra) {
    const rb = cos(ctx, tipus, p.x, p.y, p.angulo, o), g = grup(malla);
    fisica(rb);
    return instancia(p, ctx, [rb], g, () => posa(g, rb), typeof extra === "function" ? extra(rb) : extra);
  }
  /** Punto local (px) de un cuerpo en coordenadas del mundo. */
  const mon = (rb, x, y) => { const t = rb.translation(), a = rb.rotation(), c = Math.cos(a), s = Math.sin(a), lx = x * S, ly = -y * S; return { x: t.x + c * lx - s * ly, y: t.y + s * lx + c * ly }; };
  PP.mon = mon;

  /* ---------- Materiales nuevos ---------- */
  const std = (o) => new T.MeshStandardMaterial(o);
  /** Color intenso: el render espera colores lineales y sin esto salen pálidos. */
  const viu = (hex) => new T.Color(hex).convertSRGBToLinear();
  const MAT = {
    acer: std({ color: "#dfe5ea", metalness: 0.35, roughness: 0.22 }),
    acerFosc: std({ color: "#8d97a1", metalness: 0.35, roughness: 0.35 }),
    nord: std({ color: "#d8352a", roughness: 0.4 }),
    sud: std({ color: "#2f6fc4", roughness: 0.4 }),
    blanc: std({ color: "#f7f3ea", roughness: 0.5 }),
    plastic: std({ color: "#f2b632", roughness: 0.45 }),
    negre: std({ color: "#34302c", roughness: 0.6 }),
    vimet: std({ color: "#b9803f", roughness: 0.85 }),
    vent: new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.75, depthWrite: false }),
    globus: ["#e2483d", "#2f7fd8", "#f5a524", "#3aa55b", "#b04fc4"].map((c) => new T.MeshPhysicalMaterial({ color: c, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.15, transparent: true, opacity: 0.92 })),
  };
  /** Bombilla: material propio, porque cada una se enciende por su cuenta. */
  const matLlum = () => std({ color: "#fff7dc", emissive: "#ffd34d", emissiveIntensity: 0, roughness: 0.25 });

  const P = PP.PECES;
  const anella = (x, y, r = 7) => { const m = TK.sombra(new T.Mesh(new T.TorusGeometry(r * S, 0.018, 8, 20), MAT.acerFosc)); m.position.set(x * S, -y * S, Z); return m; };

  /* ---------- Las piezas de siempre ----------
     Se crean con js/piezas.js tal cual. Aquí las piezas de madera van
     atornilladas al panel (en los retos normales se montan con espigas). */
  const antiga = (tipus, o) => { P[tipus] = { ...o, crear: (p, ctx) => TK.PIEZAS[tipus].crear(p, ctx) }; };
  for (const t of ["liston", "canal", "bloque", "tubo", "codo", "corrugado", "cono", "caja"]) antiga(t, { gira: "pas", graella: 10, fixa: true });
  antiga("cuna", { gira: "pas", graella: 10, fixa: true });
  for (const t of ["canica", "pelota", "corcho"]) antiga(t, { graella: 5, cau: true });
  antiga("domino", { gira: "pas", graella: 2, cau: true });
  antiga("pendulo", { gira: "pas", graella: 10, fixa: true });
  antiga("engranaje100", { graella: 20, fixa: true });
  antiga("engranaje200", { graella: 20, fixa: true });
  antiga("salida", { graella: 10, fixa: true });
  antiga("meta", { graella: 10, fixa: true });
  antiga("campana", { graella: 10, fixa: true });

  // El viento también empuja a las bolas, cada una según su tamaño
  const VELES = { canica: 11, pelota: 22, corcho: 20 };
  for (const [t, r] of Object.entries(VELES)) {
    const crea = P[t].crear;
    P[t].crear = (p, ctx) => { const i = crea(p, ctx); i.vela = { rb: i.cuerpos[0], k: 0.06 * (r / 30) }; return i; };
  }
  // Salida: una rampa con una bola lista para rodar (p.bola: cualquier bola del catálogo)
  P.salida.crear = (p, ctx) => {
    const INC = 0.16, tipus = P[p.bola] ? p.bola : "canica", r = PP.RADI[tipus];
    const base = cos(ctx, "fix", p.x, p.y, 0);
    caixa(ctx, base, 170, 14, "madera", { ang: INC });
    bola(ctx, base, 5, "madera", { x: -80, y: -22 });
    const f = new T.Shape(); f.moveTo(0, 0); f.lineTo(0.3, -0.08); f.lineTo(0, -0.17); f.closePath();
    const gB = fixat(grup([TK.caja(170, 14, M.madera, { ang: INC, r: 4 }), TK.espiga(0.45, { x: -80, y: -22 }), TK.caja(3, 50, M.maderaOscura, { x: -80, y: -47, prof: 0.07, r: 1, z: 0.42 }),
      TK.extruir(f, M.gomaVerde, { x: -80, y: -72, prof: 0.05, z: 0.42 }), TK.cilindro(5.5, 0.05, M.laton, { x: -40, y: -6, z: Z + 0.22 }), TK.cilindro(5.5, 0.05, M.laton, { x: 50, y: 8, z: Z + 0.22 })]), p.x, p.y);
    const b = P[tipus].crear({ tipo: tipus, x: p.x - 50, y: p.y - 50 * Math.tan(INC) - 7 / Math.cos(INC) - r - 1 }, ctx);
    return instancia(p, ctx, [base, b.cuerpos[0]], grup([gB, b.raiz]), () => b.sync(), { vela: b.vela, metall: b.metall });
  };

  /* ---------- Acero ---------- */
  P.bolaAcer = {
    graella: 5, cau: true,
    crear: (p, ctx) => simple(p, ctx, "din", (rb) => bola(ctx, rb, 14, "metal", { aj: { d: 4, f: 0.25, r: 0.25 } }), [TK.esfera(14, MAT.acer)],
      { ccd: true, fre: 0.01, freGir: 0.08 }, (rb) => ({ metall: [rb] })),
  };
  P.pesa = {
    graella: 5, cau: true, ganxos: [[0, -29]],
    crear: (p, ctx) => simple(p, ctx, "din", (rb) => { caixa(ctx, rb, 38, 36, "metal", { aj: { d: 2.1, f: 0.5, r: 0.05 } }); },
      [TK.caja(38, 36, MAT.acerFosc, { r: 5 }), TK.caja(30, 8, MAT.acer, { r: 2, prof: 0.44, y: 2 }), anella(0, -24)],
      { ccd: true, freGir: 0.6 }, (rb) => ({ metall: [rb] })),
  };

  /* ---------- Imanes ----------
     Barra con polo norte (rojo) y polo sur (azul). Polos iguales se repelen,
     polos distintos se atraen y el acero siempre se acerca (motor.js). */
  const lletra = (txt) => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.font = "700 56px 'Trebuchet MS', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 32, 35);
    return new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false });
  };
  const MAT_N = lletra("N"), MAT_S = lletra("S");
  function barraIman(x, y) {
    const retol = (m, dx) => { const q = new T.Mesh(new T.PlaneGeometry(0.21, 0.21), m); q.position.set((x + dx) * S, -y * S, Z + 0.215); return q; };
    return [TK.caja(44, 24, MAT.nord, { x: x + 22, y, r: 3 }), TK.caja(44, 24, MAT.sud, { x: x - 22, y, r: 3 }), retol(MAT_N, 24), retol(MAT_S, -24)];
  }
  const POL = 34; // px del centro de la barra a cada polo
  P.iman = {
    gira: "pas", graella: 10, fixa: true,
    crear: (p, ctx) => simple(p, ctx, "fix", (rb) => caixa(ctx, rb, 88, 24, "metal", { aj: { f: 0.6, r: 0.05 } }), barraIman(0, 0), {},
      (rb) => ({ pols: () => [{ ...mon(rb, POL, 0), q: 1, rb }, { ...mon(rb, -POL, 0), q: -1, rb }] })),
  };

  /* ---------- Coches: con imán y con aguja ---------- */
  function cotxe(p, ctx, afegit, extra) {
    const grups = undefined, m = p.mirall ? -1 : 1; // los coches chocan entre sí
    const ch = cos(ctx, "din", p.x, p.y, 0, { fre: 0.02 });
    caixa(ctx, ch, 104, 22, "madera", { grups });
    const malla = [TK.caja(104, 22, M.maderaMedia, { r: 8 })];
    malla.push(...afegit(ch, m, grups));
    const rodes = [-34, 34].map((dx) => {
      const r = cos(ctx, "din", p.x + dx, p.y + 16, 0, { fre: 0.02, freGir: 0.05 });
      bola(ctx, r, 15, "goma", { aj: { r: 0.1, d: 1 }, grups });
      ctx.mundo.createImpulseJoint(R().JointData.revolute({ x: dx * S, y: -16 * S }, { x: 0, y: 0 }), ch, r, true).setContactsEnabled(false);
      return r;
    });
    const gC = grup(malla), gR = rodes.map(() => grup([TK.cilindro(15, 0.24, M.neumatico, { z: Z + 0.1 }), TK.cilindro(7, 0.3, M.madera, { z: Z + 0.1 }), TK.caja(14, 3, M.ranura, { prof: 0.32, z: Z + 0.1, r: 1 })]));
    const i = instancia(p, ctx, [ch, ...rodes], grup([gC, ...gR]), () => { posa(gC, ch); rodes.forEach((r, k) => posa(gR[k], r)); }, extra(ch, m));
    // Roce seco de los ejes: un tirón muy flojo no mueve el coche, y al final se para
    i.paso = () => { const v = ch.linvel(); if (Math.abs(v.y) < 0.4 && v.x) ch.setLinvel({ x: Math.sign(v.x) * Math.max(0, Math.abs(v.x) - 1.2 * ctx.mundo.timestep), y: v.y }, true); };
    return i;
  }
  P.coche = {
    graella: 5, cau: true, ganxos: [[-52, 0], [52, 0]],
    crear: (p, ctx) => cotxe(p, ctx, (ch) => {
      caixa(ctx, ch, 52, 18, "madera", { x: -8, y: -19 });
      return [TK.caja(52, 18, M.madera, { x: -8, y: -19, r: 7 }), TK.caja(18, 10, M.gomaAmarilla, { x: -14, y: -19, prof: 0.42, r: 3 })];
    }, () => ({})),
  };
  P.cotxeIman = {
    gira: "mirall", graella: 5, cau: true, ganxos: [[-52, 0], [52, 0]],
    crear: (p, ctx) => cotxe(p, ctx, (ch, m, grups) => {
      caixa(ctx, ch, 88, 24, "metal", { y: -23, grups, aj: { d: 1.2, f: 0.4, r: 0.05 } });
      return m > 0 ? barraIman(0, -23) : barraIman(0, -23).map((q) => { q.position.x *= -1; return q; });
    }, (ch, m) => ({ pols: () => [{ ...mon(ch, m * POL, -23), q: 1, rb: ch }, { ...mon(ch, -m * POL, -23), q: -1, rb: ch }] })),
  };
  P.cotxeAgulla = {
    gira: "mirall", graella: 5, cau: true, ganxos: [[-52, 0], [52, 0]],
    crear: (p, ctx) => cotxe(p, ctx, (ch, m, grups) => {
      caixa(ctx, ch, 34, 26, "corcho", { y: -24, x: m * 18, grups });
      caixa(ctx, ch, 44, 4, "metal", { y: -26, x: m * 57, grups, etiqueta: "punxa" });
      return [TK.caja(34, 26, M.corcho, { x: m * 18, y: -24, r: 5 }), agullaMalla(m * 35, -26, m * 44)];
    }, () => ({})),
  };

  /* ---------- Agujas ---------- */
  /** Aguja horizontal desde (x, y), de largo `l` px con signo. */
  function agullaMalla(x, y, l) {
    const g = new T.Group(), n = Math.abs(l) * S;
    const c = TK.sombra(new T.Mesh(new T.ConeGeometry(0.028, n, 12), MAT.acer));
    c.rotation.z = l > 0 ? -Math.PI / 2 : Math.PI / 2;
    c.position.set((x + l / 2) * S, -y * S, Z);
    g.add(c);
    return g;
  }
  P.agulla = {
    gira: "pas", graella: 10, fixa: true,
    crear(p, ctx) {
      const c = TK.sombra(new T.Mesh(new T.ConeGeometry(0.03, 0.5, 12), MAT.acer));
      c.position.set(0, 0.31, Z);
      return simple(p, ctx, "fix", (rb) => {
        caixa(ctx, rb, 34, 18, "corcho", { y: 3 });
        caixa(ctx, rb, 4, 48, "metal", { y: -30, etiqueta: "punxa" });
      }, [TK.caja(34, 18, M.corcho, { y: 3, r: 5 }), c]);
    },
  };

  /* ---------- Globo de helio ----------
     Empuje neto constante hacia arriba (aire desalojado menos peso del helio
     y de la goma) y roce con el aire: por eso sube a velocidad constante.
     Sostiene una cesta con una bola de corcho, pero no una canica. */
  PP.GLOBUS = { r: 30, massa: 0.04, empenta: 2.7, k: 0.06 };
  P.globus = {
    graella: 5, ganxos: [[0, 40]],
    crear(p, ctx) {
      const { r, massa, empenta, k } = PP.GLOBUS;
      const esf = TK.esfera(r, MAT.globus[p.color ?? Math.abs(Math.round(p.x / 40 + p.y / 60)) % MAT.globus.length]);
      esf.scale.set(1, 1.16, 1);
      const nus = TK.sombra(new T.Mesh(new T.ConeGeometry(0.05, 0.08, 10), esf.material));
      nus.position.set(0, -0.375, Z);
      const i = simple(p, ctx, "din", (rb) => bola(ctx, rb, r, "goma", { aj: { d: massa / (Math.PI * r * r * S * S), f: 0.15, r: 0.3 }, etiqueta: "globus" }), [esf, nus], { fre: 0, freGir: 2 },
        (rb) => ({ globus: true, vela: { rb, k } }));
      const rb = i.cuerpos[0];
      rb.setGravityScale(0, true);
      i.paso = () => {
        if (i.rebentat) return;
        const dt = ctx.mundo.timestep, v = rb.linvel(), m = Math.hypot(v.x, v.y), c = 0.25 + 0.1 * m;
        rb.applyImpulse({ x: -c * v.x * dt, y: (empenta - c * v.y) * dt }, true);
        // El empuje actúa por encima del nudo: el globo siempre se endereza
        rb.applyTorqueImpulse(-rb.rotation() * 0.04 * dt, true);
      };
      return i;
    },
  };

  /* ---------- Cuerda: cesta, ganchos y polea ---------- */
  P.cistella = {
    graella: 5, cau: true, ganxos: [[0, -56]],
    crear(p, ctx) {
      const fil = (x) => { const m = TK.cuerda(), l = Math.hypot(x, 34); m.material = M.ranura; m.scale.y = l * S; m.position.set((x / 2) * S, 0.39, Z); m.rotation.z = Math.atan2(x, 34); return m; };
      return simple(p, ctx, "din", (rb) => {
        caixa(ctx, rb, 76, 8, "madera", { y: 22, aj: { d: 0.4, r: 0.02 } });
        caixa(ctx, rb, 8, 46, "madera", { x: -34, y: 2, aj: { d: 0.4, r: 0.02 } });
        caixa(ctx, rb, 8, 46, "madera", { x: 34, y: 2, aj: { d: 0.4, r: 0.02 } });
      }, [TK.caja(76, 8, MAT.vimet, { y: 22, r: 3 }), TK.caja(8, 46, MAT.vimet, { x: -34, y: 2, r: 3 }), TK.caja(8, 46, MAT.vimet, { x: 34, y: 2, r: 3 }),
        TK.caja(64, 30, MAT.vimet, { y: 6, r: 3, prof: 0.07, z: Z - 0.18 }), fil(-34), fil(34), anella(0, -56, 5)], { freGir: 2.5 });
    },
  };
  P.ganxo = {
    graella: 10, fixa: true, ganxos: [[0, 8]],
    crear: (p, ctx) => simple(p, ctx, "fix", (rb) => bola(ctx, rb, 12, "metal", { sensor: true }), [TK.cilindro(11, 0.1, M.maderaOscura, { z: 0.06 }), TK.cilindro(4, 0.3, MAT.acerFosc, { z: 0.2 }), anella(0, 6, 7)]),
  };
  PP.RPOL = 26;
  P.politja = {
    graella: 10, fixa: true, politja: true,
    crear(p, ctx) {
      const r = PP.RPOL, roda = grup([TK.cilindro(r - 3, 0.16, M.maderaMedia), TK.cilindro(r + 2, 0.04, M.madera, { z: Z - 0.1 }), TK.cilindro(r + 2, 0.04, M.madera, { z: Z + 0.1 }), TK.cilindro(6, 0.36, MAT.acerFosc), TK.agujeros([[13, 0], [-13, 0], [0, 13], [0, -13]], 3.5, Z + 0.13)]);
      const i = simple(p, ctx, "fix", (rb) => bola(ctx, rb, r + 2, "madera"), [roda]);
      i.roda = roda;
      return i;
    },
  };

  /* ---------- Balancín y catapulta ---------- */
  function basculant(p, ctx, { esq, dre, min, max, cos: cosFisic, malla, inicial }) {
    const base = cos(ctx, "fix", p.x, p.y, 0);
    const poste = [[-16, 44], [16, 44], [0, 4]];
    acaba(ctx, base, R().ColliderDesc.convexHull(new Float32Array(poste.flatMap(([x, y]) => [x * S, -y * S]))), "madera", {});
    const tau = cos(ctx, "din", p.x, p.y, -(inicial || 0), { freGir: 0.35 });
    caixa(ctx, tau, dre - esq, 12, "madera", { x: (esq + dre) / 2, y: -6, aj: { d: 0.6, f: 0.6, r: 0.05 } });
    cosFisic(tau);
    const j = ctx.mundo.createImpulseJoint(R().JointData.revolute({ x: 0, y: 0 }, { x: 0, y: 0 }), base, tau, true);
    j.setLimits(min, max);
    j.setContactsEnabled(false);
    const f = new T.Shape(); f.moveTo(-0.16, -0.44); f.lineTo(0.16, -0.44); f.lineTo(0.03, 0); f.lineTo(-0.03, 0); f.closePath();
    const gB = fixat(grup([TK.extruir(f, M.maderaOscura, { prof: 0.3 })]), p.x, p.y);
    const gT = grup([TK.caja(dre - esq, 12, M.madera, { x: (esq + dre) / 2, y: -6, r: 4 }), TK.cilindro(6, 0.46, MAT.acerFosc), ...malla]);
    return instancia(p, ctx, [base, tau], grup([gB, gT]), () => posa(gT, tau), { tau });
  }
  P.balanci = {
    graella: 10, fixa: true, ganxos: [[-122, 0], [122, 0]], cosGanxo: 1,
    crear: (p, ctx) => basculant(p, ctx, {
      esq: -130, dre: 130, min: -17 * G, max: 17 * G,
      cos: (t) => [-127, 127].forEach((x) => caixa(ctx, t, 6, 14, "madera", { x, y: -16, aj: { d: 0.6 } })),
      malla: [-127, 127].map((x) => TK.caja(6, 14, M.maderaMedia, { x, y: -16, r: 2 })),
    }),
  };
  // Catapulta: brazo largo con cazoleta y brazo corto donde cae el peso
  P.catapulta = {
    gira: "mirall", graella: 10, fixa: true,
    crear(p, ctx) {
      const m = p.mirall ? -1 : 1, ext = [-157 * m, 76 * m];
      const parets = [[-153, 20], [-100, 14], [28, 12], [73, 12]]; // cazoleta de la bola y cazoleta del peso
      return basculant(p, ctx, {
        esq: Math.min(...ext), dre: Math.max(...ext), inicial: m * 17 * G,
        min: m > 0 ? -38 * G : -17 * G, max: m > 0 ? 17 * G : 38 * G,
        cos: (t) => parets.forEach(([x, h]) => caixa(ctx, t, 6, h, "madera", { x: x * m, y: -12 - h / 2, aj: { d: 0.6, r: 0.02 } })),
        malla: [...parets.map(([x, h]) => TK.caja(6, h, M.gomaRoja, { x: x * m, y: -12 - h / 2, r: 2 })), TK.caja(38, 3, M.gomaAzul, { x: 51 * m, y: -13, r: 1, prof: 0.42 })],
      });
    },
  };

  /* ---------- Motor de pila y ventilador ----------
     El motor lleva un pulsador: cuando algo lo toca, se queda encendido y su
     rueda gira. El ventilador es una hélice unida al eje de una rueda dentada
     por un engranaje en ángulo recto: sopla si algo hace girar su rueda. Si
     la rueda gira al revés, sopla hacia atrás. */
  function rodaDentada(ctx, p) {
    const eix = cos(ctx, "fix", p.x, p.y, 0), rb = cos(ctx, "din", p.x, p.y, 0, { freGir: 1.5 });
    bola(ctx, rb, 42, "madera", { grups: TK.GRUPO_ENGRANAJE, aj: { d: 0.6 } });
    ctx.mundo.createImpulseJoint(R().JointData.revolute({ x: 0, y: 0 }, { x: 0, y: 0 }), eix, rb, true).setContactsEnabled(false);
    return { eix, rb, malla: grup([TK.extruir(TK.formaEngranaje(40, 16, [[20, 0, 7], [-20, 0, 7], [0, 20, 7], [0, -20, 7]]), M.madera, { prof: 0.12, bisel: 0.01, z: 0.12 }), TK.cilindro(6, 0.3, MAT.acerFosc, { z: 0.16 })]) };
  }
  PP.MOTOR = 8; // rad/s
  P.motor = {
    graella: 20, fixa: true,
    crear(p, ctx) {
      const rod = rodaDentada(ctx, p);
      caixa(ctx, rod.eix, 80, 54, "pvc", { x: -90, y: 10 });
      const boto = caixa(ctx, rod.eix, 44, 12, "pvc", { x: -90, y: -22, sensor: true, etiqueta: "boto" });
      const matB = std({ color: "#e2483d", emissive: "#ff5a3c", emissiveIntensity: 0, roughness: 0.4 });
      const bt = TK.caja(40, 10, matB, { x: -90, y: -21, r: 4, prof: 0.3 });
      const g = fixat(grup([TK.caja(80, 54, MAT.plastic, { x: -90, y: 10, r: 8 }), TK.caja(58, 18, MAT.negre, { x: -90, y: 16, r: 6, prof: 0.46 }), TK.caja(40, 14, M.laton, { x: -96, y: 16, r: 5, prof: 0.5 }), TK.caja(34, 8, MAT.acerFosc, { x: -30, y: 4, r: 2, prof: 0.1, z: 0.06 }), bt]), p.x, p.y);
      const i = instancia(p, ctx, [rod.eix, rod.rb], grup([g, rod.malla]), () => posa(rod.malla, rod.rb), { engranaje: { rb: rod.rb, r: 40, x: p.x, y: p.y }, boto, motor: true, engegat: false });
      i.premer = () => { i.engegat = true; bt.position.y = 0.15; matB.emissiveIntensity = 0.9; };
      return i;
    },
  };
  PP.VENT = { abast: 420, v: 10 }; // alcance (px) y velocidad del aire junto a la hélice (u/s)
  P.ventilador = {
    gira: "pas", graella: 20, fixa: true,
    crear(p, ctx) {
      const rod = rodaDentada(ctx, p), a = p.angulo || 0;
      const d = TK.rot(64, 0, a), e = TK.rot(48, 0, a);
      caixa(ctx, rod.eix, 10, 88, "pvc", { x: d.x, y: d.y, ang: a });
      caixa(ctx, rod.eix, 24, 22, "pvc", { x: e.x, y: e.y, ang: a });
      const pala = (c) => TK.sombra(new T.Mesh(new T.BoxGeometry(0.05, 0.8, 0.1), c)), p1 = pala(M.gomaAzul), p2 = pala(M.gomaRoja);
      const eixH = TK.caja(44, 8, MAT.acerFosc, { x: 40, r: 2, prof: 0.1, z: 0.3 }), capsa = TK.caja(24, 22, MAT.plastic, { x: 44, r: 5 }), con = TK.caja(12, 14, MAT.negre, { x: 64, r: 4 });
      const helix = new T.Group(); helix.position.set(0.64, 0, Z); helix.add(p1, p2);
      // Rayas de aire: solo se ven cuando sopla
      const ratlles = [-24, -8, 8, 24].map((y, k) => { const m = new T.Mesh(new T.BoxGeometry(0.34, 0.016, 0.01), MAT.vent); m.position.set(0, y * S * 1.2, Z + 0.1); m.userData.f = k * 0.27; m.visible = false; return m; });
      const gv = grup([eixH, capsa, con, helix, ...ratlles]);
      TK.pose(gv, p.x, p.y, a);
      let fase = 0;
      let i = null;
      i = instancia(p, ctx, [rod.eix, rod.rb], grup([rod.malla, gv]), () => {
        posa(rod.malla, rod.rb);
        const w = i ? i.bufa : 0;
        if (w) fase += 0.55 * Math.sign(w);
        p1.scale.y = Math.abs(Math.cos(fase)) * 0.92 + 0.08; p2.scale.y = Math.abs(Math.sin(fase)) * 0.92 + 0.08;
        ratlles.forEach((m) => { m.visible = Math.abs(w) > 1; if (m.visible) { const t = (performance.now() / 700 + m.userData.f) % 1; m.position.x = w > 0 ? 0.8 + t * 2.6 : -0.6 - t * 2.6; m.scale.x = 1 - t * 0.6; } });
      }, { engranaje: { rb: rod.rb, r: 40, x: p.x, y: p.y }, ventilador: true, bufa: 0 });
      // Dirección en que sopla (unidades, Y arriba)
      i.dir = { x: Math.cos(-a), y: Math.sin(-a) };
      i.boca = { x: TK.X(p.x + d.x), y: TK.Y(p.y + d.y) };
      i.bufa = 0;
      return i;
    },
  };

  /* ---------- Objetivos: lámpara y bandera ---------- */
  P.llum = {
    graella: 10, fixa: true,
    crear(p, ctx) {
      const m = matLlum(), halo = new T.Mesh(new T.CircleGeometry(0.95, 32), new T.MeshBasicMaterial({ color: "#ffe27a", transparent: true, opacity: 0, depthWrite: false }));
      halo.position.set(0.72, 0.86, 0.02);
      const bomb = TK.esfera(20, m); bomb.position.set(0.72, 0.8, Z);
      const pant = TK.sombra(new T.Mesh(new T.ConeGeometry(0.36, 0.34, 24, 1, true), std({ color: "#3aa55b", roughness: 0.5, side: T.DoubleSide }))); pant.position.set(0.72, 1.06, Z);
      const matB = std({ color: "#e2483d", roughness: 0.4 }), bt = TK.caja(46, 10, matB, { y: -16, r: 4, prof: 0.34 });
      let boto = null;
      const i = simple(p, ctx, "fix", (rb) => {
        caixa(ctx, rb, 70, 24, "madera", { y: 2 });
        caixa(ctx, rb, 10, 110, "metal", { x: 72, y: -36 });
        caixa(ctx, rb, 80, 10, "madera", { x: 56, y: 14 });
        boto = caixa(ctx, rb, 48, 12, "pvc", { y: -17, sensor: true, etiqueta: "boto" });
      }, [halo, TK.caja(70, 24, M.maderaMedia, { y: 2, r: 6 }), TK.caja(80, 10, M.maderaOscura, { x: 56, y: 14, r: 3 }), TK.caja(8, 100, MAT.acerFosc, { x: 72, y: -32, r: 3, prof: 0.08, z: 0.1 }), bomb, pant, bt]);
      i.boto = boto;
      i.premer = () => { m.emissiveIntensity = 1.6; halo.material.opacity = 0.55; bt.position.y = 0.11; };
      return i;
    },
  };
  // Bandera: corre por un mástil de 220 px; hay que tirar de ella hasta arriba
  PP.PAL = 220;
  P.bandera = {
    graella: 10, fixa: true, ganxos: [[0, -34]], cosGanxo: 1,
    crear(p, ctx) {
      const pal = cos(ctx, "fix", p.x, p.y, 0), b = cos(ctx, "din", p.x, p.y, 0, { senseGir: true, fre: 0.8 });
      caixa(ctx, pal, 60, 12, "madera", { y: 44 });
      caixa(ctx, b, 14, 52, "madera", { aj: { d: 0.9 }, grups: (0x0020 << 16) | 0x0020 });
      const j = ctx.mundo.createImpulseJoint(R().JointData.prismatic({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }), pal, b, true);
      j.setLimits(0, PP.PAL * S);
      const f = new T.Shape(); f.moveTo(0, 0); f.lineTo(0.78, -0.12); f.lineTo(0.62, -0.26); f.lineTo(0.78, -0.4); f.lineTo(0, -0.46); f.closePath();
      const gP = fixat(grup([TK.caja(60, 12, M.maderaOscura, { y: 44, r: 4 }), TK.caja(7, PP.PAL + 90, M.madera, { y: -PP.PAL / 2 - 4, r: 3, prof: 0.1, z: 0.1 }), TK.cilindro(9, 0.2, M.laton, { y: -PP.PAL - 50, z: 0.12 })]), p.x, p.y);
      const gB = grup([TK.caja(14, 52, M.maderaMedia, { r: 4, prof: 0.16, z: Z }), TK.extruir(f, M.gomaAmarilla, { x: 6, y: -24, prof: 0.07, z: Z + 0.06 }), anella(0, -32, 6)]);
      const y0 = TK.Y(p.y);
      return instancia(p, ctx, [pal, b], grup([gP, gB]), () => posa(gB, b), { bandera: () => (b.translation().y - y0) / S / PP.PAL, senseGir: true });
    },
  };

  /* Cuerda: no tiene cuerpo propio; la resuelve motor.js. Este sensor solo sirve para tocarla. */
  MAT.corda = std({ color: viu("#c9302c"), roughness: 0.9 });
  const GRUIX = 1.9; // grosor respecto a la cuerda de js/base.js
  P.corda = {
    especial: true,
    crear(p, ctx) {
      const pts = p.punts || [{ x: p.x - 60, y: p.y - 20 }, { x: p.x + 60, y: p.y + 10 }];
      const rb = cos(ctx, "fix", 0, 0, 0);
      rb.setTranslation({ x: 0, y: 0 }, false);
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k - 1], b = pts[k], l = Math.hypot(b.x - a.x, b.y - a.y);
        acaba(ctx, rb, R().ColliderDesc.cuboid(Math.max(l / 2 - 14, 3) * S, 0.08).setTranslation(TK.X((a.x + b.x) / 2), TK.Y((a.y + b.y) / 2)).setRotation(-Math.atan2(b.y - a.y, b.x - a.x)), "goma", { sensor: true });
      }
      const g = new T.Group(), trams = [];
      const tram = (n) => { while (trams.length <= n) { const m = TK.cuerda(); m.material = MAT.corda; m.visible = false; g.add(m); trams.push(m); } return trams[n]; };
      let i = null;
      i = instancia(p, ctx, [rb], g, () => i && i.dibuixa && i.dibuixa());
      /** Dibuja la cuerda por los puntos (unidades); lo que sobra cuelga. */
      i.traca = (punts, sobra) => {
        let n = 0;
        const total = punts.slice(1).reduce((s, q, k) => s + Math.hypot(q.x - punts[k].x, q.y - punts[k].y), 0) || 1;
        for (let k = 1; k < punts.length; k++) {
          const a = punts[k - 1], b = punts[k], l = Math.hypot(b.x - a.x, b.y - a.y), recte = l < 0.12 || a.arc;
          const h = recte ? 0 : Math.sqrt((3 * l * Math.max(0, sobra) * (l / total)) / 8), N = recte ? 1 : 8;
          let ax = a.x, ay = a.y;
          for (let j = 1; j <= N; j++) {
            const s = j / N, bx = a.x + (b.x - a.x) * s, by = a.y + (b.y - a.y) * s - 4 * h * s * (1 - s), m = tram(n++), L = Math.hypot(bx - ax, by - ay);
            m.position.set((ax + bx) / 2, (ay + by) / 2, Z); m.scale.set(GRUIX, Math.max(L, 1e-4), GRUIX); m.rotation.set(0, 0, Math.atan2(-(bx - ax), by - ay)); m.visible = true;
            ax = bx; ay = by;
          }
        }
        for (; n < trams.length; n++) trams[n].visible = false;
      };
      /** Cuerda cortada: un cabo cuelga de cada enganche. cues = [[punto, largo], ...] */
      i.cues = (cues) => {
        trams.forEach((m) => (m.visible = false));
        cues.forEach(([q, l], k) => { const m = tram(k); m.position.set(q.x, q.y - l / 2, Z); m.scale.set(GRUIX, Math.max(l, 1e-3), GRUIX); m.rotation.set(0, 0, 0); m.visible = true; });
      };
      if (!p.punts) i.traca(pts.map((q) => ({ x: TK.X(q.x), y: TK.Y(q.y) })), 0.25);
      return i;
    },
  };

  /* ---------- Fuego: vela y coche con vela ----------
     La llama quema las cuerdas que la tocan, derrite el hielo que tiene al lado
     y revienta los globos. El viento y el agua la apagan; otra llama la enciende. */
  const cera = std({ color: viu("#f3dcae"), roughness: 0.55 });
  const flamaExt = new T.MeshBasicMaterial({ color: viu("#ff7a10"), toneMapped: false }), flamaInt = new T.MeshBasicMaterial({ color: viu("#ffe45c"), toneMapped: false });
  const brill = new T.MeshBasicMaterial({ color: viu("#ffb52e"), toneMapped: false, transparent: true, opacity: 0.3, depthWrite: false });
  const formaFlama = () => { const f = new T.Shape(); f.moveTo(0, -0.11); f.bezierCurveTo(0.12, -0.1, 0.09, 0.04, 0, 0.2); f.bezierCurveTo(-0.09, 0.04, -0.12, -0.1, 0, -0.11); return f; };
  /** Vela de `alt` px sobre (0, y). Devuelve las mallas, la llama y su centro (px). */
  function espelmaMalla(y, alt) {
    const g = new T.Group(), a = new T.Mesh(new T.ShapeGeometry(formaFlama(), 12), flamaExt), b = new T.Mesh(new T.ShapeGeometry(formaFlama(), 12), flamaInt), h = new T.Mesh(new T.CircleGeometry(0.3, 24), brill);
    b.scale.set(0.5, 0.55, 1); b.position.set(0, -0.035, 0.01); h.position.z = -0.02;
    g.add(h, a, b); g.position.set(0, -(y - alt - 14) * S, Z + 0.1);
    return { malla: [TK.cilindro(8, 0.16, cera), TK.caja(16, alt, cera, { y: y - alt / 2, r: 4, prof: 0.18 }), TK.caja(2.4, 9, MAT.negre, { y: y - alt - 4, r: 1, prof: 0.04, z: Z }), g].slice(1), flama: g, y: y - alt - 14 };
  }
  /** Lo que tienen en común las piezas con llama. */
  const ambFlama = (p, rb, e) => {
    const i = { encesa: !p.alt, flama: () => mon(rb, 0, e.y) }, f = Math.random() * 9;
    i.mou = () => { e.flama.visible = i.encesa; const t = performance.now() / 90 + f; e.flama.scale.set(1 + 0.07 * Math.sin(t), 1 + 0.1 * Math.sin(t * 1.3), 1); };
    return i;
  };
  P.espelma = {
    graella: 5, fixa: true, alterna: true,
    crear(p, ctx) {
      const e = espelmaMalla(24, 46);
      const i = simple(p, ctx, "fix", (rb) => { caixa(ctx, rb, 26, 10, "metal", { y: 29 }); caixa(ctx, rb, 16, 46, "madera", { y: 1 }); },
        [TK.caja(30, 10, M.laton, { y: 29, r: 4 }), TK.caja(22, 8, M.laton, { y: 21, r: 3, prof: 0.3 }), ...e.malla], {}, (rb) => ambFlama(p, rb, e));
      const s = i.sync; i.sync = () => { s(); i.mou(); }; i.sync();
      return i;
    },
  };
  P.cotxeEspelma = {
    graella: 5, cau: true, ganxos: [[-52, 0], [52, 0]], alterna: true,
    crear(p, ctx) {
      const e = espelmaMalla(-13, 28);
      const i = cotxe(p, ctx, (ch) => { caixa(ctx, ch, 16, 30, "madera", { y: -26, aj: { d: 0.4 } }); return [TK.caja(30, 6, M.laton, { y: -13, r: 2, prof: 0.42 }), ...e.malla]; }, (ch) => ambFlama(p, ch, e));
      const s = i.sync; i.sync = () => { s(); i.mou(); }; i.sync();
      return i;
    },
  };

  /* ---------- Hielo y agua ----------
     Al derretirse, el bloque mengua y toda su masa pasa a gotas. Una gota en un
     cubo deja de ser gota: suma su masa al cubo y sube el nivel. */
  PP.GEL = { costat: 46, densitat: 1.7, gotes: 20, temps: 4 };
  MAT.gel = new T.MeshPhysicalMaterial({ color: viu("#9fdcf5"), roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.8 });
  MAT.aigua = new T.MeshPhysicalMaterial({ color: viu("#1f86dd"), roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.85 });
  P.gel = {
    graella: 5, cau: true,
    crear(p, ctx) {
      const { costat: L, densitat, gotes: N, temps } = PP.GEL, massa = L * L * S * S * densitat;
      const rb = cos(ctx, "din", p.x, p.y, p.angulo, { ccd: true, fre: 0.02, freGir: 0.4 }), col = caixa(ctx, rb, L, L, "vidrio", { aj: { d: densitat, f: 0.02, r: 0.05 }, grups: (0x0080 << 16) | (0xffff & ~0x0040) });
      col.setFrictionCombineRule(R().CoefficientCombineRule.Min);
      const bloc = grup([TK.caja(L, L, MAT.gel, { r: 7 }), TK.caja(4, 18, MAT.blanc, { x: -12, y: -6, r: 2, prof: 0.42, ang: 0.5 }), TK.caja(3, 10, MAT.blanc, { x: -4, y: -12, r: 1, prof: 0.42, ang: 0.5 })]), gA = new T.Group();
      let i0 = null;
      const i = instancia(p, ctx, [rb], grup([bloc, gA]), () => { posa(bloc, rb); (i0 ? i0.gotes : []).forEach((g) => g.m.position.set(g.rb.translation().x, g.rb.translation().y, Z)); });
      i0 = i;
      Object.assign(i, { gel: true, gotes: [], resta: 1, fos: false, cosAigua: [] });
      let fetes = 0;
      /** Calor durante dt: mengua y suelta gotas por abajo, del lado de la llama. */
      i.escalfa = (dt, f) => {
        if (i.fos) return;
        i.resta = Math.max(0, i.resta - dt / temps);
        const k = Math.sqrt(i.resta), c = rb.translation(), h = (L / 2) * S * Math.max(k, 0.12), sg = Math.sign(f.x - c.x) || 1;
        while (fetes < Math.floor((1 - i.resta) * N + 1e-6)) {
          fetes++;
          const d = ctx.mundo.createRigidBody(R().RigidBodyDesc.dynamic().setTranslation(c.x + sg * Math.max(h - 0.04, 0.02), c.y - Math.max(h - 0.06, 0)).setLinvel(sg * 0.3, -0.5).setLinearDamping(1.2));
          const q = bola(ctx, d, 5, "vidrio", { aj: { f: 0, r: 0.02, d: massa / N / (Math.PI * 0.0025) }, grups: (0x0040 << 16) | (0xffff & ~0x0080) });
          q.setFrictionCombineRule(R().CoefficientCombineRule.Min);
          ctx.mapa.set(q.handle, { pieza: i.instAigua });
          const m = new T.Mesh(new T.SphereGeometry(0.065, 12, 8), MAT.aigua); gA.add(m);
          i.gotes.push({ rb: d, m, h: q.handle, t: 0 }); i.cosAigua.push(d);
        }
        if (i.resta <= 0) { i.fos = true; bloc.visible = false; col.setSensor(true); rb.setBodyType(R().RigidBodyType.Fixed, true); return; }
        col.setHalfExtents({ x: h, y: h }); bloc.scale.set(Math.max(k, 0.12), Math.max(k, 0.12), 1); rb.wakeUp();
      };
      i.treuGota = (g) => { ctx.mapa.delete(g.h); ctx.mundo.removeRigidBody(g.rb); gA.remove(g.m); g.m.geometry.dispose(); i.gotes.splice(i.gotes.indexOf(g), 1); i.cosAigua.splice(i.cosAigua.indexOf(g.rb), 1); };
      i.massaGota = massa / N;
      return i;
    },
  };
  // El agua no se coloca: la suelta el hielo. Esta ficha es para su dibujo en la cadena
  P.aigua = { crear: (p, ctx) => simple(p, ctx, "fix", (rb) => bola(ctx, rb, 9, "vidrio", { sensor: true }), [[-9, 6, 8], [10, 8, 7], [1, -9, 10]].map(([x, y, r]) => { const m = TK.esfera(r, MAT.aigua); m.position.x = x * S; m.position.y = -y * S; return m; })) };
  P.galleda = {
    graella: 5, cau: true, ganxos: [[0, -56]],
    crear(p, ctx) {
      const metall = std({ color: viu("#8fa9ba"), metalness: 0.35, roughness: 0.35 }), anells = std({ color: viu("#5d7686"), metalness: 0.35, roughness: 0.4 });
      const fil = (x) => { const m = TK.cuerda(), l = Math.hypot(x, 34); m.material = MAT.acerFosc; m.scale.y = l * S; m.position.set((x / 2) * S, 0.39, Z); m.rotation.z = Math.atan2(x, 34); return m; };
      const aigua = new T.Mesh(new T.BoxGeometry(0.62, 1, 0.3), MAT.aigua); aigua.visible = false; aigua.position.z = Z;
      const i = simple(p, ctx, "din", (rb) => {
        caixa(ctx, rb, 76, 8, "metal", { y: 24, aj: { d: 0.4, r: 0.02 } });
        for (const x of [-35, 35]) caixa(ctx, rb, 7, 48, "metal", { x, y: 2, aj: { d: 0.4, r: 0.02 } });
      }, [TK.caja(76, 8, metall, { y: 24, r: 3 }), TK.caja(7, 48, metall, { x: -35, y: 2, r: 2 }), TK.caja(7, 48, metall, { x: 35, y: 2, r: 2 }), TK.caja(70, 46, anells, { y: 2, r: 3, prof: 0.06, z: Z - 0.19 }), aigua, fil(-34), fil(34), anella(0, -56, 5)], { freGir: 2.5 });
      const rb = i.cuerpos[0];
      let m = 0;
      /** Agua que entra: pesa y sube el nivel (un bloque de hielo llena medio cubo). */
      i.aigua = (massa) => { m += massa; rb.setAdditionalMass(m, true); rb.recomputeMassPropertiesFromColliders(); const h = Math.min(0.4, 0.2 * (m / (PP.GEL.costat ** 2 * S * S * PP.GEL.densitat))); aigua.visible = true; aigua.scale.y = h; aigua.position.y = -0.2 + h / 2; };
      i.massaAigua = () => m;
      return i;
    },
  };

  /* ---------- Tijeras ----------
     Un brazo está atornillado y el otro gira. Se cierran si algo cae en el mango
     de arriba o si una cuerda tira de su ojal hacia abajo. El eje va un poco duro:
     una cesta vacía no las mueve. Cortan la cuerda que tengan entre las hojas. */
  PP.TISORES = { obert: 28 * G, ull: [-72, -22], dur: 0.09 };
  P.tisores = {
    gira: "pas", graella: 10, fixa: true, ganxos: [PP.TISORES.ull], cosGanxo: 1, alterna: true,
    crear(p, ctx) {
      const { obert, ull, dur } = PP.TISORES, a = p.angulo || 0, plast = p.color ? M.gomaAzul : M.gomaRoja;
      const eix = cos(ctx, "fix", p.x, p.y, a), tau = cos(ctx, "din", p.x, p.y, a + (p.alt ? 0 : obert), { freGir: 3 });
      tau.setGravityScale(0, true);
      const inc = Math.atan2(ull[1], ull[0]) - Math.PI, l = Math.hypot(...ull); // inclinación del mango de arriba
      const mig = { x: ull[0] / 2, y: ull[1] / 2 };
      caixa(ctx, eix, l - 12, 8, "metal", { x: mig.x, y: -mig.y, ang: -inc });
      caixa(ctx, tau, l - 12, 8, "metal", { x: mig.x, y: mig.y, ang: inc, aj: { d: 0.6, f: 0.6, r: 0.02 } });
      bola(ctx, tau, 13, "goma", { x: ull[0], y: ull[1], aj: { d: 0.6, f: 0.7, r: 0.02 } });
      const j = ctx.mundo.createImpulseJoint(R().JointData.revolute({ x: 0, y: 0 }, { x: 0, y: 0 }), eix, tau, true);
      j.setLimits(-obert, 0); j.setContactsEnabled(false);
      const fulla = (m) => { const f = new T.Shape(); f.moveTo(-0.06, 0.07 * m); f.lineTo(0.5, 0.06 * m); f.lineTo(0.78, 0); f.lineTo(-0.06, -0.03 * m); f.closePath(); return TK.extruir(f, MAT.acer, { prof: 0.07, bisel: 0.006, z: Z + 0.05 * m }); };
      const mango = (m) => { const o = TK.sombra(new T.Mesh(new T.TorusGeometry(0.13, 0.045, 10, 24), plast)); o.position.set(ull[0] * S, -ull[1] * m * S, Z + 0.05 * m); return [TK.caja(l - 14, 9, plast, { x: mig.x, y: mig.y * m, ang: inc * m, r: 4, prof: 0.1, z: Z + 0.05 * m }), o]; };
      const gF = fixat(grup([fulla(1), ...mango(-1)]), p.x, p.y, a), gM = grup([fulla(-1), ...mango(1), TK.cilindro(6, 0.3, MAT.acerFosc), TK.cilindro(3, 0.32, M.laton)]);
      const i = instancia(p, ctx, [eix, tau], grup([gF, gM]), () => posa(gM, tau), { tisores: true });
      i.obertura = () => { const d = -tau.rotation() - a; return Math.atan2(Math.sin(d), Math.cos(d)) / obert; };
      i.armada = !p.alt;
      // Roce del eje: las mantiene como estén, abiertas o cerradas
      i.paso = () => tau.applyTorqueImpulse((i.obertura() > 0.5 ? -1 : 1) * dur * TK.GRAVEDAD * l * S * ctx.mundo.timestep, true);
      /** Filo (unidades): del eje a la punta. */
      i.tall = () => [mon(eix, 6, 0), mon(eix, 76, 0)];
      return i;
    },
  };

  /* ---------- Cajas de piezas ---------- */
  PP.CAIXES = [
    { id: "boles", peces: ["canica", "pelota", "corcho", "bolaAcer"] },
    { id: "camins", peces: ["liston", "canal", "bloque", "cuna", "tubo", "codo", "corrugado", "cono", "caja"] },
    { id: "cops", peces: ["domino", "balanci", "catapulta", "pendulo", "coche"] },
    { id: "imants", peces: ["iman", "cotxeIman", "pesa"] },
    { id: "cordes", peces: ["corda", "politja", "ganxo", "cistella", "tisores"] },
    { id: "foc", peces: ["espelma", "cotxeEspelma", "gel", "galleda"] },
    { id: "aire", peces: ["globus", "agulla", "cotxeAgulla", "motor", "ventilador", "engranaje100", "engranaje200"] },
    { id: "final", peces: ["salida", "llum", "campana", "meta", "bandera"], nomesLliure: true },
  ];
})();
