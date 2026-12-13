/* ============================================================
   Page transition — a blue circle fills the screen from the
   click point when navigating to a project page, then fades
   away on the destination page for a continuous feel.
   Shared across every page. Honors reduced-motion.
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function makeWipe() {
    var w = document.createElement("div");
    w.className = "page-wipe";
    document.body.appendChild(w);
    return w;
  }

  /* ---- Reveal on arrival: if we came through the transition, fade it out ---- */
  function revealIfNeeded() {
    var came;
    try { came = sessionStorage.getItem("pageWipe"); } catch (e) { came = null; }
    if (!came) return;
    try { sessionStorage.removeItem("pageWipe"); } catch (e) {}
    if (reduceMotion) return;

    var w = makeWipe();
    // center the reveal; start fully covering, then fade out
    w.style.setProperty("--wipe-x", "50%");
    w.style.setProperty("--wipe-y", "50%");
    // force layout, then switch to revealing (covered -> transparent)
    w.getBoundingClientRect();
    w.classList.add("is-revealing");
    w.addEventListener("transitionend", function () {
      if (w.parentNode) w.parentNode.removeChild(w);
    }, { once: true });
    // safety cleanup
    setTimeout(function () { if (w.parentNode) w.parentNode.removeChild(w); }, 1200);
  }

  /* ---- Leave: expand the blue circle from the click, then navigate ---- */
  function isProjectLink(a) {
    if (!a) return false;
    var href = a.getAttribute("href") || "";
    // match links that go to a project case-study page
    return /(^|\/)projects\/[a-z0-9-]+\.html$/i.test(href);
  }

  function onClick(e) {
    // ignore modified clicks / new-tab intent
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey ||
        e.shiftKey || e.altKey) return;
    var a = e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || a.target === "_blank" || !isProjectLink(a)) return;

    var href = a.href;
    if (reduceMotion) return; // let the browser navigate normally

    e.preventDefault();
    try { sessionStorage.setItem("pageWipe", "1"); } catch (err) {}

    var w = makeWipe();
    w.style.setProperty("--wipe-x", e.clientX + "px");
    w.style.setProperty("--wipe-y", e.clientY + "px");
    w.getBoundingClientRect(); // force start state
    w.classList.add("is-covering");

    var navigated = false;
    function go() { if (!navigated) { navigated = true; window.location.href = href; } }
    w.addEventListener("transitionend", go, { once: true });
    setTimeout(go, 600); // fallback if transitionend doesn't fire
  }

  document.addEventListener("click", onClick);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", revealIfNeeded);
  } else {
    revealIfNeeded();
  }

  // If restored from bfcache, make sure no stale overlay lingers.
  window.addEventListener("pageshow", function (ev) {
    if (ev.persisted) {
      var old = document.querySelector(".page-wipe");
      if (old && old.parentNode) old.parentNode.removeChild(old);
    }
  });
})();
