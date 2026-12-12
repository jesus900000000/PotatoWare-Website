/* =====================================================================
   PotatoWare showcase interactions (Phase 5)
   1. .pw-slideshow — elegant crossfade slideshows with autoplay, dots,
      prev/next, pause/resume, viewport pausing and reduced-motion support.
   2. .pw-demo — interactive overlay transparency demonstration:
      scroll-driven slider animation + manual override + replay + theme.
   No dependencies. Loaded on every page; each block no-ops when its
   markup is absent.
   ===================================================================== */
(function () {
  "use strict";

  var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------ slideshow */

  function initSlideshow(root) {
    if (root.dataset.pwInit) return;
    root.dataset.pwInit = "1";

    var slides = Array.prototype.slice.call(root.querySelectorAll(".pw-slide"));
    var dots = Array.prototype.slice.call(root.querySelectorAll(".pw-dot"));
    if (slides.length < 2) {
      // Hide controls for a single slide.
      var ctrls = root.querySelector(".pw-controls");
      var prev = root.querySelector(".pw-prev");
      var next = root.querySelector(".pw-next");
      if (ctrls) ctrls.style.display = "none";
      if (prev) prev.style.display = "none";
      if (next) next.style.display = "none";
      return;
    }

    var interval = Math.max(2000, Number(root.dataset.interval) || 5000);
    var fade = Math.max(150, Number(root.dataset.fade) || 900);
    var autoplay = root.dataset.autoplay !== "false";
    if (!autoplay) { var pb0 = root.querySelector(".pw-pause"); if (pb0) pb0.style.display = "none"; }
    root.querySelectorAll(".pw-slide").forEach(function (s) { s.style.transitionDuration = fade + "ms"; });

    var idx = 0;
    var timer = null;
    var paused = false;       // user pressed pause
    var offscreen = false;    // section not in viewport
    var hoverPause = false;

    function go(i, user) {
      idx = (i + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle("active", k === idx); });
      dots.forEach(function (d, k) { d.classList.toggle("active", k === idx); if (k === idx) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current"); });
      if (user) restart(); // manual navigation resets the auto-advance clock
    }

    function tick() { go(idx + 1, false); }

    function canRun() { return autoplay && !paused && !offscreen && !hoverPause && !reducedMotion; }

    function restart() {
      stop();
      if (canRun()) timer = setInterval(tick, interval);
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }

    root.querySelector(".pw-prev").addEventListener("click", function () { go(idx - 1, true); });
    root.querySelector(".pw-next").addEventListener("click", function () { go(idx + 1, true); });
    dots.forEach(function (d) { d.addEventListener("click", function () { go(Number(d.dataset.i), true); }); });

    var pauseBtn = root.querySelector(".pw-pause");
    if (pauseBtn) {
      pauseBtn.addEventListener("click", function () {
        paused = !paused;
        pauseBtn.textContent = paused ? "▶" : "⏸";
        pauseBtn.setAttribute("aria-label", paused ? "Resume slideshow" : "Pause slideshow");
        root.classList.toggle("pw-paused", paused);
        restart();
      });
    }

    // Pause while hovered or keyboard-focused inside (accessibility).
    root.addEventListener("mouseenter", function () { hoverPause = true; restart(); });
    root.addEventListener("mouseleave", function () { hoverPause = false; restart(); });
    root.addEventListener("focusin", function () { hoverPause = true; restart(); });
    root.addEventListener("focusout", function (e) { if (!root.contains(e.relatedTarget)) { hoverPause = false; restart(); } });

    // Only animate while visible — saves work and avoids surprise jumps.
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { offscreen = !en.isIntersecting; restart(); });
      }, { threshold: 0.2 }).observe(root);
    }

    // Keyboard arrows when the region has focus.
    root.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { go(idx - 1, true); e.preventDefault(); }
      if (e.key === "ArrowRight") { go(idx + 1, true); e.preventDefault(); }
    });

    restart();
  }

  /* ------------------------------------------------- transparency demo */

  function initDemo(root) {
    if (root.dataset.pwInit) return;
    root.dataset.pwInit = "1";

    var mode = root.dataset.mode || "replica";
    var slider = root.querySelector("#pdo-slider");
    var pctLabel = root.querySelector("#pdo-pct");
    var panel = root.querySelector(".pw-demo-overlay") || root.querySelector(".pw-demo-panel");
    var themeBtn = root.querySelector("#pdo-theme");
    var resetBtn = root.querySelector("#pdo-reset");
    if (!panel) return;

    /* ---- CMS-configurable geometry (asset modes and replica alike) ---- */
    var widthPx = Math.max(160, Math.min(560, Number(root.dataset.width) || 300));
    panel.style.width = "min(" + widthPx + "px, 78%)";
    var ox = Number(root.dataset.ox ?? 18), oy = Number(root.dataset.oy ?? 18);
    if (root.dataset.align === "left") { panel.style.left = ox + "px"; panel.style.right = "auto"; }
    else { panel.style.right = ox + "px"; panel.style.left = "auto"; }
    var valign = root.dataset.valign || "top";
    if (valign === "middle") { panel.style.top = "50%"; panel.style.transform = "translateY(-50%)"; panel.style.bottom = "auto"; }
    else if (valign === "bottom") { panel.style.bottom = oy + "px"; panel.style.top = "auto"; }
    else { panel.style.top = oy + "px"; panel.style.bottom = "auto"; }

    /* ---- theme asset swapping for crossfade/layers modes ---- */
    var imgs = Array.prototype.slice.call(panel.querySelectorAll(".pdp-img"));
    function setTheme(theme) {
      root.dataset.theme = theme;
      if (mode === "replica") return;
      imgs.forEach(function (img, i) {
        // order matches renderer: [transparent|bg, solid|fg] per active theme
        var cls = img.className;
        var key = mode === "crossfade"
          ? (cls.indexOf("pdp-solid") >= 0 ? "solid" : "transparent")
          : (cls.indexOf("pdp-bgimg") >= 0 ? "bg" : "fg");
        var url = root.dataset[theme + "-" + key] || root.dataset["dark-" + key];
        if (url) img.src = url;
      });
    }

    var START = Math.max(0, Math.min(100, Number(root.dataset.default ?? 95)));
    var END = 0;      // fully solid at the end of the scroll pass
    var scrollAnim = root.dataset.scrollanim !== "0";
    var manual = false;
    var current = START;

    function apply(pct, fromScroll) {
      pct = Math.max(0, Math.min(100, Math.round(pct)));
      current = pct;
      if (slider) slider.value = String(pct);
      if (pctLabel) pctLabel.textContent = pct + "%";
      // Background opacity is the inverse of transparency; foreground stays opaque.
      panel.style.setProperty("--pdo-alpha", ((100 - pct) / 100).toFixed(3));
      root.classList.toggle("pw-demo-solid", pct < 25);
    }

    function scrollProgress() {
      // 0 when the demo stage enters the lower viewport, 1 when its top
      // passes ~35% of the viewport height. Reversible by scrolling back.
      var r = root.getBoundingClientRect();
      var vh = window.innerHeight || 800;
      var enterAt = vh * 0.92;          // stage bottom edge position → progress 0
      var doneAt = vh * 0.30;           // stage top edge position → progress 1
      var span = Math.max(1, enterAt - doneAt);
      var p = (enterAt - r.top) / span;
      return Math.max(0, Math.min(1, p));
    }

    function syncFromScroll() {
      if (manual || reducedMotion) return;
      apply(START + (END - START) * scrollProgress(), true);
    }

    // Manual interaction takes precedence — the slider never fights the visitor.
    if (slider) slider.addEventListener("input", function () { manual = true; apply(Number(slider.value), false); });

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        manual = false;
        root.classList.remove("pw-demo-manual");
        syncFromScroll();
        // If the section is already fully in view, replay from the start.
        var r = root.getBoundingClientRect();
        if (r.top < (window.innerHeight || 800) * 0.5 && !reducedMotion) {
          apply(START, true);
          var t0 = null;
          var dur = 1600;
          function step(ts) {
            if (!t0) t0 = ts;
            var k = Math.min(1, (ts - t0) / dur);
            apply(START + (END - START) * easeInOut(k), true);
            if (k < 1 && !manual) requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
        }
      });
    }

    function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        var dark = root.dataset.theme !== "light";
        setTheme(dark ? "light" : "dark");
        themeBtn.textContent = dark ? "☀️" : "🌙";
        themeBtn.setAttribute("aria-label", dark ? "Switch overlay to dark theme" : "Switch overlay to light theme");
      });
    }

    // Scroll-driven animation via rAF-throttled scroll listener.
    var ticking = false;
    function onScroll() {
      if (!scrollAnim) return;
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { syncFromScroll(); ticking = false; });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    // Mark manual state visually so the replay affordance is discoverable.
    if (slider) slider.addEventListener("pointerdown", function () { root.classList.add("pw-demo-manual"); });

    apply(START, true);
    if (!scrollAnim || reducedMotion) { if (reducedMotion && scrollAnim) apply(Math.min(40, START), false); }
    else syncFromScroll();
  }

  /* --------------------------------------------------------------- boot */

  function initAll() {
    document.querySelectorAll(".pw-slideshow").forEach(initSlideshow);
    document.querySelectorAll(".pw-demo").forEach(initDemo);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initAll);
  else initAll();
})();