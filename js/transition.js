/* ============================================================
   Page transition — clean blue lines that DRAW downward
   (top -> bottom), column by column across the width, to fully
   cover the screen when opening a project, then un-draw to
   reveal the new page. Each line is a column whose height grows
   0 -> 100%, so it paints itself down. Honors reduced-motion.
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var LINES = 9;        // vertical columns across the width
  var DRAW_MS = 540;
  var STAGGER = 45;

  function buildOverlay() {
    var wrap = document.createElement("div");
    wrap.className = "page-wipe";
    var lines = [];
    for (var i = 0; i < LINES; i++) {
      var ln = document.createElement("span");
      ln.className = "page-wipe__line";
      ln.style.left = (i * (100 / LINES)) + "%";
      ln.style.width = (100 / LINES + 0.6) + "%"; // slight overlap = solid cover
      wrap.appendChild(ln);
      lines.push(ln);
    }
    document.body.appendChild(wrap);
    return { wrap: wrap, lines: lines };
  }
  function remove(w) { if (w && w.parentNode) w.parentNode.removeChild(w); }

  /* grow each column's height downward (cover) or shrink upward (reveal) */
  function run(lines, mode, done) {
    var n = lines.length, finished = 0, called = false;
    function finish() { if (!called) { called = true; if (done) done(); } }
    lines.forEach(function (ln, i) {
      var order = i; // left -> right sweep for both cover and reveal
      if (mode === "reveal") {
        ln.style.top = "0"; ln.style.bottom = "auto"; ln.style.height = "100%";
      } else {
        ln.style.top = "0"; ln.style.bottom = "auto"; ln.style.height = "0%";
      }
      ln.getBoundingClientRect();
      setTimeout(function () {
        ln.style.transition = "height " + DRAW_MS + "ms cubic-bezier(.65,.02,.3,1)";
        if (mode === "reveal") {
          // retract upward: anchor to the bottom, collapse height to 0
          ln.style.top = "auto"; ln.style.bottom = "0"; ln.style.height = "0%";
        } else {
          ln.style.height = "100%";
        }
        ln.addEventListener("transitionend", function () {
          finished++; if (finished === n) finish();
        }, { once: true });
      }, order * STAGGER);
    });
    setTimeout(finish, DRAW_MS + n * STAGGER + 250); // fallback
  }

  function revealIfNeeded() {
    var came;
    try { came = sessionStorage.getItem("pageWipe"); } catch (e) { came = null; }
    if (!came) return;
    try { sessionStorage.removeItem("pageWipe"); } catch (e) {}
    if (reduceMotion) return;
    var o = buildOverlay();
    o.wrap.getBoundingClientRect();
    run(o.lines, "reveal", function () { remove(o.wrap); });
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
    var o = buildOverlay();
    var navigated = false;
    function go() { if (!navigated) { navigated = true; window.location.href = href; } }
    run(o.lines, "cover", go);
    setTimeout(go, 1200);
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
