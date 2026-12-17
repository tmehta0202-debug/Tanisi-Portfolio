/* ============================================================
   Skills puzzle — interlocking jigsaw pieces that start
   assembled (readable), can be dragged out and snapped back
   into any slot, with a Shuffle button. Static on small screens.
   Self-contained; safe to delete file + its <script> include.
   ============================================================ */
(function () {
  "use strict";
  var root = document.getElementById("puzzle");
  if (!root) return;

  var reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: reduce)").matches;
  var isTouch = window.matchMedia && window.matchMedia("(hover: none), (pointer: coarse)").matches;

  var COLS = parseInt(root.getAttribute("data-cols"), 10) || 5;
  var ROWS = parseInt(root.getAttribute("data-rows"), 10) || 3;
  var skills = (root.getAttribute("data-skills") || "").split("|").map(function (s) {
    return s.replace(/&amp;/g, "&").trim();
  }).filter(Boolean);
  var N = COLS * ROWS;

  // piece geometry (CSS px within the board's own grid)
  var TAB = 0.26;        // tab size as fraction of cell
  // edge sign grid: edges[r][c] = {right, bottom}; +1 = tab out, -1 = blank in, 0 = flat border
  var hEdge = [], vEdge = [];
  for (var r = 0; r < ROWS; r++) {
    hEdge[r] = [];
    for (var c = 0; c < COLS - 1; c++) hEdge[r][c] = Math.random() < 0.5 ? 1 : -1;
  }
  for (var r2 = 0; r2 < ROWS - 1; r2++) {
    vEdge[r2] = [];
    for (var c2 = 0; c2 < COLS; c2++) vEdge[r2][c2] = Math.random() < 0.5 ? 1 : -1;
  }
  function rightSign(r, c) { return c === COLS - 1 ? 0 : hEdge[r][c]; }
  function leftSign(r, c)  { return c === 0 ? 0 : -hEdge[r][c - 1]; }
  function bottomSign(r, c){ return r === ROWS - 1 ? 0 : vEdge[r][c]; }
  function topSign(r, c)   { return r === 0 ? 0 : -vEdge[r - 1][c]; }

  // Build a clip-path (polygon-ish via SVG path in clipPath) for a cell with given edge signs.
  // We use a unit coordinate (0..1 across the inner cell, tabs overflow by TAB).
  function piecePath(top, right, bottom, left) {
    // work in a 100x100 inner box, tabs bulge out up to TAB*100
    var S = 100, t = TAB * S, m = S / 2, k = t * 0.6;
    function tabOut(sign, axisStart, fixed, horizontal) {
      // returns 3 bezier-ish points as a simple bump using quadratic segments approximated with lines+arc
      return sign; // handled inline below
    }
    var p = [];
    // top edge: left->right
    p.push("M 0 0");
    if (top === 0) { p.push("L " + S + " 0"); }
    else {
      var d = top; // +1 bulge up (out), -1 bulge down (in)
      p.push("L " + (m - t) + " 0");
      p.push("C " + (m - k) + " " + (-d * t) + " " + (m + k) + " " + (-d * t) + " " + (m + t) + " 0");
      p.push("L " + S + " 0");
    }
    // right edge: top->bottom
    if (right === 0) { p.push("L " + S + " " + S); }
    else {
      var d2 = right;
      p.push("L " + S + " " + (m - t));
      p.push("C " + (S + d2 * t) + " " + (m - k) + " " + (S + d2 * t) + " " + (m + k) + " " + S + " " + (m + t));
      p.push("L " + S + " " + S);
    }
    // bottom edge: right->left
    if (bottom === 0) { p.push("L 0 " + S); }
    else {
      var d3 = bottom;
      p.push("L " + (m + t) + " " + S);
      p.push("C " + (m + k) + " " + (S + d3 * t) + " " + (m - k) + " " + (S + d3 * t) + " " + (m - t) + " " + S);
      p.push("L 0 " + S);
    }
    // left edge: bottom->top
    if (left === 0) { p.push("L 0 0"); }
    else {
      var d4 = left;
      p.push("L 0 " + (m + t));
      p.push("C " + (-d4 * t) + " " + (m + k) + " " + (-d4 * t) + " " + (m - k) + " 0 " + (m - t));
      p.push("L 0 0");
    }
    p.push("Z");
    return p.join(" ");
  }

  // layout sizing
  var board, cell, overflow, pieces = [], slots = [];
  function build() {
    root.innerHTML = "";
    board = document.createElement("div");
    board.className = "pz__board";
    root.appendChild(board);

    var bw = board.clientWidth || root.clientWidth || 900;
    cell = Math.floor(bw / COLS);
    overflow = Math.round(cell * TAB);
    board.style.height = (cell * ROWS) + "px";

    // slots (drop targets at each grid cell)
    slots = [];
    for (var i = 0; i < N; i++) {
      var sc = i % COLS, sr = Math.floor(i / COLS);
      slots.push({ index: i, x: sc * cell, y: sr * cell, occupantHome: i });
    }

    // pieces
    pieces = [];
    for (var idx = 0; idx < N; idx++) {
      var c = idx % COLS, r = Math.floor(idx / COLS);
      var el = document.createElement("div");
      el.className = "pz__piece";
      el.setAttribute("role", "listitem");
      el.style.width = (cell + overflow * 2) + "px";
      el.style.height = (cell + overflow * 2) + "px";
      // clip path via inline svg clipPath (scaled to the padded box)
      var pathD = piecePath(topSign(r, c), rightSign(r, c), bottomSign(r, c), leftSign(r, c));
      var cid = "pzc" + idx + "_" + Math.floor(Math.random() * 1e6);
      el.innerHTML =
        '<svg class="pz__svg" viewBox="' + (-TAB * 100) + ' ' + (-TAB * 100) + ' ' + (100 + TAB * 200) + ' ' + (100 + TAB * 200) + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="' + pathD + '" class="pz__fill"/></svg>' +
        '<span class="pz__label">' + skills[idx] + '</span>';
      el.dataset.home = idx;
      el.dataset.at = idx;
      el.style.left = (slots[idx].x - overflow) + "px";
      el.style.top = (slots[idx].y - overflow) + "px";
      board.appendChild(el);
      pieces.push(el);
      if (!isTouch) enableDrag(el);
    }
  }

  function slotForPoint(px, py) {
    // nearest slot center
    var best = -1, bestD = Infinity;
    for (var i = 0; i < slots.length; i++) {
      var cx = slots[i].x + cell / 2, cy = slots[i].y + cell / 2;
      var d = (px - cx) * (px - cx) + (py - cy) * (py - cy);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function enableDrag(el) {
    var startX, startY, origLeft, origTop, dragging = false;
    el.addEventListener("pointerdown", function (e) {
      if (e.button != null && e.button !== 0) return;
      dragging = true;
      el.setPointerCapture(e.pointerId);
      el.classList.add("is-dragging");
      startX = e.clientX; startY = e.clientY;
      origLeft = parseFloat(el.style.left); origTop = parseFloat(el.style.top);
      e.preventDefault();
    });
    el.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      el.style.left = (origLeft + (e.clientX - startX)) + "px";
      el.style.top = (origTop + (e.clientY - startY)) + "px";
    });
    function end(e) {
      if (!dragging) return;
      dragging = false;
      el.classList.remove("is-dragging");
      try { el.releasePointerCapture(e.pointerId); } catch (err) {}
      // center of piece relative to board
      var cx = parseFloat(el.style.left) + overflow + cell / 2;
      var cy = parseFloat(el.style.top) + overflow + cell / 2;
      var target = slotForPoint(cx, cy);
      // if target occupied by another piece, swap them
      var occupant = pieces.find(function (p) { return p !== el && +p.dataset.at === target; });
      var from = +el.dataset.at;
      if (occupant) { occupant.dataset.at = from; placeAt(occupant, from); }
      el.dataset.at = target; placeAt(el, target);
      checkSolved();
    }
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  function placeAt(el, slotIndex) {
    el.style.left = (slots[slotIndex].x - overflow) + "px";
    el.style.top = (slots[slotIndex].y - overflow) + "px";
  }

  function checkSolved() {
    var solved = pieces.every(function (p) { return +p.dataset.at === +p.dataset.home; });
    root.classList.toggle("is-solved", solved);
  }

  function shuffle() {
    var order, tries = 0;
    do {
      order = pieces.map(function (_, i) { return i; });
      for (var i = order.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = order[i]; order[i] = order[j]; order[j] = tmp;
      }
      tries++;
    } while (tries < 8 && order.every(function (v, i) { return v === i; })); // avoid accidentally-solved
    pieces.forEach(function (el, i) { el.dataset.at = order[i]; placeAt(el, order[i]); });
    checkSolved();
  }

  function assemble() {
    pieces.forEach(function (el) { el.dataset.at = +el.dataset.home; placeAt(el, +el.dataset.home); });
    checkSolved();
  }

  build();
  if (!isTouch) shuffle();   // start scrambled on desktop; mobile shows the readable static stack
  checkSolved();

  var btn = document.getElementById("puzzleShuffle");
  if (btn) {
    if (isTouch) { btn.style.display = "none"; }
    btn.textContent = "Shuffle";
    btn.addEventListener("click", function () {
      shuffle();
    });
  }

  // rebuild on resize (debounced) so the grid stays sized to the container
  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { build(); checkSolved(); }, 200);
  });
})();
