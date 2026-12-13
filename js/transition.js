/* ============================================================
   Page transition — clean blue lines that DRAW across the
   screen (left -> right, line by line) to fully cover it when
   opening a project, then un-draw to reveal the new page.
   Each line is a bar whose width grows 0 -> 100%, so it paints
   itself across. Honors reduced-motion.
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var LINES = 7;
  var DRAW_MS = 560;
  var STAGGER = 60;

  function buildOverlay() {
    var wrap = document.createElement("div");
    wrap.className = "page-wipe";
    var lines = [];
    for (var i = 0; i < LINES; i++) {
      var ln = document.createElement("span");
      ln.className = "page-wipe__line";
      ln.style.top = (i * (100 / LINES)) + "%";
      ln.style.height = (100 / LINES + 0.6) + "%"; // slight overlap = solid cover
      wrap.appendChild(ln);
      lines.push(ln);
    }
    document.body.appendChild(wrap);
    return { wrap: wrap, lines: lines };
  }
  function remove(w) { if (w && w.parentNode) w.parentNode.removeChild(w); }

  /* grow each line's width (cover) or shrink it (reveal), staggered */
  function run(lines, mode, done) {
    var n = lines.length, finished = 0, called = false;
    function finish() { if (!called) { called = true; if (done) done(); } }
    lines.forEach(function (ln, i) {
      var order = (mode === "reveal") ? (n - 1 - i) : i;
      // cover: 0 -> 100% from the left. reveal: 100% -> 0 off to the right.
      if (mode === "reveal") {
        ln.style.width = "100%"; ln.style.left = "0"; ln.style.right = "auto";
      } else {
        ln.style.width = "0%"; ln.style.left = "0"; ln.style.right = "auto";
      }
      ln.getBoundingClientRect();
      setTimeout(function () {
        ln.style.transition = "width " + DRAW_MS + "ms cubic-bezier(.65,.02,.3,1)";
        if (mode === "reveal") {
          // shrink toward the right edge so it "un-draws" off-screen
          ln.style.left = "auto"; ln.style.right = "0"; ln.style.width = "0%";
        } else {
          ln.style.width = "100%";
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
