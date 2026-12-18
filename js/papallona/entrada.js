/* papallona/entrada.js — Botón «Efecto Mariposa» en la portada de Tinker Pad.
   Es el único enlace entre las dos partes: no cambia nada del código de siempre.
   La sección se abre en un marco a pantalla completa, así al volver Tinker Pad
   está tal como se dejó. Para quitarla basta con borrar este <script> de index.html. */
(function () {
  const TEXT = {
    ca: ["Efecte Papallona", "Salta't les normes i encadena imants, boles, globus, ventiladors, foc, aigua...!", "Nou"],
    es: ["Efecto Mariposa", "¡Sáltate las normas y encadena imanes, bolas, globos, ventiladores, fuego, agua...!", "Nuevo"],
    gl: ["Efecto Bolboreta", "Salta as normas e encadea imáns, bólas, globos, ventiladores, lume, auga...!", "Novo"],
    eu: ["Tximeleta Efektua", "Hautsi arauak eta kateatu imanak, bolak, globoak, haizagailuak, sua, ura...!", "Berria"],
    en: ["Butterfly Effect", "Break the rules and chain magnets, balls, balloons, fans, fire, water...!", "New"],
    fr: ["Effet Papillon", "Oublie les règles et enchaîne aimants, billes, ballons, ventilateurs, feu, eau... !", "Nouveau"],
  };
  const estil = document.createElement("style");
  // Los tres botones de arriba llenan el ancho, como las tres dificultades; el de la mariposa va debajo, separado
  estil.textContent = `.pt-extra:has(.pap-boto) { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .pap-boto { grid-column: 1 / -1; position: relative; margin-top: 18px; background: linear-gradient(100deg, #d7ebf5, #fdf0cf); box-shadow: 0 4px 0 #a9c6d4; justify-content: center; }
    .pap-boto svg { width: 46px !important; height: 38px !important; flex: none; }
    .pap-nou { position: absolute; top: -13px; right: 18px; padding: 4px 14px 5px; border-radius: 999px; background: #d33f33; color: #fff; font: 600 16px/1.1 var(--display); box-shadow: 0 3px 0 #9c2a21; transform: rotate(4deg); }
    .pap-marc { position: fixed; inset: 0; z-index: 8000; width: 100%; height: 100%; border: 0; background: #e6ecef; }
    @media (max-height: 720px) { .pap-boto { margin-top: 8px; min-height: 52px !important; padding-top: 6px !important; padding-bottom: 6px !important; } }`;
  document.head.appendChild(estil);

  // Mientras la sección está abierta, la escena de Tinker Pad descansa (no gasta batería)
  const raf = window.requestAnimationFrame.bind(window);
  let marc = null, espera = [];
  window.requestAnimationFrame = (fn) => { if (marc) { espera.push(fn); return 0; } return raf(fn); };

  function obre() {
    if (marc) return;
    marc = document.createElement("iframe");
    marc.className = "pap-marc";
    marc.title = (TEXT[TK.idioma] || TEXT.ca)[0];
    marc.allow = "autoplay";
    marc.src = "papallona.html";
    document.body.appendChild(marc);
    marc.addEventListener("load", () => marc && marc.contentWindow.focus());
  }
  function tanca() {
    if (!marc) return;
    marc.remove(); marc = null;
    const f = espera; espera = [];
    f.forEach((fn) => raf(fn));
    const so = document.querySelector(".portada [data-so]"); // por si se ha silenciado desde la sección
    if (so) { so.innerHTML = TK.iconoSo(TK.audio.silenciat()); so.setAttribute("aria-pressed", TK.audio.silenciat()); }
  }
  window.addEventListener("message", (e) => { if (marc && e.source === marc.contentWindow && e.data === "papallona-surt") tanca(); });

  function afegeix() {
    const lloc = document.querySelector("#portada .pt-extra, .portada .pt-extra");
    if (!lloc || lloc.querySelector(".pap-boto")) return;
    const [nom, sub, nou] = TEXT[TK.idioma] || TEXT.ca, b = document.createElement("button");
    b.className = "pt-boto pap-boto";
    b.innerHTML = `<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M20 15C14 2 2 0 2 9c0 7 8 9 18 7zM20 15C26 2 38 0 38 9c0 7-8 9-18 7z" fill="#ef8a2a"/><path d="M20 16C10 17 5 22 8 28c4 5 11-2 12-11zM20 16c10 1 15 6 12 12-4 5-11-2-12-11z" fill="#ffcf3f"/><path d="M20 9v14" stroke="#3f2c1d" stroke-width="2.6" stroke-linecap="round"/></svg><span>${nom}<small>${sub}</small></span><span class="pap-nou">${nou}</span>`;
    b.addEventListener("click", (e) => { e.stopPropagation(); TK.audio.activar(); TK.audio.clic(); obre(); });
    lloc.appendChild(b);
  }
  // La portada se vuelve a dibujar al cambiar de idioma o de pantalla: se vuelve a poner el botón
  new MutationObserver(afegeix).observe(document.body, { childList: true, subtree: true });
  afegeix();
  // «Borrar el progreso» también borra el de esta sección
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-esborrar-si]")) try { sessionStorage.removeItem("papallona-superats"); } catch (x) { /* sin almacenamiento */ } }, true);
})();
