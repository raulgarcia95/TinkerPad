/* =====================================================================
   papallona/joc.js — Escena 3D, editor e interfaz del Efecto Mariposa.

   Montaje: la física está parada y se colocan piezas. Al pulsar Play se
   crea un mundo nuevo con el mismo montaje (siempre da el mismo resultado)
   y al parar se vuelve exactamente al montaje.
   ===================================================================== */
(async function () {
  const T = THREE, S = TK.S, t = TK.t;
  const RAPIER_URL = "https://cdn.jsdelivr.net/npm/@dimforge/rapier2d-compat@0.14.0/rapier.es.js";
  const $ = (id) => document.getElementById(id);
  const lloc = $("escenari"), llenc = $("llenc");

  // Dentro de Tinker Pad comparte el sonido (una sola música y un solo botón de silencio)
  const dins = window.parent !== window;
  let audio = TK.audio;
  try { if (dins && window.parent.TK && window.parent.TK.audio) audio = window.parent.TK.audio; } catch (e) { /* otra web */ }
  try { if (dins && TK.TEXTOS[window.parent.TK.idioma]) TK.idioma = window.parent.TK.idioma; } catch (e) { /* otra web */ }
  TK.aplicarIdioma();

  try {
    const m = await import(RAPIER_URL);
    TK.R = m.default || m;
    await TK.R.init();
  } catch (e) { $("carregant").textContent = t("errFisica"); console.error(e); return; }

  /* ================= Escena ================= */
  let rend;
  try { rend = new T.WebGLRenderer({ canvas: llenc, antialias: true }); } catch (e) { $("carregant").textContent = t("errWebgl"); return; }
  rend.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  rend.shadowMap.enabled = true;
  rend.shadowMap.type = T.PCFSoftShadowMap;
  rend.outputEncoding = T.sRGBEncoding;
  rend.toneMapping = T.ACESFilmicToneMapping;
  rend.toneMappingExposure = 1.05;
  const escena = new T.Scene(), camara = new T.PerspectiveCamera(30, 1, 0.1, 100);
  escena.background = new T.Color("#e6ecef");
  escena.add(new T.HemisphereLight("#fff6e6", "#a59a92", 0.62));
  const foco = new T.DirectionalLight("#fff1dc", 1.2);
  foco.position.set(-5, 7, 7);
  foco.castShadow = true;
  foco.shadow.mapSize.set(2048, 2048);
  Object.assign(foco.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6, near: 1, far: 30 });
  foco.shadow.bias = -0.0004; foco.shadow.normalBias = 0.02;
  escena.add(foco);
  const paret = new T.Mesh(new T.PlaneGeometry(80, 50), new T.MeshStandardMaterial({ color: "#d9e3e6", roughness: 1 }));
  paret.position.z = -0.6; paret.receiveShadow = true;
  escena.add(paret);
  const matTauler = new T.MeshStandardMaterial({ roughness: 0.85 }), textures = {};
  let tauler = null;
  function feTauler(W, H) {
    if (tauler && TK.W === W && TK.H === H) return;
    TK.W = W; TK.H = H;
    if (tauler) { escena.remove(tauler); TK.liberar(tauler); }
    const clau = W + "x" + H;
    if (!textures[clau]) { const x = new T.CanvasTexture(TK.lienzoTablero(1.5)); x.encoding = T.sRGBEncoding; x.anisotropy = rend.capabilities.getMaxAnisotropy(); textures[clau] = x; }
    matTauler.map = textures[clau]; matTauler.needsUpdate = true;
    tauler = new T.Group();
    const c = TK.MAT.maderaMedia, w = W * S, h = H * S, g = 0.32;
    const tb = new T.Mesh(new T.BoxGeometry(w, h, 0.3), [c, c, c, c, matTauler, c]);
    tb.position.z = -0.15; tb.receiveShadow = tb.castShadow = true;
    tauler.add(tb);
    [[0, h / 2 + g / 2, w + 2 * g, g], [0, -h / 2 - g / 2, w + 2 * g, g], [-w / 2 - g / 2, 0, g, h], [w / 2 + g / 2, 0, g, h]].forEach(([x, y, bw, bh]) => {
      const m = new T.Mesh(new T.BoxGeometry(bw, bh, 0.7), TK.MAT.maderaOscura);
      m.position.set(x, y, 0.05); m.castShadow = m.receiveShadow = true;
      tauler.add(m);
    });
    escena.add(tauler);
  }
  feTauler(TK.W0, TK.H0);

  const vista = { zoom: 1, x: 0, y: 0, visH: 1 }, ZOOM = 3;
  function enquadra() {
    const w = lloc.clientWidth, h = lloc.clientHeight;
    if (!w || !h) return;
    rend.setSize(w, h, false);
    camara.aspect = w / h;
    const costat = Math.max($("caixes-esq").offsetWidth, $("caixes-dre").offsetWidth) + 14, uW = Math.max(w - 2 * costat, w * 0.5), bw = TK.W * S + 1, bh = TK.H * S + 1;
    const visH = Math.max((bh * h) / (h - 24), (bw * w) / uW / camara.aspect) / vista.zoom, d = visH / 2 / Math.tan((camara.fov * Math.PI) / 360);
    const mx = Math.max(0, (bw / 2) * (1 - 1 / vista.zoom)), my = Math.max(0, (bh / 2) * (1 - 1 / vista.zoom));
    vista.x = Math.max(-mx, Math.min(mx, vista.x)); vista.y = Math.max(-my, Math.min(my, vista.y));
    camara.position.set(vista.x + 0.45 / vista.zoom, vista.y + 0.35 / vista.zoom, d);
    camara.lookAt(vista.x, vista.y, 0);
    camara.updateProjectionMatrix();
    vista.visH = visH;
    document.querySelector("[data-zoom=mes]").disabled = vista.zoom >= ZOOM - 0.01;
    document.querySelector("[data-zoom=menys]").disabled = document.querySelector("[data-zoom=tot]").disabled = vista.zoom <= 1.001;
  }
  function fesZoom(f, sx, sy) {
    const z0 = vista.zoom, z = Math.max(1, Math.min(ZOOM, z0 * f)), r = llenc.getBoundingClientRect();
    if (z === z0) return;
    const ux = sx === undefined ? 0 : ((sx - r.left) / r.height - r.width / r.height / 2) * vista.visH, uy = sy === undefined ? 0 : (0.5 - (sy - r.top) / r.height) * vista.visH;
    vista.x += ux * (1 - z0 / z); vista.y += uy * (1 - z0 / z); vista.zoom = z;
    enquadra();
  }
  new ResizeObserver(enquadra).observe(lloc);

  // Anillos: puntos donde se ata la cuerda y lugares de la pista
  const geoAnella = new T.TorusGeometry(0.15, 0.028, 8, 28), matAnella = new T.MeshBasicMaterial({ color: "#ffc531" }), matPista = new T.MeshBasicMaterial({ color: "#2f9bd8", transparent: true, opacity: 0.85 });
  const anelles = [];
  function pintaAnelles(punts) {
    while (anelles.length < punts.length) { const m = new T.Mesh(geoAnella, matAnella); m.position.z = 0.6; escena.add(m); anelles.push(m); }
    anelles.forEach((m, k) => { m.visible = k < punts.length; if (m.visible) { m.position.x = punts[k].x; m.position.y = punts[k].y; m.material = punts[k].pista ? matPista : matAnella; const b = 1 + 0.12 * Math.sin(performance.now() / 180); m.scale.setScalar(punts[k].pista ? 1.5 * b : b); } });
  }
  const halo = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d"), rg = g.createRadialGradient(64, 64, 10, 64, 64, 64);
    rg.addColorStop(0, "rgba(255,205,70,.95)"); rg.addColorStop(0.65, "rgba(255,205,70,.6)"); rg.addColorStop(1, "rgba(255,205,70,0)");
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.position.z = 0.012; m.visible = false; escena.add(m);
    return m;
  })();

  /* ================= Miniaturas ================= */
  const mini = (() => {
    const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(176, 132); r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping;
    const esc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 50), out = {};
    esc.add(new T.HemisphereLight("#fff7ea", "#a68a6a", 0.9));
    const l = new T.DirectionalLight("#ffffff", 0.9); l.position.set(-2, 3, 5); esc.add(l);
    const ctx = { mundo: new TK.R.World({ x: 0, y: 0 }), mapa: new Map() };
    for (const tipo of PP.CAIXES.flatMap((c) => c.peces).concat("aigua")) {
      const i = PP.PECES[tipo].crear({ tipo, x: TK.W / 2, y: TK.H / 2, angulo: tipo === "liston" || tipo === "canal" ? 0.26 : tipo === "pendulo" ? 0.7 : 0, fija: true, color: 0 }, ctx);
      esc.add(i.raiz); i.raiz.updateMatrixWorld(true);
      const b = new T.Box3();
      i.raiz.traverse((m) => { if (m.isMesh && m.visible && !(m.material.transparent && m.material.opacity < 0.1)) b.expandByObject(m); });
      const c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()), k = (Math.max(s.x / (4 / 3), s.y, 0.25) / 2) * 1.12;
      Object.assign(cam, { left: (-k * 4) / 3, right: (k * 4) / 3, top: k, bottom: -k });
      cam.position.set(c.x + k * 0.25, c.y + k * 0.3, c.z + 10); cam.lookAt(c); cam.updateProjectionMatrix();
      r.render(esc, cam);
      out[tipo] = r.domElement.toDataURL("image/png");
      esc.remove(i.raiz); TK.liberar(i.raiz);
    }
    ctx.mundo.free(); r.dispose();
    return out;
  })();

  /* ================= Estado ================= */
  const E = { repte: null, lliure: false, recs: [], sel: null, jugant: false, pista: 0, mon: null, corda: null, caixa: null, historia: [] };
  const CLAU_FETS = "papallona-superats", CLAU_LLIURE = "papallona-maquina";
  const llegeix = (st, k, d) => { try { return JSON.parse(st.getItem(k)) ?? d; } catch (e) { return d; } };
  const desa = (st, k, v) => { try { st.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } };
  let fets = llegeix(sessionStorage, CLAU_FETS, []);
  const memoria = {}; // montaje de cada reto mientras la sección está abierta

  /* ================= Mundo ================= */
  const avisos = {
    campana: () => audio.campana(),
    cop: (v) => audio.toc(v / 3),
    boto: () => audio.clic(),
    rebenta: (r) => { audio.toc(9); esclat(r); },
    activat: (r) => afegeixEslavo(r),
    noCompta: () => { if (!E.avisat) { E.avisat = true; avisa(t("noCompta"), 4200); } },
    talla: () => audio.toc(6),
    encen: () => audio.clic(),
    gota: () => audio.toc(0.7),
    tocats: () => avisa(t("tocats"), 6000),
    falta: (l) => avisa(t("falta", { x: l.map((r) => TK.nomPieza(r.tipo)).join(", ") }), 5000),
    superat: () => { audio.fanfarria(); if (E.repte) setTimeout(victoria, 1300); },
  };
  const CARGOLS = ["liston", "canal", "bloque", "cuna", "caja"];
  // Flecha doble sobre las piezas que se dan la vuelta: se toca ahí mismo
  const matFletxa = (() => {
    const c = document.createElement("canvas"); c.width = 192; c.height = 80;
    const g = c.getContext("2d");
    g.lineCap = g.lineJoin = "round";
    for (const [color, gruix] of [["#4a2f17", 26], ["#ffffff", 13]]) { g.strokeStyle = color; g.lineWidth = gruix; g.beginPath(); g.moveTo(24, 40); g.lineTo(168, 40); g.moveTo(48, 18); g.lineTo(24, 40); g.lineTo(48, 62); g.moveTo(144, 18); g.lineTo(168, 40); g.lineTo(144, 62); g.stroke(); }
    const x = new T.CanvasTexture(c); x.encoding = T.sRGBEncoding;
    return new T.MeshBasicMaterial({ map: x, transparent: true, depthWrite: false, toneMapped: false });
  })();
  const FLETXA = { cotxeIman: 1, cotxeAgulla: 1, catapulta: 30 }; // altura (px) respecto al centro de la pieza
  const esGirable = (rec) => !rec.bloc && PP.PECES[rec.tipo].gira === "mirall";
  /** ¿El punto (px del panel) cae en la zona de la flecha? En los coches, toda la madera y las ruedas, bajo el imán. */
  const aFletxa = (rec, q) => esGirable(rec) && (rec.tipo === "catapulta" ? Math.abs(q.x - rec.x) < 45 && q.y - rec.y > 6 : q.y - rec.y > -11);
  function posaMalla(rec) {
    escena.add(rec.inst.raiz);
    if (esGirable(rec)) {
      const f = new T.Mesh(new T.PlaneGeometry(0.58, 0.24), matFletxa);
      f.position.set(0, -FLETXA[rec.tipo] * S, TK.Z + 0.26); f.renderOrder = 3;
      rec.inst.raiz.children[0].add(f); rec.inst.fletxa = f;
    }
    // Tornillos de latón: las piezas de madera van atornilladas al panel
    if (CARGOLS.includes(rec.tipo)) {
      const f = TK.FORATS[rec.tipo];
      for (const [x, y] of [f[0], f[f.length - 1]]) rec.inst.raiz.add(TK.cilindro(5.5, 0.05, TK.MAT.laton, { x, y, z: TK.Z + 0.22 }));
    }
  }
  function treuMalla(rec) { if (rec.inst) { escena.remove(rec.inst.raiz); TK.liberar(rec.inst.raiz); } }
  /** Vuelve a crear todo el mundo desde el montaje. */
  function refes() {
    E.recs.forEach(treuMalla);
    if (E.mon) E.mon.alliberar();
    E.mon = PP.crearMon(avisos);
    E.mon.regles = E.repte;
    const ordre = [...E.recs.filter((r) => r.tipo !== "corda"), ...E.recs.filter((r) => r.tipo === "corda")];
    for (const r of ordre) {
      ["actiu", "de", "assolit", "premut", "trencada", "petat", "q", "tensio", "perIman", "calor", "cues", "aigua", "inst"].forEach((k) => delete r[k]);
      E.mon.afegir(r); posaMalla(r);
    }
  }
  const cordesDe = (rec) => E.recs.filter((c) => c.tipo === "corda" && (c.a.rec === rec || c.b.rec === rec || c.vies.includes(rec)));
  /** Recoloca una pieza (y las cuerdas que lleva) tras moverla o girarla. */
  function actualitza(rec) {
    for (const r of [rec, ...cordesDe(rec)]) {
      treuMalla(r); r.inst.quitar();
      E.mon.afegir(r); posaMalla(r);
    }
  }

  /* ---------- Guardar y recuperar montajes ---------- */
  function copia() {
    const idx = new Map(E.recs.filter((r) => r.tipo !== "corda").map((r, k) => [r, k]));
    return JSON.stringify({
      p: E.recs.filter((r) => r.tipo !== "corda" && !r.bloc).map((r) => ({ t: r.tipo, x: Math.round(r.x * 100) / 100, y: Math.round(r.y * 100) / 100, a: r.angulo, m: r.mirall, c: r.color, b: r.bola, e: r.alt ? 1 : undefined })),
      c: E.recs.filter((r) => r.tipo === "corda" && !r.bloc).map((c) => ({ a: [idx.get(c.a.rec), c.a.k], b: [idx.get(c.b.rec), c.b.k], v: c.vies.map((v) => idx.get(v)) })),
    });
  }
  function recupera(txt) {
    const d = JSON.parse(txt);
    E.recs.filter((r) => !r.bloc).forEach((r) => treuMalla(r));
    E.recs = [...E.recs.filter((r) => r.bloc && r.tipo !== "corda"), ...d.p.map((q) => ({ tipo: q.t, x: q.x, y: q.y, angulo: q.a || 0, mirall: q.m, color: q.c, bola: q.b, alt: !!q.e, ...(E.lliure && PP.FINALS.includes(q.t) ? { fi: true } : {}) })), ...E.recs.filter((r) => r.bloc && r.tipo === "corda")];
    const sense = E.recs.filter((r) => r.tipo !== "corda");
    for (const c of d.c) if (sense[c.a[0]] && sense[c.b[0]]) E.recs.push({ tipo: "corda", a: { rec: sense[c.a[0]], k: c.a[1] }, b: { rec: sense[c.b[0]], k: c.b[1] }, vies: c.v.map((v) => sense[v]) });
    E.sel = null;
    refes(); pintaSafates(); pintaEines();
  }
  function recorda() { E.historia.push(copia()); if (E.historia.length > 40) E.historia.shift(); }
  function canviat() {
    if (E.lliure) desa(localStorage, CLAU_LLIURE, copia());
    pintaSafates(); pintaEines();
  }
  function desfes() { if (!E.historia.length || E.jugant) return; recupera(E.historia.pop()); if (E.lliure) desa(localStorage, CLAU_LLIURE, copia()); }

  /* ================= Cargar un reto o el laboratorio ================= */
  function obre(repte) {
    if (E.jugant) atura();
    tancaCorda();
    if (E.recs.length) memoria[E.repte ? E.repte.id : "lliure"] = copia();
    E.recs.forEach(treuMalla);
    if (E.mon) { E.mon.alliberar(); E.mon = null; }
    Object.assign(E, { repte, lliure: !repte, recs: [], sel: null, pista: 0, historia: [], caixa: null, avisat: false });
    vista.zoom = 1; vista.x = vista.y = 0;
    feTauler(repte ? repte.W || TK.W0 : TK.W0, repte ? repte.H || TK.H0 : TK.H0);
    E.mon = PP.crearMon(avisos);
    if (repte) E.recs = PP.munta(E.mon, repte.peces, repte.cordes, { bloc: true });
    E.recs.forEach(posaMalla);
    const g = repte ? memoria[repte.id] : memoria.lliure || llegeix(localStorage, CLAU_LLIURE, null);
    if (g) { try { recupera(g); } catch (e) { refes(); } }
    document.body.dataset.vista = "joc";
    $("portada").hidden = true;
    $("victoria").hidden = true;
    $("titol").textContent = repte ? `${t("niv_" + repte.nivell)} ${repte.num}` : t("lliure");
    $("enunciat").textContent = repte ? PP.text(repte.id).enunciat : t("lliureText");
    $("targeta").dataset.nivell = repte ? repte.nivell : "lliure";
    $("btn-pista").hidden = !repte;
    $("cadena").innerHTML = "";
    pintaSafates(); pintaEines(); enquadra();
    if (repte && !llegeix(sessionStorage, "papallona-ajuda", false)) { desa(sessionStorage, "papallona-ajuda", true); ajuda(); }
  }

  /* ================= Play ================= */
  function juga() {
    if (E.jugant) return;
    audio.activar(); tancaCorda(); tria(null); tancaCaixa();
    E.avisat = false;
    if (E.lliure && !E.recs.some((r) => r.tipo === "salida")) avisa(t("calSortida"), 4500);
    refes();
    E.jugant = true; E.acumulat = 0;
    $("cadena").innerHTML = "";
    document.body.classList.add("jugant");
    pintaEines();
  }
  function atura() {
    E.jugant = false;
    $("victoria").hidden = true;
    document.body.classList.remove("jugant");
    refes(); pintaEines();
  }
  // Piezas que no se enseñan en la cadena: solo sujetan o guían
  const SECUNDARIES = ["corda"];
  function afegeixEslavo(r) {
    if (!E.jugant || SECUNDARIES.includes(r.tipo)) return;
    const c = $("cadena"), img = document.createElement("span");
    img.className = "eslavo" + (r.fi ? " fi" : "");
    img.innerHTML = `<img src="${mini[r.tipo === "salida" ? (mini[r.bola] ? r.bola : "corcho") : r.tipo]}" alt="${TK.nomPieza(r.tipo)}" title="${TK.nomPieza(r.tipo)}">`;
    c.appendChild(img); c.scrollLeft = c.scrollWidth;
  }
  function esclat(r) {
    const g = new T.Group();
    for (let k = 0; k < 9; k++) { const m = new T.Mesh(new T.CircleGeometry(0.06, 5), r.inst.raiz.children[0].material); m.userData.v = { x: Math.cos(k * 0.7) * 3, y: Math.sin(k * 0.7) * 3 }; g.add(m); }
    const q = r.inst.cuerpos[0].translation();
    g.position.set(q.x, q.y, 0.5); g.userData.t = 0; escena.add(g); trossos.push(g);
  }
  const trossos = [];

  /* ================= Bucle ================= */
  let abans = performance.now();
  function bucle(ara) {
    const dt = Math.min(ara - abans, 50) / 1000; abans = ara;
    if (!document.hidden && E.mon && document.body.dataset.vista === "joc") {
      if (E.jugant) { E.acumulat += dt; while (E.acumulat >= PP.PAS) { E.mon.pas(); E.acumulat -= PP.PAS; } }
      for (const r of E.recs) if (r.inst) { r.inst.sync(); if (r.inst.fletxa) r.inst.fletxa.visible = !E.jugant; }
      for (let k = trossos.length - 1; k >= 0; k--) { const g = trossos[k]; g.userData.t += dt; g.children.forEach((m) => { m.userData.v.y -= 9 * dt; m.position.x += m.userData.v.x * dt; m.position.y += m.userData.v.y * dt; m.rotation.z += 8 * dt; }); if (g.userData.t > 1) { escena.remove(g); trossos.splice(k, 1); } }
      halo.visible = !!E.sel && !E.jugant;
      if (halo.visible) { const b = new T.Box3().setFromObject(E.sel.inst.raiz); halo.position.x = (b.min.x + b.max.x) / 2; halo.position.y = (b.min.y + b.max.y) / 2; halo.scale.set(b.max.x - b.min.x + 0.7, b.max.y - b.min.y + 0.7, 1); }
      pintaAnelles(E.jugant ? [] : E.corda ? puntsCorda() : E.pista > 1 ? puntsPista() : []);
      rend.render(escena, camara);
    }
    requestAnimationFrame(bucle);
  }

  /* ================= Cuerda: se toca un enganche, (poleas) y otro enganche ================= */
  function ganxos() {
    const out = [];
    for (const r of E.recs) {
      const d = PP.PECES[r.tipo];
      (d.ganxos || []).forEach((g, k) => out.push({ rec: r, k, ...PP.puntAncora(r, k) }));
      if (d.politja) out.push({ rec: r, politja: true, x: TK.X(r.x), y: TK.Y(r.y) });
    }
    return out;
  }
  function puntsCorda() {
    const c = E.corda;
    return ganxos().filter((g) => (g.politja ? c.a && !c.vies.includes(g.rec) : !c.a || g.rec !== c.a.rec));
  }
  function obreCorda() { if (E.corda) { tancaCorda(); return; } tria(null); E.corda = { a: null, vies: [] }; avisa(t(ganxos().filter((g) => !g.politja).length < 2 ? "cordaFalta" : "corda1"), 6000); pintaSafates(); }
  function tancaCorda() { if (!E.corda) return; E.corda = null; pintaSafates(); }
  function tocaCorda(p) {
    let g = null, dm = 0.16 + 26 / escala() * S;
    for (const q of puntsCorda()) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < dm) { dm = d; g = q; } }
    if (!g) { avisa(t("cordaNo"), 2600); return; }
    audio.clic();
    const c = E.corda;
    if (g.politja) { c.vies.push(g.rec); avisa(t("corda2"), 5000); return; }
    if (!c.a) { c.a = { rec: g.rec, k: g.k }; avisa(t("corda2"), 6000); return; }
    recorda();
    const rec = { tipo: "corda", a: c.a, b: { rec: g.rec, k: g.k }, vies: c.vies };
    E.recs.push(rec); E.mon.afegir(rec); posaMalla(rec);
    tancaCorda(); tria(rec); canviat();
    avisa(t("cordaFeta"), 2600);
  }

  /* ================= Pista ================= */
  function puntsPista() {
    if (!E.repte) return [];
    const posades = E.recs.filter((r) => !r.bloc);
    return (E.repte.solucio.peces || []).filter((s) => !posades.some((r) => r.tipo === s.tipo && Math.hypot(r.x - s.x, r.y - s.y) < 18)).map((s) => ({ x: TK.X(s.x), y: TK.Y(s.y), pista: true }));
  }
  function donaPista() {
    E.pista = (E.pista + 1) % 3;
    if (E.pista) avisa(E.pista === 1 ? PP.text(E.repte.id).pista : t("pista2"), 7000);
    pintaSafates();
  }

  /* ================= Piezas disponibles ================= */
  const queden = (tipo) => { const s = E.repte && E.repte.safata; return s ? (s[tipo] || 0) - E.recs.filter((r) => !r.bloc && r.tipo === tipo).length : Infinity; };
  const necessaries = () => { const n = {}; if (E.pista && E.repte) { (E.repte.solucio.peces || []).forEach((s) => (n[s.tipo] = (n[s.tipo] || 0) + 1)); if ((E.repte.solucio.cordes || []).length) n.corda = E.repte.solucio.cordes.length; } return n; };
  function fitxa(tipo, nec) {
    const q = queden(tipo), n = nec[tipo];
    return `<button class="fitxa${n ? " suggerida" : ""}${tipo === "corda" && E.corda ? " activa" : ""}" data-tipo="${tipo}" ${q <= 0 ? "disabled" : ""}><img src="${mini[tipo]}" alt="" draggable="false"><span>${TK.nomPieza(tipo)}</span>${q !== Infinity ? `<b>${q}</b>` : n ? `<b>×${n}</b>` : ""}</button>`;
  }
  function pintaSafates() {
    const nec = necessaries(), s = E.repte && E.repte.safata, esq = $("caixes-esq"), dre = $("caixes-dre");
    if (s) {
      // Fácil y medio: solo las piezas que hacen falta, a la vista
      const l = Object.keys(s), m = Math.ceil(l.length / 2);
      esq.innerHTML = l.slice(0, m).map((k) => fitxa(k, nec)).join(""); dre.innerHTML = l.slice(m).map((k) => fitxa(k, nec)).join("");
      $("safata").hidden = true;
      return;
    }
    const c = PP.CAIXES.filter((q) => E.lliure || !q.nomesLliure), m = Math.ceil(c.length / 2);
    const caixa = (q) => `<button class="caixa${q.peces.some((p) => nec[p]) ? " suggerida" : ""}" data-caixa="${q.id}" aria-expanded="${E.caixa === q.id}"><span class="caixa-cos"><img src="${mini[q.peces[0]]}" alt="" draggable="false"></span><span class="caixa-nom">${t("caixa_" + q.id)}</span></button>`;
    esq.innerHTML = c.slice(0, m).map(caixa).join(""); dre.innerHTML = c.slice(m).map(caixa).join("");
    const o = c.find((q) => q.id === E.caixa), sf = $("safata");
    sf.hidden = !o;
    if (o) {
      sf.innerHTML = `<h3>${t("caixa_" + o.id)}</h3>${o.peces.map((p) => fitxa(p, nec)).join("")}`;
      const b = document.querySelector(`[data-caixa="${o.id}"]`).getBoundingClientRect(), r = lloc.getBoundingClientRect(), esquerra = c.indexOf(o) < m;
      sf.style.left = esquerra ? b.right - r.left + 12 + "px" : "auto"; sf.style.right = esquerra ? "auto" : r.right - b.left + 12 + "px";
      sf.style.top = Math.max(12, Math.min(r.height - sf.offsetHeight - 12, b.top - r.top + b.height / 2 - sf.offsetHeight / 2)) + "px";
    }
  }
  function tancaCaixa() { if (E.caixa) { E.caixa = null; pintaSafates(); } }

  /* ================= Selección y mandos ================= */
  function tria(rec) { E.sel = rec; pintaEines(); }
  function pintaEines() {
    const d = E.sel && PP.PECES[E.sel.tipo];
    $("btn-play").hidden = E.jugant; $("btn-stop").hidden = !E.jugant;
    $("btn-gir-e").disabled = $("btn-gir-d").disabled = E.jugant || !(d && d.gira === "pas");
    $("btn-treu").disabled = E.jugant || !E.sel;
    $("btn-desfes").disabled = E.jugant || !E.historia.length;
    $("btn-neteja").disabled = E.jugant || !E.recs.some((r) => !r.bloc);
  }
  /** dir: −1 o 1 gira 15°; 0 da la vuelta a la pieza. */
  function gira(dir) {
    const r = E.sel; if (!r || E.jugant) return;
    const a0 = r.angulo, m0 = r.mirall;
    recorda();
    if (dir === 0) r.mirall = !r.mirall; else r.angulo = (r.angulo || 0) + dir * TK.PASO_GIRO;
    actualitza(r);
    if (E.mon.solapa(r)) { r.angulo = a0; r.mirall = m0; actualitza(r); E.historia.pop(); avisa(t("noCap"), 2200); return; }
    audio.clic(); canviat();
  }
  /** Tocar las tijeras las abre o las cierra; tocar una vela la apaga o la enciende. */
  function alterna(r) {
    recorda(); r.alt = !r.alt; actualitza(r);
    if (E.mon.solapa(r)) { r.alt = !r.alt; actualitza(r); E.historia.pop(); avisa(t("noCap"), 2200); return; }
    audio.clic(); canviat();
  }
  function treu(rec) {
    if (!rec || rec.bloc || E.jugant) return;
    recorda();
    for (const r of [...(rec.tipo === "corda" ? [] : cordesDe(rec)), rec]) { if (r.bloc) continue; treuMalla(r); E.mon.treure(r); E.recs.splice(E.recs.indexOf(r), 1); }
    E.sel = null; canviat();
  }

  /* ================= Puntero ================= */
  const raig = new T.Raycaster(), pla = new T.Plane(new T.Vector3(0, 0, 1), -TK.Z);
  function puntMon(e) {
    const r = llenc.getBoundingClientRect(), v = new T.Vector3();
    raig.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camara);
    raig.ray.intersectPlane(pla, v);
    return { x: v.x, y: v.y };
  }
  const escala = () => llenc.getBoundingClientRect().height / (vista.visH / S); // px de pantalla por px de panel
  const aPx = (p) => ({ x: p.x / S + TK.W / 2, y: -p.y / S + TK.H / 2 });
  function pecaA(p, tol) {
    let m = null, dm = tol;
    for (const r of E.recs) {
      if (r.bloc) continue;
      for (const rb of r.inst.cuerpos) for (let k = 0; k < rb.numColliders(); k++) {
        const q = rb.collider(k).projectPoint(p, true);
        let d = !q ? Infinity : q.isInside ? 0 : Math.hypot(q.point.x - p.x, q.point.y - p.y);
        if (r.tipo === "corda") d += 0.05; // antes la pieza que la cuerda que pasa por ella
        if (d < dm) { dm = d; m = r; }
      }
    }
    return m;
  }
  function ajusta(rec, x, y) {
    const d = PP.PECES[rec.tipo], g = d.graella || 10;
    x = Math.max(10, Math.min(TK.W - 10, x)); y = Math.max(10, Math.min(TK.H - 10, y));
    rec.x = g === 20 ? TK.agujero(x) : Math.round(x / g) * g; rec.y = g === 20 ? TK.agujero(y) : Math.round(y / g) * g;
  }
  const dits = new Map();
  let arr = null, pinca = null;
  function novaPeca(tipo, x, y) {
    const rec = { tipo, x, y, angulo: tipo === "liston" || tipo === "canal" ? Math.PI / 12 : 0, mirall: false };
    if (tipo === "globus") rec.color = E.recs.filter((r) => r.tipo === "globus").length % 5;
    if (tipo === "salida") rec.bola = "canica";
    if (E.lliure && PP.FINALS.includes(tipo)) rec.fi = true;
    ajusta(rec, x, y);
    E.recs.push(rec); E.mon.afegir(rec); posaMalla(rec);
    return rec;
  }
  function deixa(rec, nova, antic) {
    let mal = E.mon.solapa(rec);
    if (!mal) { const y = rec.y; E.mon.posa(rec); if (rec.y !== y) actualitza(rec); }
    if (mal) {
      // Busca un hueco muy cerca (el dedo no es tan preciso)
      const x0 = rec.x, y0 = rec.y, g = Math.max(5, PP.PECES[rec.tipo].graella || 5);
      cerca: for (let r = g; r <= 40 && mal; r += g) for (let k = 0; k < 12; k++) {
        ajusta(rec, x0 + r * Math.cos((k * Math.PI) / 6), y0 + r * Math.sin((k * Math.PI) / 6)); actualitza(rec);
        if (!E.mon.solapa(rec)) { mal = false; E.mon.posa(rec); actualitza(rec); break cerca; }
      }
    }
    if (mal) {
      avisa(t("noCap"), 2200);
      if (nova) { treuMalla(rec); E.mon.treure(rec); E.recs.splice(E.recs.indexOf(rec), 1); tria(null); } else { Object.assign(rec, antic); actualitza(rec); }
      return false;
    }
    audio.clic();
    return true;
  }
  const foraLlenc = (e) => { const q = document.elementFromPoint(e.clientX, e.clientY); return !q || q !== llenc; };
  lloc.addEventListener("pointerdown", (e) => {
    const c = e.target.closest("[data-caixa]"), f = e.target.closest(".fitxa");
    if (E.jugant && (c || f)) { avisa(t("primerAtura"), 2600); return; }
    if (c) { audio.activar(); audio.clic(); E.caixa = E.caixa === c.dataset.caixa ? null : c.dataset.caixa; pintaSafates(); return; }
    if (f && !f.disabled) {
      audio.activar();
      const tipo = f.dataset.tipo;
      if (tipo === "corda") { tancaCaixa(); obreCorda(); return; }
      tancaCorda();
      e.preventDefault();
      if (f.hasPointerCapture && f.hasPointerCapture(e.pointerId)) f.releasePointerCapture(e.pointerId);
      arr = { id: e.pointerId, tipo, nova: true, rec: null, x0: e.clientX, y0: e.clientY, copia: copia() };
    }
  });
  llenc.addEventListener("pointerdown", (e) => {
    audio.activar();
    dits.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tancaCaixa();
    if (dits.size === 2) { if (arr && arr.rec && !arr.nova) { Object.assign(arr.rec, arr.antic); actualitza(arr.rec); } arr = null; const [a, b] = [...dits.values()]; pinca = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; }
    const p = puntMon(e);
    if (E.corda) { tocaCorda(p); return; }
    const r = E.jugant ? null : pecaA(p, (14 / escala()) * S + 0.04);
    if (!E.jugant) tria(r);
    if (r && r.tipo !== "corda") { const q = aPx(p); arr = { id: e.pointerId, rec: r, dx: r.x - q.x, dy: r.y - q.y, fletxa: aFletxa(r, q), antic: { x: r.x, y: r.y, angulo: r.angulo }, copia: copia(), x0: e.clientX, y0: e.clientY }; } else arr = r ? null : { id: e.pointerId, vista: true, x: e.clientX, y: e.clientY };
    llenc.setPointerCapture(e.pointerId);
  });
  window.addEventListener("pointermove", (e) => {
    if (dits.has(e.pointerId)) dits.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinca && dits.size === 2) {
      const [a, b] = [...dits.values()], d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, u = vista.visH / llenc.getBoundingClientRect().height;
      fesZoom(d / pinca.d, x, y); vista.x -= (x - pinca.x) * u; vista.y += (y - pinca.y) * u; enquadra();
      pinca = { d, x, y }; return;
    }
    if (!arr || arr.id !== e.pointerId) return;
    if (arr.vista) { const u = vista.visH / llenc.getBoundingClientRect().height; vista.x -= (e.clientX - arr.x) * u; vista.y += (e.clientY - arr.y) * u; arr.x = e.clientX; arr.y = e.clientY; enquadra(); return; }
    if (!arr.mogut && Math.hypot(e.clientX - arr.x0, e.clientY - arr.y0) < 6) return;
    arr.mogut = true;
    const q = aPx(puntMon(e));
    if (arr.nova && !arr.rec) { if (E.caixa) { E.caixa = null; $("safata").hidden = true; } arr.rec = novaPeca(arr.tipo, q.x, q.y); arr.dx = arr.dy = 0; tria(arr.rec); return; }
    const x = arr.rec.x, y = arr.rec.y;
    ajusta(arr.rec, q.x + arr.dx, q.y + arr.dy);
    if (x !== arr.rec.x || y !== arr.rec.y) actualitza(arr.rec);
  });
  function amunt(e) {
    dits.delete(e.pointerId);
    if (dits.size < 2) pinca = null;
    if (!arr || arr.id !== e.pointerId) return;
    const a = arr; arr = null;
    if (a.vista) return;
    if (a.nova && !a.rec) { // un toque sin arrastrar: la pieza sale en el centro del panel
      const g = aPx({ x: vista.x, y: vista.y });
      for (let r = 0; r <= 420; r += 60) for (let k = 0; k < (r ? 10 : 1); k++) {
        const rec = novaPeca(a.tipo, g.x + r * Math.cos(k * 0.628), g.y + r * 0.7 * Math.sin(k * 0.628));
        if (!E.mon.solapa(rec)) { E.mon.posa(rec); actualitza(rec); E.historia.push(a.copia); tancaCaixa(); tria(rec); audio.clic(); canviat(); return; }
        treuMalla(rec); E.mon.treure(rec); E.recs.splice(E.recs.indexOf(rec), 1);
      }
      return;
    }
    if (!a.mogut && e.type === "pointerup" && a.rec && !a.nova && E.sel === a.rec && PP.PECES[a.rec.tipo].alterna) { alterna(a.rec); return; }
    if (!a.mogut) { if (a.fletxa && e.type === "pointerup" && E.sel === a.rec) gira(0); return; }
    if (a.nova && (foraLlenc(e) || e.type === "pointercancel")) { treuMalla(a.rec); E.mon.treure(a.rec); E.recs.splice(E.recs.indexOf(a.rec), 1); tria(null); canviat(); return; }
    if (!a.nova && foraLlenc(e) && document.elementFromPoint(e.clientX, e.clientY)?.closest(".caixes")) { Object.assign(a.rec, a.antic); actualitza(a.rec); treu(a.rec); return; } // devolverla a las cajas
    if (deixa(a.rec, a.nova, a.antic)) E.historia.push(a.copia);
    canviat();
  }
  window.addEventListener("pointerup", amunt);
  window.addEventListener("pointercancel", amunt);
  llenc.addEventListener("wheel", (e) => { e.preventDefault(); fesZoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); }, { passive: false });

  /* ================= Avisos, ayuda y final ================= */
  let rellotge = 0;
  function avisa(text, ms = 3000) { const a = $("avis"); a.textContent = text; a.hidden = false; clearTimeout(rellotge); rellotge = setTimeout(() => (a.hidden = true), ms); }
  function ajuda() {
    const d = $("ajuda");
    d.innerHTML = `<div class="full"><h2>${t("ajudaTitol")}</h2><ol>${[1, 2, 3, 4].map((k) => `<li>${t("ajuda" + k)}</li>`).join("")}</ol><button class="boto gran" data-tanca>${t("entesos")}</button></div>`;
    d.hidden = false;
  }
  const PAPALLONA = (c) => `<svg class="papa" style="--c:${c}" viewBox="0 0 40 32" aria-hidden="true"><g class="ala"><path d="M20 15C14 2 2 0 2 9c0 7 8 9 18 7z"/><path d="M20 16C10 17 5 22 8 28c4 5 11-2 12-11z"/></g><g class="ala dre"><path d="M20 15C26 2 38 0 38 9c0 7-8 9-18 7z"/><path d="M20 16c10 1 15 6 12 12-4 5-11-2-12-11z"/></g><path d="M20 9v14" stroke="#3f2c1d" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  function victoria() {
    if (!E.mon || !E.mon.superat || !E.jugant) return;
    const r = E.repte, tx = PP.text(r.id);
    if (!fets.includes(r.id)) { fets.push(r.id); desa(sessionStorage, CLAU_FETS, fets); }
    const cad = E.mon.cadena.filter((q) => !SECUNDARIES.includes(q.tipo)), cols = ["#e2483d", "#2f7fd8", "#f5a524", "#3aa55b", "#b04fc4", "#17a2b8"];
    const seg = PP.REPTES.findIndex((q) => q === r) + 1, hiHaSeg = PP.REPTES[seg] && PP.REPTES[seg].nivell === r.nivell;
    $("victoria").innerHTML = `<div class="vol">${cols.map((c, k) => `<i style="--k:${k}">${PAPALLONA(c)}</i>`).join("")}</div><div class="full"><h2>${t("fet")}</h2><p class="fita">${t("cadenaDe", { n: cad.length })}</p>
      <div class="cadena-fi">${cad.map((q) => `<span class="eslavo${q.fi ? " fi" : ""}"><img src="${mini[q.tipo === "salida" ? (mini[q.bola] ? q.bola : "corcho") : q.tipo]}" alt="${TK.nomPieza(q.tipo)}"></span>`).join('<b aria-hidden="true">›</b>')}</div>
      <p class="perque"><strong>${t("perque")}</strong> ${tx.ciencia}</p>
      <div class="botons"><button class="boto" data-repeteix>${t("repeteix")}</button>${hiHaSeg ? `<button class="boto gran" data-seguent="${seg}">${t("seguent")}</button>` : `<button class="boto gran" data-portada>${t("altres")}</button>`}</div></div>`;
    $("victoria").hidden = false;
  }

  /* ================= Portada de la sección ================= */
  const NIVELLS = [["facil", "#2f9a52", "#dff2e4"], ["mitja", "#d9771c", "#fde8cf"], ["dificil", "#c23a4e", "#f9dde1"]];
  function portada() {
    if (E.jugant) atura();
    tancaCorda(); tancaCaixa();
    document.body.dataset.vista = "portada";
    $("victoria").hidden = true; $("ajuda").hidden = true;
    const p = $("portada");
    p.innerHTML = `<div class="dalt"><button class="rodo" data-surt aria-label="${t("torna")}" title="${t("torna")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Tinker Pad</span></button><button class="rodo" data-so aria-pressed="${audio.silenciat()}" aria-label="${t("so")}">${TK.iconoSo(audio.silenciat())}</button></div>
      <header>${PAPALLONA("#f08a24")}<h1>${t("titol")}</h1>${PAPALLONA("#2f7fd8")}<p>${t("lema")}</p></header>
      <div class="nivells">${NIVELLS.map(([id, c, f]) => `<section style="--c:${c};--f:${f}"><h2>${t("niv_" + id)}</h2><p>${t("desc_" + id)}</p><ol>${PP.REPTES.filter((r) => r.nivell === id).map((r) => `<li><button data-repte="${PP.REPTES.indexOf(r)}" class="${fets.includes(r.id) ? "fet" : ""}"><b>${r.num}</b><span>${PP.text(r.id).nom}</span></button></li>`).join("")}</ol></section>`).join("")}</div>
      <button class="lab" data-lliure><img src="${mini.ventilador}" alt=""><img src="${mini.globus}" alt=""><span>${t("lliure")}<small>${t("lliureSub")}</small></span><img src="${mini.catapulta}" alt=""><img src="${mini.cotxeIman}" alt=""></button>`;
    p.hidden = false;
  }
  function surt() {
    if (dins) { try { window.parent.postMessage("papallona-surt", "*"); return; } catch (e) { /* sigue */ } }
    location.href = "index.html";
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled || b.classList.contains("fitxa") || b.dataset.caixa) return;
    audio.activar();
    const d = b.dataset;
    if (d.so !== undefined) { audio.alternar(); document.querySelectorAll("[data-so]").forEach((q) => { q.innerHTML = TK.iconoSo(audio.silenciat()); q.setAttribute("aria-pressed", audio.silenciat()); }); return; }
    audio.clic();
    if (d.repte !== undefined) obre(PP.REPTES[+d.repte]);
    else if (d.lliure !== undefined) obre(null);
    else if (d.seguent !== undefined) obre(PP.REPTES[+d.seguent]);
    else if (d.portada !== undefined) portada();
    else if (d.repeteix !== undefined) atura();
    else if (d.surt !== undefined) surt();
    else if (d.tanca !== undefined) $("ajuda").hidden = true;
    else if (d.zoom) { if (d.zoom === "tot") { vista.zoom = 1; vista.x = vista.y = 0; enquadra(); } else fesZoom(d.zoom === "mes" ? 1.35 : 1 / 1.35); } else ({ "btn-play": juga, "btn-stop": atura, "btn-gir-e": () => gira(-1), "btn-gir-d": () => gira(1), "btn-treu": () => treu(E.sel), "btn-desfes": desfes, "btn-pista": donaPista, "btn-ajuda": ajuda, "btn-neteja": neteja })[b.id]?.();
  });
  let confirma = 0;
  function neteja() {
    const b = $("btn-neteja");
    if (performance.now() - confirma > 3500) { confirma = performance.now(); b.classList.add("confirma"); avisa(t("netejaSegur"), 3500); setTimeout(() => b.classList.remove("confirma"), 3500); return; }
    confirma = 0; b.classList.remove("confirma"); recorda(); tancaCorda();
    const h = E.historia; recupera('{"p":[],"c":[]}'); E.historia = h; canviat();
  }

  /* ================= Para probar los retos (sin interfaz) ================= */
  PP.prova = function (repte, sol, { max = 3600, extra } = {}) {
    const W = TK.W, H = TK.H; TK.W = repte.W || TK.W0; TK.H = repte.H || TK.H0;
    const mon = PP.crearMon({}), recs = PP.munta(mon, repte.peces, repte.cordes, { bloc: true });
    const meus = sol ? PP.munta(mon, sol.peces || [], sol.cordes || [], {}, recs) : [];
    if (extra) extra(mon, recs);
    const solapes = [...recs, ...meus].filter((r) => r.tipo !== "corda").map((r) => [r, mon.solapa(r)]).filter(([, o]) => o).map(([r, o]) => `${r.tipo}@${Math.round(r.x)},${Math.round(r.y)}×${o.tipo || "marc"}`);
    // Mundo nuevo, igual que al pulsar Play
    const tots = [...recs, ...meus]; mon.alliberar(); tots.forEach((r) => delete r.inst);
    const m2 = PP.crearMon({}); m2.regles = repte;
    [...tots.filter((r) => r.tipo !== "corda"), ...tots.filter((r) => r.tipo === "corda")].forEach((r) => m2.afegir(r));
    let pas = -1; const posicions = [];
    for (let i = 0; i < max; i++) { m2.pas(); if (extra && extra.cada && i % extra.cada === 0) posicions.push(extra.mira(m2, i)); if (m2.superat) { pas = i; break; } }
    const out = { pas, solapes, cadena: m2.cadena.map((r) => r.id || r.tipo), assolits: m2.recs.filter((r) => r.fi && r.assolit).map((r) => r.id || r.tipo), falta: m2.pendents().map((r) => r.id || r.tipo), posicions, tocats: !!m2.tocats };
    m2.alliberar(); TK.W = W; TK.H = H;
    return out;
  };
  Object.assign(PP, { E, obre, juga, atura, portada, recupera, copia, mini, novaPeca, tocaCorda, obreCorda, aPantalla(x, y) { const v = new T.Vector3(TK.X(x), TK.Y(y), TK.Z).project(camara), r = llenc.getBoundingClientRect(); return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height }; } });

  $("carregant").hidden = true;
  document.querySelectorAll("[data-so]").forEach((q) => { q.innerHTML = TK.iconoSo(audio.silenciat()); });
  portada();
  requestAnimationFrame(bucle);
  PP.llest = true;
})();
