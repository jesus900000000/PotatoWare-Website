/**
 * PotatoWare client runtime: theme handling, mobile nav, cookie consent,
 * advertising gating, scroll reveals, and the contact form. No third-party
 * scripts load unless the config flags explicitly enable them AND (for ads)
 * consent was given. Turnstile only loads when a site key is configured.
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

  /* --- Scroll reveal (progressive enhancement: only hides when JS is active) -- */
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("js-reveal");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("visible"); io.unobserve(en.target); }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -5% 0px" });
    reveals.forEach(function (el) { io.observe(el); });
    // Safety net: never leave content hidden (e.g. print, odd viewports).
    setTimeout(function () { reveals.forEach(function (el) { el.classList.add("visible"); }); }, 4000);
  }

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

  /* --- Contact form ---------------------------------------------------------- */
  var form = document.getElementById("contact-form");
  if (!form) return;

  // Turnstile widget — site key comes from the runtime /api/config endpoint
  // (Pages env var TURNSTILE_SITE_KEY); build-time config is a fallback.
  function loadTurnstile(siteKey) {
    if (!siteKey) return;
    if (document.querySelector('script[src*="turnstile"]')) return;
    var s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    s.async = true; s.defer = true;
    s.onload = function () {
      if (window.turnstile) {
        window.turnstile.render("#cf-turnstile", { sitekey: siteKey, theme: root.getAttribute("data-theme") === "dark" ? "dark" : "light" });
      }
    };
    document.head.appendChild(s);
  }
  loadTurnstile(cfg.turnstileSiteKey);
  fetch("/api/config", { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (c) { if (c && c.turnstileSiteKey) loadTurnstile(c.turnstileSiteKey); })
    .catch(function () { /* no bot-protection configured — form still works */ });

  var status = document.getElementById("cf-status");
  var sending = false;
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (sending) return;
    var el = form.elements;
    var payload = {
      name: el["name"] ? el["name"].value : "", email: el.email.value, subject: el.subject.value,
      product: el.product.value, message: el.message.value, website: el.website.value,
      turnstileToken: (window.turnstile && window.turnstile.getResponse) ? (window.turnstile.getResponse() || "") : ""
    };
    if (!payload.name.trim() || !payload.email.trim() || !payload.subject.trim() || payload.message.trim().length < 5) {
      status.textContent = "Please fill in all fields."; status.className = "form-status err"; return;
    }
    sending = true;
    status.textContent = "Sending…"; status.className = "form-status";
    fetch("/api/contact", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload)
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { return { s: r.status, b: b }; }); })
      .then(function (res) {
        if (res.s === 200 && res.b.ok) {
          status.textContent = "Message sent — thank you! We'll reply by email.";
          status.className = "form-status ok";
          form.reset();
          if (window.turnstile && window.turnstile.reset) window.turnstile.reset();
        } else {
          status.textContent = res.b.error || ("Something went wrong (" + res.s + "). Please try GitHub Issues instead.");
          status.className = "form-status err";
        }
      })
      .catch(function () { status.textContent = "Network error — please try again or use GitHub Issues."; status.className = "form-status err"; })
      .finally(function () { sending = false; });
  });
})();