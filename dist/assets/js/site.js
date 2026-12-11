/**
 * PotatoWare client runtime: theme handling, mobile nav, cookie consent,
 * and advertising gating. No third-party scripts load unless the config
 * flags explicitly enable them AND (for ads) consent was given.
 */
(function () {
  "use strict";
  var cfg = window.POTATOWARE_CONFIG || {};

  /* --- Theme ---------------------------------------------------------------- */
  var root = document.documentElement;
  function stored() { try { return localStorage.getItem("pw-theme"); } catch (e) { return null; } }
  function systemPrefersDark() { return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches; }
  function apply(theme) {
    if (theme === "dark") root.setAttribute("data-theme", "dark");
    else root.removeAttribute("data-theme");
    var btn = document.querySelector(".theme-btn");
    if (btn) btn.textContent = theme === "dark" ? "☀️" : "🌙";
  }
  apply(stored() || (systemPrefersDark() ? "dark" : "light"));

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest(".theme-btn")) {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      apply(next);
      try { localStorage.setItem("pw-theme", next); } catch (err) { /* private mode */ }
    }
    if (t.closest(".nav-toggle")) {
      var links = document.querySelector(".nav-links");
      if (links) links.classList.toggle("open");
    }
  });

  /* --- Cookie consent + advertising gate ------------------------------------- */
  function consent() { try { return localStorage.getItem("pw-consent"); } catch (e) { return null; } }
  function setConsent(v) { try { localStorage.setItem("pw-consent", v); } catch (e) { /* ignore */ } }

  function loadAdsense() {
    if (!cfg.adsEnabled || !cfg.adsenseClient) return;
    if (consent() !== "accepted") return;
    document.body.classList.add("ads-enabled");
    if (document.querySelector('script[data-adsense]')) return;
    var s = document.createElement("script");
    s.async = true;
    s.crossOrigin = "anonymous";
    s.setAttribute("data-adsense", "1");
    s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(cfg.adsenseClient);
    document.head.appendChild(s);
  }

  function maybeShowBanner() {
    // The banner only appears when advertising (or analytics) is actually on —
    // otherwise the site stores nothing but the theme preference.
    if (!cfg.adsEnabled && !cfg.analyticsEnabled) return;
    if (consent()) return;
    var b = document.getElementById("cookie-banner");
    if (b) b.classList.add("show");
  }

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest("[data-consent-accept]")) { setConsent("accepted"); var b = document.getElementById("cookie-banner"); if (b) b.classList.remove("show"); loadAdsense(); }
    if (t.closest("[data-consent-decline]")) { setConsent("declined"); var b2 = document.getElementById("cookie-banner"); if (b2) b2.classList.remove("show"); }
  });

  // Cookie preferences page controls
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest("[data-pref-save]")) {
      var sel = document.querySelector('input[name="pw-consent-choice"]');
      setConsent(sel && sel.value === "accepted" ? "accepted" : "declined");
      var msg = document.getElementById("pref-saved");
      if (msg) msg.textContent = "Preference saved.";
    }
  });

  loadAdsense();
  maybeShowBanner();
})();