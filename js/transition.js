/* ============================================================
   Page transition — diagonal blue paint strokes sweep across
   the screen (left -> right) when opening a project page, then
   sweep off on the destination page to reveal it.
   Shared across every page. Honors reduced-motion.
   ============================================================ */
(function () {
  "use strict";

  var STROKES = 5;
  var reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function makeWipe() {
    var w = document.createElement("div");
    w.className = "page-wipe";
    for (var i = 0; i < STROKES; i++) {
      var s = document.createElement("span");
      s.className = "page-wipe__stroke";
      w.appendChild(s);
    }
    document.body.appendChild(w);
    return w;
  }
  function remove(w) { if (w && w.parentNode) w.parentNode.removeChild(w); }

  /* ---- Reveal on arrival: strokes start covering, then sweep off right ---- */
  function revealIfNeeded() {
    var came;
    try { came = sessionStorage.getItem("pageWipe"); } catch (e) { came = null; }
    if (!came) return;
    try { sessionStorage.removeItem("pageWipe"); } catch (e) {}
    if (reduceMotion) return;

    var w = makeWipe();
    w.classList.add("is-revealing");
    w.getBoundingClientRect();              // lock the covered start state
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { w.classList.add("go"); });
    });
    var last = w.lastElementChild;
    if (last) last.addEventListener("transitionend", function () { remove(w); }, { once: true });
    setTimeout(function () { remove(w); }, 1300); // safety
  }

  /* ---- Leave: strokes sweep in to cover, then navigate ---- */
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
    if (reduceMotion) return; // normal navigation

    e.preventDefault();
    try { sessionStorage.setItem("pageWipe", "1"); } catch (err) {}

    var w = makeWipe();
    w.getBoundingClientRect();
    w.classList.add("is-covering");

    var navigated = false;
    function go() { if (!navigated) { navigated = true; window.location.href = href; } }
    var last = w.lastElementChild; // last stroke finishes last (has largest delay)
    if (last) last.addEventListener("transitionend", go, { once: true });
    setTimeout(go, 850); // fallback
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
