/* ============================================================
   Light / dark theme toggle — shared across every page.
   Applies the saved (or system) preference before paint to
   avoid a flash, wires up the floating toggle button, and
   persists the choice to localStorage.
   ============================================================ */
(function () {
  "use strict";
  var root = document.documentElement;

  function systemPrefersDark() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function stored() {
    try { return localStorage.getItem("theme"); } catch (e) { return null; }
  }
  function apply(mode) {
    root.classList.toggle("theme-dark", mode === "dark");
    var btn = document.getElementById("themeToggle");
    if (btn) {
      btn.setAttribute("aria-pressed", mode === "dark" ? "true" : "false");
      btn.setAttribute("aria-label", mode === "dark" ? "Switch to light mode" : "Switch to dark mode");
    }
  }

  // Resolve initial theme as early as possible. Default to dark unless the
  // visitor has previously chosen a theme.
  var initial = stored() || "dark";
  apply(initial);

  function init() {
    var btn = document.getElementById("themeToggle");
    if (!btn) return;
    apply(root.classList.contains("theme-dark") ? "dark" : "light");
    btn.addEventListener("click", function () {
      var next = root.classList.contains("theme-dark") ? "light" : "dark";
      apply(next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
