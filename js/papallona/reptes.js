/* =====================================================================
   papallona/reptes.js — Los 21 retos del Efecto Mariposa (7 por nivel).

   Cada reto es una máquina a medio montar con una finalidad clara.
     nivell    "facil" | "mitja" | "dificil"
     W, H      medida del panel en px (si no, 1360 x 800)
     peces     piezas ya montadas: {tipo, x, y, g (grados), mirall, id, ...}
                 fi: true    es un objetivo; amb: tipo o id que tiene que llegar
                 cal: true   obligatoria: tiene que activarse en la cadena
                 aire: true  no se posa al cargar (cuelga de una cuerda o flota)
     cordes    [{a: [id, enganche], b: [id, enganche], vies: [ids de poleas]}]
     safata    piezas que se dan {tipo: cantidad}; sin safata, todas sin límite
     solucio   una solución comprobada {peces, cordes}
     senseTocar  true: los coches con imán no pueden tocarse
     exigeix     tipos de pieza por los que tiene que pasar la cadena ("iman" = empujón magnético)
     participa   tipos de pieza que tienen que activarse, aunque no sean el único camino

   Comprobado con PP.prova: con la solución se supera; sin montar nada, no;
   quitando cualquier pieza de la solución, tampoco; y dejando caer piezas
   encima de los objetivos, tampoco (fisica.js: cadena causal).
   ===================================================================== */
(function () {
  PP.FINALS = ["llum", "campana", "meta", "bandera"];
  PP.text = (id) => { const d = TK.TEXTOS[TK.idioma] || TK.TEXTOS.ca; return (d.reptes || {})[id] || (TK.TEXTOS.ca.reptes || {})[id] || { nom: id, enunciat: id, pista: id, ciencia: id }; };

  /** Añade piezas y cuerdas a un mundo. `comuns`: piezas previas a las que también se puede atar. */
  PP.munta = function (mon, peces, cordes = [], marca = {}, comuns = []) {
    const recs = [];
    for (const q of peces || []) {
      const { g, aire, ...resta } = q, rec = { ...resta, angulo: ((g || 0) * Math.PI) / 180, ...marca };
      mon.afegir(rec);
      if (!aire) { const y = rec.y; mon.posa(rec); if (rec.y !== y) { rec.inst.quitar(); mon.afegir(rec); } }
      recs.push(rec);
    }
    const de = (id) => [...recs, ...comuns].find((r) => r.id === id);
    for (const c of cordes || []) {
      const rec = { tipo: "corda", a: { rec: de(c.a[0]), k: c.a[1] }, b: { rec: de(c.b[0]), k: c.b[1] }, vies: (c.vies || []).map(de), ...marca };
      mon.afegir(rec); recs.push(rec);
    }
    return recs;
  };

  const fila = (n, x, y, d = 46) => Array.from({ length: n }, (_, k) => ({ tipo: "domino", x: x + k * d, y }));
  const PETIT = { W: 1040, H: 620 };

  PP.REPTES = [
    /* ---------- FÁCIL ---------- */
    { id: "llumNit", nivell: "facil", ...PETIT, safata: { domino: 3 },
      peces: [{ tipo: "salida", x: 130, y: 190, bola: "canica" }, { tipo: "liston", x: 330, y: 290 }, { tipo: "liston", x: 570, y: 290 },
        ...fila(2, 330, 246), ...fila(3, 560, 246).map((q, k) => ({ ...q, id: "d" + k, cal: true })), { tipo: "llum", x: 740, y: 288, fi: true }],
      solucio: { peces: fila(3, 422, 246) } },
    { id: "cotxesImant", nivell: "facil", senseTocar: true, exigeix: ["iman"], ...PETIT, safata: { cotxeIman: 1 },
      peces: [{ tipo: "salida", x: 130, y: 90, bola: "bolaAcer" }, { tipo: "canal", x: 270, y: 190, g: 30 }, { tipo: "liston", x: 480, y: 290 }, { tipo: "liston", x: 720, y: 290 },
        { tipo: "cotxeIman", x: 440, y: 250, id: "a", cal: true }, { tipo: "pelota", x: 746, y: 250, id: "p" }, { tipo: "meta", x: 920, y: 560, fi: true, amb: "pelota" }],
      solucio: { peces: [{ tipo: "cotxeIman", x: 640, y: 250, mirall: true }] } },
    { id: "cistellaVola", nivell: "facil", ...PETIT, safata: { cotxeAgulla: 1 },
      peces: [{ tipo: "salida", x: 130, y: 120, bola: "bolaAcer" }, { tipo: "canal", x: 340, y: 215, g: 30 }, { tipo: "liston", x: 570, y: 291 },
        { tipo: "liston", x: 750, y: 190 }, { tipo: "globus", x: 750, y: 228, id: "g", cal: true, aire: true, color: 0 }, { tipo: "cistella", x: 750, y: 420, id: "c", aire: true }, { tipo: "corcho", x: 750, y: 415 }, { tipo: "llum", x: 750, y: 580, fi: true }],
      cordes: [{ a: ["g", 0], b: ["c", 0] }],
      solucio: { peces: [{ tipo: "cotxeAgulla", x: 540, y: 254 }] } },
    { id: "ventilador", nivell: "facil", exigeix: ["ventilador"], ...PETIT, safata: { ventilador: 1 },
      peces: [{ tipo: "salida", x: 130, y: 130, bola: "canica" }, { tipo: "motor", x: 350, y: 330, cal: true }, { tipo: "liston", x: 680, y: 380 }, { tipo: "pelota", x: 600, y: 340 }, { tipo: "meta", x: 900, y: 560, fi: true, amb: "pelota" }],
      solucio: { peces: [{ tipo: "ventilador", x: 430, y: 330 }] } },
    { id: "bandera", nivell: "facil", ...PETIT, safata: { politja: 1, corda: 1 },
      peces: [{ tipo: "salida", x: 130, y: 130, bola: "canica" }, { tipo: "cistella", x: 290, y: 260, id: "c", aire: true }, { tipo: "politja", x: 316, y: 50, id: "p1" }, { tipo: "bandera", x: 700, y: 540, id: "b", fi: true }],
      solucio: { peces: [{ tipo: "politja", x: 674, y: 50, id: "p2" }], cordes: [{ a: ["c", 0], b: ["b", 0], vies: ["p1", "p2"] }] } },
    { id: "cordaCrema", nivell: "facil", ...PETIT, exigeix: ["cotxeEspelma"], safata: { cotxeEspelma: 1 },
      peces: [{ tipo: "salida", x: 130, y: 90, bola: "bolaAcer" }, { tipo: "canal", x: 270, y: 190, g: 30 }, { tipo: "liston", x: 480, y: 290 }, { tipo: "liston", x: 720, y: 290 },
        { tipo: "ganxo", x: 540, y: 190, id: "g" }, { tipo: "politja", x: 880, y: 226, id: "p" }, { tipo: "cistella", x: 906, y: 420, id: "c", aire: true }, { tipo: "llum", x: 906, y: 590, fi: true }],
      cordes: [{ a: ["g", 0], b: ["c", 0], vies: ["p"] }],
      solucio: { peces: [{ tipo: "cotxeEspelma", x: 440, y: 250 }] } },
    { id: "tris", nivell: "facil", ...PETIT, exigeix: ["tisores"], safata: { tisores: 1 },
      peces: [{ tipo: "salida", x: 130, y: 110, bola: "bolaAcer" }, { tipo: "ganxo", x: 410, y: 60, id: "g" }, { tipo: "cistella", x: 410, y: 440, id: "c", aire: true }, { tipo: "llum", x: 410, y: 590, fi: true }],
      cordes: [{ a: ["g", 0], b: ["c", 0] }],
      solucio: { peces: [{ tipo: "tisores", x: 350, y: 300 }] } },

    /* ---------- MEDIO ---------- */
    { id: "catapulta", nivell: "mitja", exigeix: ["catapulta"], safata: { liston: 1, catapulta: 1, pelota: 1 },
      peces: [{ tipo: "salida", x: 130, y: 90, bola: "bolaAcer" }, { tipo: "liston", x: 330, y: 170 }, { tipo: "liston", x: 925, y: 660, g: 22 }, { tipo: "liston", x: 1236, y: 660, g: -22 },
        { tipo: "meta", x: 1080, y: 754, fi: true, amb: "pelota" }],
      solucio: { peces: [{ tipo: "liston", x: 570, y: 170 }, { tipo: "catapulta", x: 780, y: 560 }, { tipo: "pelota", x: 650, y: 540 }] } },
    { id: "senseTocar", nivell: "mitja", senseTocar: true, exigeix: ["iman"], safata: { canal: 1, cotxeIman: 1, domino: 2 },
      peces: [{ tipo: "salida", x: 130, y: 190, bola: "bolaAcer" }, { tipo: "liston", x: 480, y: 390 }, { tipo: "liston", x: 720, y: 390 }, { tipo: "liston", x: 960, y: 390 },
        { tipo: "cotxeIman", x: 440, y: 350, id: "a", cal: true }, ...fila(6, 812, 346).map((q, k) => ({ ...q, id: "d" + k, cal: true })), { tipo: "llum", x: 1130, y: 388, fi: true }],
      solucio: { peces: [{ tipo: "canal", x: 270, y: 290, g: 30 }, { tipo: "cotxeIman", x: 640, y: 350, mirall: true }, ...fila(2, 720, 346)] } },
    { id: "ventAgulla", nivell: "mitja", exigeix: ["ventilador"], safata: { engranaje100: 2, ventilador: 1 },
      peces: [{ tipo: "salida", x: 130, y: 130, bola: "canica" }, { tipo: "motor", x: 350, y: 330, cal: true }, { tipo: "liston", x: 800, y: 290 }, { tipo: "liston", x: 1040, y: 290 },
        { tipo: "globus", x: 770, y: 328, id: "g", cal: true, aire: true, color: 1 }, { tipo: "agulla", x: 1110, y: 330, g: -90 }, { tipo: "cistella", x: 770, y: 520, id: "c", aire: true }, { tipo: "corcho", x: 770, y: 515 }, { tipo: "llum", x: 1040, y: 760, fi: true }],
      cordes: [{ a: ["g", 0], b: ["c", 0] }],
      solucio: { peces: [{ tipo: "engranaje100", x: 430, y: 330 }, { tipo: "engranaje100", x: 510, y: 330 }, { tipo: "ventilador", x: 590, y: 330 }] } },
    { id: "ascensor", nivell: "mitja", exigeix: ["cistella", "ventilador"], safata: { politja: 1, corda: 1, ventilador: 1 },
      peces: [{ tipo: "salida", x: 330, y: 130, bola: "bolaAcer" }, { tipo: "politja", x: 480, y: 50, id: "p1" }, { tipo: "cistella", x: 506, y: 260, id: "c", aire: true }, { tipo: "cistella", x: 154, y: 760, id: "k" }, { tipo: "canica", x: 154, y: 770 },
        { tipo: "motor", x: 590, y: 530, cal: true }, { tipo: "liston", x: 920, y: 570 }, { tipo: "pelota", x: 840, y: 530 }, { tipo: "meta", x: 1150, y: 750, fi: true, amb: "pelota" }],
      solucio: { peces: [{ tipo: "politja", x: 180, y: 50, id: "p2" }, { tipo: "ventilador", x: 670, y: 530 }], cordes: [{ a: ["c", 0], b: ["k", 0], vies: ["p1", "p2"] }] } },
    { id: "pendol", nivell: "mitja", participa: ["pendulo"], safata: { pendulo: 1, politja: 2, corda: 1 },
      peces: [{ tipo: "salida", x: 130, y: 90, bola: "bolaAcer" }, { tipo: "canal", x: 300, y: 185, g: 30 }, { tipo: "liston", x: 650, y: 300 }, { tipo: "pelota", x: 556, y: 260 },
        { tipo: "bloque", x: 900, y: 330, g: 90 }, { tipo: "cistella", x: 836, y: 420, id: "c", aire: true, cal: true }, { tipo: "bandera", x: 1200, y: 700, id: "b", fi: true }],
      solucio: { peces: [{ tipo: "pendulo", x: 480, y: 100 }, { tipo: "politja", x: 862, y: 50, id: "p1" }, { tipo: "politja", x: 1174, y: 50, id: "p2" }], cordes: [{ a: ["c", 0], b: ["b", 0], vies: ["p1", "p2"] }] } },
    { id: "desglac", nivell: "mitja", exigeix: ["galleda", "aigua"], participa: ["espelma"], safata: { espelma: 1, galleda: 1, corda: 1 },
      peces: [{ tipo: "salida", x: 130, y: 190, bola: "bolaAcer" }, { tipo: "liston", x: 330, y: 290 }, { tipo: "liston", x: 570, y: 290 }, { tipo: "gel", x: 420, y: 258 }, { tipo: "canal", x: 780, y: 400, g: 15 },
        { tipo: "politja", x: 976, y: 50, id: "p1" }, { tipo: "politja", x: 1214, y: 50, id: "p2" }, { tipo: "bandera", x: 1240, y: 700, id: "b", fi: true }],
      solucio: { peces: [{ tipo: "espelma", x: 720, y: 290 }, { tipo: "galleda", x: 950, y: 480, id: "gl", aire: true }], cordes: [{ a: ["gl", 0], b: ["b", 0], vies: ["p1", "p2"] }] } },
    { id: "ullTisores", nivell: "mitja", exigeix: ["tisores", "ventilador"], safata: { tisores: 1, corda: 1, ventilador: 1 },
      peces: [{ tipo: "salida", x: 130, y: 90, bola: "bolaAcer" }, { tipo: "cistella", x: 337, y: 520, id: "c", aire: true }, { tipo: "ganxo", x: 430, y: 60, id: "g" }, { tipo: "pesa", x: 430, y: 380, id: "w", aire: true },
        { tipo: "motor", x: 520, y: 600, cal: true }, { tipo: "liston", x: 850, y: 640 }, { tipo: "pelota", x: 770, y: 600 }, { tipo: "meta", x: 1060, y: 750, fi: true, amb: "pelota" }],
      cordes: [{ a: ["g", 0], b: ["w", 0] }],
      solucio: { peces: [{ tipo: "tisores", x: 400, y: 220, id: "t" }, { tipo: "ventilador", x: 600, y: 600 }], cordes: [{ a: ["t", 0], b: ["c", 0] }] } },

    /* ---------- DIFÍCIL: todas las piezas a la vista ---------- */
    { id: "granSalt", nivell: "dificil", exigeix: ["catapulta", "ventilador"],
      peces: [{ tipo: "salida", x: 130, y: 90, bola: "bolaAcer" }, { tipo: "liston", x: 330, y: 170 }, { tipo: "bloque", x: 716, y: 612, g: 22 }, { tipo: "liston", x: 996, y: 600, g: -22 },
        { tipo: "motor", x: 930, y: 710, cal: true }, { tipo: "bloque", x: 1170, y: 765 }, { tipo: "corcho", x: 1120, y: 720 }, { tipo: "campana", x: 1205, y: 706, fi: true, amb: "corcho" }],
      solucio: { peces: [{ tipo: "catapulta", x: 530, y: 500 }, { tipo: "pelota", x: 400, y: 480 }, { tipo: "ventilador", x: 1010, y: 710 }] } },
    { id: "dosFinals", nivell: "dificil",
      peces: [{ tipo: "salida", x: 130, y: 130, bola: "bolaAcer" }, { tipo: "politja", x: 332, y: 50, id: "p1" }, { tipo: "cistella", x: 306, y: 260, id: "c", aire: true }, { tipo: "motor", x: 396, y: 525, cal: true },
        { tipo: "liston", x: 740, y: 570 }, { tipo: "meta", x: 970, y: 750, fi: true, amb: "pelota" }, { tipo: "bandera", x: 1266, y: 700, id: "b", fi: true }],
      solucio: { peces: [{ tipo: "politja", x: 1240, y: 50, id: "p2" }, { tipo: "ventilador", x: 476, y: 525 }, { tipo: "pelota", x: 660, y: 530 }], cordes: [{ a: ["c", 0], b: ["b", 0], vies: ["p1", "p2"] }] } },
    { id: "imantGlobus", nivell: "dificil", senseTocar: true, exigeix: ["iman"],
      peces: [{ tipo: "salida", x: 100, y: 90, bola: "bolaAcer" }, { tipo: "canal", x: 240, y: 190, g: 30 }, { tipo: "liston", x: 450, y: 290 }, { tipo: "liston", x: 690, y: 290 }, { tipo: "cotxeIman", x: 410, y: 250, id: "a", cal: true },
        { tipo: "liston", x: 865, y: 190 }, { tipo: "globus", x: 865, y: 227, id: "g", cal: true, aire: true, color: 3 }, { tipo: "cistella", x: 865, y: 420, id: "c", aire: true }, { tipo: "corcho", x: 865, y: 415 },
        { tipo: "motor", x: 955, y: 690, cal: true }, { tipo: "bloque", x: 1190, y: 745 }, { tipo: "pelota", x: 1138, y: 700 }, { tipo: "campana", x: 1205, y: 686, fi: true, amb: "pelota" }],
      cordes: [{ a: ["g", 0], b: ["c", 0] }],
      solucio: { peces: [{ tipo: "cotxeIman", x: 600, y: 250, mirall: true }, { tipo: "cotxeAgulla", x: 740, y: 250 }, { tipo: "ventilador", x: 1035, y: 690 }] } },
    { id: "dobleVent", nivell: "dificil", exigeix: ["ventilador", "ventilador"],
      peces: [{ tipo: "salida", x: 130, y: 130, bola: "canica" }, { tipo: "motor", x: 350, y: 330, cal: true }, { tipo: "liston", x: 800, y: 380 }, { tipo: "pelota", x: 730, y: 340, id: "p" },
        { tipo: "motor", x: 1090, y: 550, id: "m2", cal: true }, { tipo: "liston", x: 870, y: 675 }, { tipo: "corcho", x: 930, y: 640 }, { tipo: "meta", x: 685, y: 754, fi: true, amb: "corcho" }],
      solucio: { peces: [{ tipo: "engranaje100", x: 430, y: 330 }, { tipo: "engranaje100", x: 510, y: 330 }, { tipo: "ventilador", x: 590, y: 330 }, { tipo: "ventilador", x: 1090, y: 630, g: 180 }] } },
    { id: "granPapallona", nivell: "dificil",
      peces: [{ tipo: "salida", x: 130, y: 90, bola: "canica" }, { tipo: "liston", x: 330, y: 190 }, { tipo: "liston", x: 570, y: 190 }, ...fila(2, 330, 146), ...fila(3, 560, 146).map((q, k) => ({ ...q, id: "d" + k })), { tipo: "domino", x: 682, y: 146, id: "darrer", cal: true },
        { tipo: "motor", x: 865, y: 350, cal: true }, { tipo: "liston", x: 1145, y: 310 }, { tipo: "globus", x: 1075, y: 350, id: "g", cal: true, aire: true, color: 4 }, { tipo: "cistella", x: 1075, y: 550, id: "c", aire: true }, { tipo: "corcho", x: 1075, y: 545 },
        { tipo: "llum", x: 1230, y: 770, fi: true }],
      cordes: [{ a: ["g", 0], b: ["c", 0] }],
      solucio: { peces: [...fila(3, 422, 146), { tipo: "ventilador", x: 945, y: 350 }, { tipo: "agulla", x: 1250, y: 350, g: -90 }] } },
    { id: "tempesta", nivell: "dificil", exigeix: ["ventilador", "aigua"], participa: ["espelma"],
      peces: [{ tipo: "salida", x: 130, y: 90, bola: "bolaAcer" }, { tipo: "liston", x: 330, y: 190 }, { tipo: "liston", x: 570, y: 190 }, { tipo: "gel", x: 420, y: 158 }, { tipo: "canal", x: 780, y: 300, g: 15 },
        { tipo: "politja", x: 976, y: 50, id: "p1" }, { tipo: "politja", x: 1264, y: 50, id: "p2" }, { tipo: "cistella", x: 1290, y: 770, id: "k" }, { tipo: "canica", x: 1290, y: 760 },
        { tipo: "motor", x: 1040, y: 640, cal: true }, { tipo: "bloque", x: 740, y: 780 }, { tipo: "pelota", x: 792, y: 735 }, { tipo: "campana", x: 725, y: 721, fi: true, amb: "pelota" }],
      solucio: { peces: [{ tipo: "espelma", x: 720, y: 190 }, { tipo: "galleda", x: 950, y: 380, id: "gl", aire: true }, { tipo: "ventilador", x: 1040, y: 720, g: 180 }], cordes: [{ a: ["gl", 0], b: ["k", 0], vies: ["p1", "p2"] }] } },
    { id: "granVol", nivell: "dificil", exigeix: ["globus", "tisores"], participa: ["cotxeEspelma"],
      peces: [{ tipo: "salida", x: 130, y: 90, bola: "bolaAcer" }, { tipo: "canal", x: 270, y: 190, g: 30 }, { tipo: "liston", x: 480, y: 290 }, { tipo: "liston", x: 720, y: 290 },
        { tipo: "ganxo", x: 540, y: 190, id: "g" }, { tipo: "politja", x: 880, y: 226, id: "p" }, { tipo: "pesa", x: 906, y: 400, id: "w", aire: true },
        { tipo: "ganxo", x: 1000, y: 700, id: "g2" }, { tipo: "globus", x: 1000, y: 490, id: "gb", aire: true, color: 0 }, { tipo: "bandera", x: 1200, y: 740, id: "b", fi: true }],
      cordes: [{ a: ["g", 0], b: ["w", 0], vies: ["p"] }, { a: ["g2", 0], b: ["gb", 0] }],
      solucio: { peces: [{ tipo: "cotxeEspelma", x: 440, y: 250 }, { tipo: "tisores", x: 960, y: 590 }], cordes: [{ a: ["gb", 0], b: ["b", 0] }] } },
  ];
  const n = {};
  PP.REPTES.forEach((r) => { n[r.nivell] = (n[r.nivell] || 0) + 1; r.num = n[r.nivell]; });
})();
