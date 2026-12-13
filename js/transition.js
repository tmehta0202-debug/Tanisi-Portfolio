/* ============================================================
   Page transition — clean blue lines that DRAW across the
   screen (left -> right, line by line) to fully cover it when
   opening a project, then un-draw to reveal the new page.
   Uses an SVG stroke-dashoffset animation so each line paints
   itself rather than sliding in. Honors reduced-motion.
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var SVGNS = "http://www.w3.org/2000/svg";
  var VW = 100, VH = 100;          // viewBox units (we stretch to the viewport)
  var STROKE_W = VH / 7;           // 7 lines cover the height
  var LINES = 8;                   // a touch of overlap so coverage is solid
  var DRAW_MS = 620;               // total draw time
  var STAGGER = 55;                // ms between each line starting

  function buildOverlay() {
    var wrap = document.createElement("div");
    wrap.className = "page-wipe";

    var svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("class", "page-wipe__svg");
    svg.setAttribute("viewBox", "0 0 " + VW + " " + VH);
    svg.setAttribute("preserveAspectRatio", "none");

    // Resolve the site's blue/green from CSS variables (SVG <stop> can't read
    // var() reliably, so inline concrete colors instead).
    var cs = getComputedStyle(document.documentElement);
    function cv(name, fallback) {
      var v = cs.getPropertyValue(name).trim();
      return v || fallback;
    }
    var cA = cv("--blue", "#1a73e8");
    var cB = cv("--sky", "#4a94ec");
    var cC = cv("--green", "#1aa06a");

    var defs = document.createElementNS(SVGNS, "defs");
    defs.innerHTML =
      '<linearGradient id="pwGrad" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + cA + '"/>' +
      '<stop offset="0.55" stop-color="' + cB + '"/>' +
      '<stop offset="1" stop-color="' + cC + '"/></linearGradient>' +
      // soft/feathered brush tip so the leading edge looks slightly textured
      '<filter id="pwTip" x="-5%" y="-5%" width="110%" height="110%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.9 0.12" numOctaves="1" seed="7" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="2.2"/></filter>';
    svg.appendChild(defs);

    var g = document.createElementNS(SVGNS, "g");
    g.setAttribute("filter", "url(#pwTip)");
    svg.appendChild(g);

    var lines = [];
    for (var i = 0; i < LINES; i++) {
      var y = (STROKE_W / 2) + i * (VH - STROKE_W) / (LINES - 1);
      var ln = document.createElementNS(SVGNS, "line");
      ln.setAttribute("x1", "0"); ln.setAttribute("y1", y.toFixed(3));
      ln.setAttribute("x2", String(VW)); ln.setAttribute("y2", y.toFixed(3));
      ln.setAttribute("stroke", "url(#pwGrad)");
      ln.setAttribute("stroke-width", (STROKE_W * 1.06).toFixed(3));
      ln.setAttribute("pathLength", "1");
      ln.style.strokeDasharray = "1";
      g.appendChild(ln);
      lines.push(ln);
    }
    wrap.appendChild(svg);
    document.body.appendChild(wrap);
    return { wrap: wrap, lines: lines };
  }

  function remove(w) { if (w && w.parentNode) w.parentNode.removeChild(w); }

  // animate each line's dashoffset from 1 (hidden) -> 0 (drawn) or the reverse
  function animate(lines, mode, done) {
    var n = lines.length, finished = 0;
    lines.forEach(function (ln, i) {
      // index order: cover draws top->bottom; reveal un-draws bottom->top
      var order = (mode === "reveal") ? (n - 1 - i) : i;
      var startOffset = (mode === "reveal") ? 0 : 1;
      var endOffset   = (mode === "reveal") ? 1 : 0;
      ln.style.strokeDashoffset = String(startOffset);
      ln.getBoundingClientRect();
      setTimeout(function () {
        ln.style.transition = "stroke-dashoffset " + DRAW_MS + "ms cubic-bezier(.65,.02,.3,1)";
        ln.style.strokeDashoffset = String(endOffset);
        ln.addEventListener("transitionend", function () {
          finished++; if (finished === n && done) done();
        }, { once: true });
      }, order * STAGGER);
    });
    // fallback
    setTimeout(function () { if (done) done(); }, DRAW_MS + n * STAGGER + 250);
  }

  /* ---- Reveal on arrival ---- */
  function revealIfNeeded() {
    var came;
    try { came = sessionStorage.getItem("pageWipe"); } catch (e) { came = null; }
    if (!came) return;
    try { sessionStorage.removeItem("pageWipe"); } catch (e) {}
    if (reduceMotion) return;

    var o = buildOverlay();
    // start fully covered (all lines drawn), then un-draw
    o.lines.forEach(function (ln) { ln.style.strokeDashoffset = "0"; });
    o.wrap.getBoundingClientRect();
    var removed = false;
    animate(o.lines, "reveal", function () { if (!removed) { removed = true; remove(o.wrap); } });
  }

  /* ---- Leave ---- */
  function isProjectLink(a) {
    if (!a) return false;
    var href = a.getAttribute("href") || "";
    return /(^|\/)projects\/[a-z0-9-]+\.html$/i.test(href);
  }

  function onClick(e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey ||
        e.shiftKey || e.altKey) return;
    var a = e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || a.target === "_blank" || !isProjectLink(a)) return;

    var href = a.href;
    if (reduceMotion) return;

    e.preventDefault();
    try { sessionStorage.setItem("pageWipe", "1"); } catch (err) {}

    var o = buildOverlay();
    var navigated = false;
    function go() { if (!navigated) { navigated = true; window.location.href = href; } }
    animate(o.lines, "cover", go);
    setTimeout(go, 1200); // hard fallback
  }

  document.addEventListener("click", onClick);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", revealIfNeeded);
  } else {
    revealIfNeeded();
  }

  window.addEventListener("pageshow", function (ev) {
    if (ev.persisted) remove(document.querySelector(".page-wipe"));
  });
})();
