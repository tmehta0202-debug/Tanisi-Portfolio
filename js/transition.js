/* ============================================================
   Page transition — hand-painted brushstrokes. Thick, round-
   capped DIAGONAL blue strokes paint themselves top -> bottom,
   ONE AFTER ANOTHER, building up until the screen is covered.
   On the next page they un-paint to reveal it. SVG viewBox is
   sized to the real viewport (no distortion). Reduced-motion safe.
   ============================================================ */
(function () {
  "use strict";

  var SVGNS = "http://www.w3.org/2000/svg";
  var reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var STROKE_MS = 300;   // time for one brushstroke to paint
  var OVERLAP   = 90;    // ms the next stroke starts before the last fully ends

  function build() {
    var W = Math.max(window.innerWidth, 1);
    var H = Math.max(window.innerHeight, 1);

    var wrap = document.createElement("div");
    wrap.className = "page-wipe";

    var svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("class", "page-wipe__svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("preserveAspectRatio", "none");

    var cs = getComputedStyle(document.documentElement);
    function cv(n, f) { return (cs.getPropertyValue(n).trim() || f); }
    var cA = cv("--blue", "#1a73e8"), cB = cv("--sky", "#4a94ec"), cC = cv("--green", "#1aa06a");

    var defs = document.createElementNS(SVGNS, "defs");
    defs.innerHTML =
      '<linearGradient id="pwGrad" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + cA + '"/>' +
      '<stop offset="0.55" stop-color="' + cB + '"/>' +
      '<stop offset="1" stop-color="' + cC + '"/></linearGradient>' +
      '<filter id="pwRough" x="-6%" y="-6%" width="112%" height="112%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.012 0.05" numOctaves="2" seed="4" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="10"/></filter>';
    svg.appendChild(defs);

    var g = document.createElementNS(SVGNS, "g");
    g.setAttribute("filter", "url(#pwRough)");
    svg.appendChild(g);

    // Lay several diagonal brushstrokes across the width. Each stroke runs
    // top -> bottom at a slant; thick + round-capped so it reads as a brush.
    var COUNT = 6;
    var sw = (W / COUNT) * 1.9;           // thick enough that strokes overlap
    var slant = W * 0.14;                 // diagonal offset top vs bottom
    var paths = [];
    for (var i = 0; i < COUNT; i++) {
      // march left -> right; start a bit off the left so edge is covered
      var x = (-0.3 + i) * (W / COUNT) + (W / COUNT) * 0.5;
      // alternate the diagonal direction each stroke: down-right, then down-left...
      var dir = (i % 2 === 0) ? 1 : -1;
      var topX = x - slant * dir;
      var botX = x + slant * dir;
      var p = document.createElementNS(SVGNS, "path");
      p.setAttribute("d", "M " + topX.toFixed(1) + " " + (-sw * 0.6).toFixed(1) +
                          " L " + botX.toFixed(1) + " " + (H + sw * 0.6).toFixed(1));
      p.setAttribute("stroke", "url(#pwGrad)");
      p.setAttribute("stroke-width", sw.toFixed(1));
      p.setAttribute("stroke-linecap", "round");
      p.setAttribute("fill", "none");
      p.setAttribute("pathLength", "1");
      p.style.strokeDasharray = "1";
      g.appendChild(p);
      paths.push(p);
    }
    wrap.appendChild(svg);
    document.body.appendChild(wrap);
    return { wrap: wrap, paths: paths };
  }

  function remove(w) { if (w && w.parentNode) w.parentNode.removeChild(w); }

  // Paint strokes one after another. mode: "cover" (draw) or "reveal" (un-draw).
  function run(paths, mode, done) {
    var n = paths.length, step = Math.max(60, STROKE_MS - OVERLAP);
    var order = paths.map(function (_, i) { return mode === "reveal" ? (n - 1 - i) : i; });

    // set start states
    paths.forEach(function (p) {
      p.style.transition = "none";
      p.style.strokeDashoffset = (mode === "reveal") ? "0" : "1";
    });
    // force a reflow so the start state sticks
    if (paths[0]) paths[0].getBoundingClientRect();

    var started = 0;
    order.forEach(function (idx, k) {
      var p = paths[idx];
      setTimeout(function () {
        p.style.transition = "stroke-dashoffset " + STROKE_MS + "ms cubic-bezier(.55,.1,.3,1)";
        p.style.strokeDashoffset = (mode === "reveal") ? "1" : "0";
        if (k === n - 1) {
          p.addEventListener("transitionend", function () { if (done) done(); }, { once: true });
        }
      }, k * step);
    });
    setTimeout(function () { if (done) done(); }, n * step + STROKE_MS + 250); // fallback
  }

  function revealIfNeeded() {
    var came;
    try { came = sessionStorage.getItem("pageWipe"); } catch (e) { came = null; }
    if (!came) return;
    try { sessionStorage.removeItem("pageWipe"); } catch (e) {}
    if (reduceMotion) return;
    var o = build();
    var gone = false;
    run(o.paths, "reveal", function () { if (!gone) { gone = true; remove(o.wrap); } });
  }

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
    var o = build();
    var navigated = false;
    function go() { if (!navigated) { navigated = true; window.location.href = href; } }
    run(o.paths, "cover", go);
    setTimeout(go, 1600);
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
