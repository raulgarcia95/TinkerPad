/*
 * sorpresa.js — Easter egg de Tinker Pad: «la màquina secreta».
 *
 * En el logotipo de la portada hay tres bolas: la canica (punto de la i), la
 * bola de corcho (a) y la pelota de goma (d). Si se tocan en ese orden
 * (vidrio, corcho, goma) sin pararse más de 4 segundos entre una y otra, el
 * engranaje de la P se pone a girar y de la pelota de goma salen decenas de
 * pelotas saltarinas que rebotan por toda la pantalla. Cada material rebota
 * como en el juego: la goma salta muchísimo, el vidrio menos y el corcho
 * casi nada. Si se toca una pelota, da un salto. A los 12 segundos se abre
 * el suelo y todas caen fuera.
 */
(function () {
  "use strict";
  const ORDRE = ["canica", "corcho", "pelota"];
  const ESPERA = 4000;   // ms como mucho entre un toque y el siguiente
  const DURADA = 12000;  // ms que dura la fiesta de pelotas
  let pas = 0, ultim = 0, actiu = false;

  // Material de cada bola: rebote y colores (como en el juego)
  const MAT = {
    pelota: { e: 0.9, r: [14, 32], colors: ["#e2483d", "#f08a24", "#ffc531", "#2f9a52", "#2f7fd8", "#8a4fd8", "#e2489a"] },
    canica: { e: 0.72, r: [10, 15], colors: ["#9fd3f2", "#a8e6c1", "#f6c3e0"] },
    corcho: { e: 0.45, r: [15, 24], colors: ["#c99560"] },
  };

  /** Un toque en una de las bolas del logotipo. */
  function toc(tipo, el) {
    const ara = performance.now();
    if (actiu) return;
    if (tipo === ORDRE[pas] && (pas === 0 || ara - ultim < ESPERA)) pas++;
    else pas = tipo === ORDRE[0] ? 1 : 0;
    ultim = ara;
    // La bola tocada da un saltito (también si el orden no es el bueno: así no se nota el secreto)
    if (el) { el.classList.remove("pt-saltet"); void el.getBBox(); el.classList.add("pt-saltet"); }
    if (TK.audio) { TK.audio.activar && TK.audio.activar(); TK.audio.toc && TK.audio.toc(0.8 + pas * 0.4); }
    if (pas === ORDRE.length) { pas = 0; llancar(el); }
  }

  /** ¡Pelotas saltarinas por toda la pantalla! */
  function llancar(origen) {
    actiu = true;
    const reduir = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const N = reduir ? 14 : 46;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cv = document.createElement("canvas");
    cv.className = "pt-sorpresa";
    document.body.appendChild(cv);
    const g = cv.getContext("2d");
    let W = 0, H = 0;
    const mida = () => { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
    mida();
    addEventListener("resize", mida);

    // Salen de la pelota de goma del logotipo
    const r0 = origen && origen.getBoundingClientRect ? origen.getBoundingClientRect() : { left: W / 2, top: H / 3, width: 0, height: 0 };
    const ox = r0.left + r0.width / 2, oy = r0.top + r0.height / 2;
    const atzar = (a, b) => a + Math.random() * (b - a);
    const boles = [];
    for (let k = 0; k < N; k++) {
      const tipo = k % 5 === 3 ? "canica" : k % 5 === 4 ? "corcho" : "pelota";
      const m = MAT[tipo], r = atzar(m.r[0], m.r[1]), a = atzar(-Math.PI * 0.95, -Math.PI * 0.05);
      const v = atzar(600, 1500);
      boles.push({ tipo, e: m.e, r, x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: m.colors[k % m.colors.length], neix: k * 35 });
    }
    // El engranaje de la P gira mientras dura
    document.querySelectorAll(".pt-logo-roda").forEach((r) => r.classList.add("rodant"));
    TK.audio && TK.audio.fanfarria && TK.audio.fanfarria();
    const avis = document.createElement("div");
    avis.className = "pt-sorpresa-avis";
    avis.textContent = TK.t("sorpresa");
    document.body.appendChild(avis);

    // Tocar una pelota la hace saltar (sin bloquear el resto de la pantalla)
    const tocar = (ev) => {
      const x = ev.clientX, y = ev.clientY;
      for (const b of boles) {
        if (Math.hypot(b.x - x, b.y - y) < b.r + 10) {
          b.vy = -atzar(1300, 1800); b.vx += atzar(-300, 300);
          TK.audio && TK.audio.boing && TK.audio.boing();
          ev.preventDefault(); ev.stopPropagation();
          return;
        }
      }
    };
    document.addEventListener("pointerdown", tocar, true);

    const G = 2000; // px/s²
    let t0 = performance.now(), prev = t0, sons = 0, obert = false;
    function pas_(ara) {
      const dt = Math.min(0.033, (ara - prev) / 1000), viu = ara - t0;
      prev = ara;
      if (viu > DURADA) obert = true; // se abre el suelo
      sons = Math.max(0, sons - dt * 8);
      const actives = boles.filter((b) => viu > b.neix);
      for (const b of actives) {
        b.vy += G * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * b.e; }
        if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * b.e; }
        if (b.y < b.r && b.vy < 0) { b.y = b.r; b.vy = Math.abs(b.vy) * b.e; }
        if (!obert && b.y > H - b.r) {
          const fort = b.vy;
          b.y = H - b.r;
          b.vy = -Math.abs(b.vy) * b.e;
          b.vx *= 0.98;
          // Las de goma son saltarinas: nunca se quedan quietas del todo
          if (b.tipo === "pelota" && Math.abs(b.vy) < 700) b.vy = -atzar(800, 1300);
          if (fort > 500 && sons < 3 && TK.audio) { sons++; b.tipo === "pelota" ? TK.audio.boing() : TK.audio.toc(fort / 900); }
        }
      }
      // Choques entre pelotas (elásticos, con la masa según el tamaño)
      for (let i = 0; i < actives.length; i++) for (let j = i + 1; j < actives.length; j++) {
        const a = actives[i], b = actives[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
        if (d === 0 || d >= min) continue;
        const nx = dx / d, ny = dy / d, ma = a.r * a.r, mb = b.r * b.r, sep = (min - d) / (ma + mb);
        a.x -= nx * sep * mb; a.y -= ny * sep * mb; b.x += nx * sep * ma; b.y += ny * sep * ma;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn > 0) continue;
        const e = Math.min(a.e, b.e), J = (-(1 + e) * vn) / (1 / ma + 1 / mb);
        a.vx -= (J / ma) * nx; a.vy -= (J / ma) * ny; b.vx += (J / mb) * nx; b.vy += (J / mb) * ny;
      }
      dibuixar(actives);
      if (obert && actives.every((b) => b.y - b.r > H)) return acabar();
      requestAnimationFrame(pas_);
    }
    function dibuixar(actives) {
      g.clearRect(0, 0, W, H);
      for (const b of actives) {
        // Sombra suave en el suelo
        const alt = Math.max(0, H - b.y - b.r);
        g.fillStyle = `rgba(60,40,20,${0.18 * Math.max(0, 1 - alt / 500)})`;
        g.beginPath(); g.ellipse(b.x, H - 4, b.r * 0.9, b.r * 0.25, 0, 0, Math.PI * 2); g.fill();
        // Bola con brillo
        const gr = g.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r);
        gr.addColorStop(0, "#ffffff");
        gr.addColorStop(b.tipo === "canica" ? 0.25 : 0.18, b.tipo === "canica" ? "rgba(255,255,255,.85)" : b.color);
        gr.addColorStop(1, b.color);
        g.fillStyle = gr;
        g.globalAlpha = b.tipo === "canica" ? 0.8 : 1;
        g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
        if (b.tipo === "corcho") { // poros del corcho
          g.fillStyle = "rgba(110,70,30,.5)";
          for (const [px, py] of [[-0.3, -0.1], [0.25, 0.2], [0, 0.4], [0.35, -0.3]]) { g.beginPath(); g.arc(b.x + px * b.r, b.y + py * b.r, b.r * 0.08, 0, Math.PI * 2); g.fill(); }
        }
      }
    }
    function acabar() {
      document.removeEventListener("pointerdown", tocar, true);
      removeEventListener("resize", mida);
      cv.remove(); avis.remove();
      document.querySelectorAll(".pt-logo-roda").forEach((r) => r.classList.remove("rodant"));
      actiu = false;
    }
    requestAnimationFrame(pas_);
  }

  TK.Sorpresa = { toc, llancar };
})();
