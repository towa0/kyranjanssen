/* 雨間 (amaai) — motion layer. Content is fully present without this file. */
(function () {
  "use strict";

  var root = document.documentElement;
  var EASE = "expo.out";

  /* ---------- 7. Rain gauge (native scroll, runs with or without motion) ---------- */
  var gaugeFill = document.querySelector(".gauge span");
  if (gaugeFill) {
    var gaugeQueued = false;
    var paintGauge = function () {
      gaugeQueued = false;
      var max = root.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      gaugeFill.style.transform = "scaleY(" + p.toFixed(4) + ")";
    };
    var queueGauge = function () {
      if (!gaugeQueued) {
        gaugeQueued = true;
        requestAnimationFrame(paintGauge);
      }
    };
    window.addEventListener("scroll", queueGauge, { passive: true });
    window.addEventListener("resize", queueGauge, { passive: true });
    paintGauge();
  }

  var gsap = window.gsap;
  var motion =
    root.classList.contains("motion") &&
    gsap &&
    window.ScrollTrigger &&
    window.SplitText;

  if (!motion) {
    document.querySelectorAll(".drop, .drop-seed").forEach(function (el) {
      el.remove();
    });
    root.classList.remove("motion", "intro");
    root.classList.add("ready");
    return;
  }

  gsap.registerPlugin(window.ScrollTrigger, window.SplitText);
  var ScrollTrigger = window.ScrollTrigger;
  var SplitText = window.SplitText;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var hero = document.querySelector(".hero");
  var heroName = document.querySelector(".hero-name");
  var heroBits = document.querySelectorAll(".hero-name, .amaai, .tagline, .hero-foot");

  /* Hide-until-ready is done in CSS; from here on GSAP owns the initial states. */
  function reveal(els) {
    gsap.set(els, { visibility: "visible" });
  }

  /*
   * Gambarino comes from Fontshare's CDN via a non-blocking stylesheet. Wait for
   * the stylesheet, then the face itself, but never longer than FONT_TIMEOUT: on a
   * slow or blocked CDN the page animates in with the metric-matched fallback and
   * swaps later (SplitText autoSplit re-splits headings when the face arrives).
   */
  var FONT_TIMEOUT = 1200;
  function waitForDisplayFont() {
    // Settles when the Fontshare stylesheet loads or fails (see the inline head script).
    var sheet = window.amaaiFontCss || Promise.resolve();
    var face = sheet.then(function () {
      if (!document.fonts || !document.fonts.load) return;
      return document.fonts.load('400 100px "Gambarino"').then(null, function () {});
    });
    // Body and mono faces are local; settle them too so splits measure final metrics.
    var rest = document.fonts ? document.fonts.ready : Promise.resolve();
    return Promise.race([
      Promise.all([face, rest]),
      new Promise(function (r) {
        setTimeout(r, FONT_TIMEOUT);
      }),
    ]);
  }
  var fontsReady = waitForDisplayFont();

  /* ---------- 1. Ink drop intro ---------- */
  function playIntro() {
    var canvas = document.querySelector(".drop");
    var page = document.querySelector(".page");
    if (!root.classList.contains("intro") || !canvas) {
      if (canvas) canvas.remove();
      var seedEl = document.querySelector(".drop-seed");
      if (seedEl) seedEl.remove();
      return null;
    }
    try {
      sessionStorage.setItem("amaai-intro", "1");
    } catch (e) {}

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var x = vw * 0.5;
    var y = vh * 0.46;
    var cover = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) * 1.04;
    var sy = window.scrollY;
    var s = { dropY: 14, size: 1, dropA: 1, stretch: 1, r: 0, ringA: 0, reveal: 0 };
    var seed = document.querySelector(".drop-seed");

    function draw() {
      if (seed) {
        seed.remove();
        seed = null;
      }
      ctx.clearRect(0, 0, vw, vh);
      ctx.fillStyle = "#1c1b1a";
      if (s.dropA > 0 && s.size > 0) {
        var rad = 4.6 * s.size;
        ctx.globalAlpha = s.dropA;
        ctx.beginPath();
        ctx.ellipse(x, s.dropY, rad / Math.sqrt(s.stretch), rad * s.stretch, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (s.ringA > 0.002) {
        ctx.globalAlpha = s.ringA;
        ctx.strokeStyle = "#1c1b1a";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.5, s.r), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      page.style.clipPath =
        "circle(" + (s.reveal * cover).toFixed(1) + "px at " + x + "px " + (y + sy) + "px)";
    }

    var tl = gsap.timeline({
      onUpdate: draw,
      onComplete: function () {
        page.style.clipPath = "";
        root.classList.remove("intro");
        canvas.remove();
        off();
      },
    });
    // 0.00 The drop hangs at the top edge (painted by .drop-seed before any JS),
    //      gathering weight for a moment.
    tl.to(s, { stretch: 1.25, duration: 0.15, ease: EASE }, 0);
    // 0.15 It only lets go once the display face is ready (or FONT_TIMEOUT passed).
    tl.call(
      function () {
        if (fontDone || skipped) return;
        tl.pause();
        fontsReady.then(function () {
          if (!skipped) tl.resume();
        });
      },
      null,
      0.15
    );
    // 0.15 Fall: gravity, so the in-curve of the same family
    tl.to(s, { dropY: y, stretch: 1.9, duration: 0.38, ease: "expo.in" }, 0.15);
    // 0.53 Land: the drop is absorbed into the paper
    tl.to(s, { dropA: 0, stretch: 0.6, duration: 0.1, ease: "power1.out" }, 0.53);
    // One thin ripple; the page is revealed just inside it. Ends at 1.33s.
    tl.fromTo(s, { r: 0, ringA: 0.85 }, { r: cover, duration: 0.8, ease: EASE }, 0.53);
    tl.to(s, { ringA: 0, duration: 0.45, ease: "power1.in" }, 0.86);
    tl.to(s, { reveal: 0.985, duration: 0.77, ease: EASE }, 0.56);
    // The name starts rising as the ripple passes it.
    tl.call(function () {
      heroEntrance(0);
    }, null, 0.68);

    var skipped = false;
    function skip() {
      skipped = true;
      tl.progress(1);
      if (heroTl) heroTl.progress(1);
    }
    var evts = ["pointerdown", "keydown", "wheel", "touchstart"];
    function off() {
      evts.forEach(function (e) {
        window.removeEventListener(e, skip, true);
      });
    }
    evts.forEach(function (e) {
      window.addEventListener(e, skip, { capture: true, passive: true });
    });

    draw();
    return tl;
  }

  /* ---------- 3. Hero name: rise from mask, ink bleeding to sharp ---------- */
  var heroTl = null;
  var nameChars = [];

  function heroEntrance(delay) {
    var split = SplitText.create(heroName, {
      type: "chars",
      tag: "span",
      charsClass: "c",
      aria: "auto",
    });
    nameChars = split.chars;
    // Collapse the source indentation SplitText copied into the label.
    heroName.setAttribute("aria-label", (heroName.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim());

    var blur = document.querySelector("#bleed feGaussianBlur");
    var wet = document.querySelector("#bleed feDisplacementMap");
    var matrix = document.querySelector("#bleed feColorMatrix");
    var ink = { k: 1 };
    function setInk() {
      // k = 1: ink wicking into the paper fibres. k = 0: identity, crisp type.
      wet.setAttribute("scale", (ink.k * 9).toFixed(2));
      blur.setAttribute("stdDeviation", (ink.k * 2.2).toFixed(2));
      var slope = 1 + ink.k * 1.4;
      var offset = -ink.k * 0.25;
      matrix.setAttribute(
        "values",
        "1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 " + slope.toFixed(3) + " " + offset.toFixed(3)
      );
    }
    setInk();

    heroName.classList.add("rising");
    heroName.style.filter = "url(#bleed)";
    gsap.set(nameChars, { yPercent: 140 });
    gsap.set(".tagline, .hero-foot", { autoAlpha: 0, y: 22 });
    gsap.set(".amaai span", { autoAlpha: 0, y: -16 });
    gsap.set(".seal", { autoAlpha: 0, scale: 1.9 });
    reveal(heroBits);

    heroTl = gsap.timeline({
      delay: delay,
      onComplete: function () {
        heroName.style.filter = "";
        heroName.classList.remove("rising");
        startRipples();
      },
    });
    heroTl
      .to(nameChars, { yPercent: 0, duration: 1.1, ease: EASE, stagger: 0.035 }, 0)
      .to(ink, { k: 0, duration: 1.15, ease: "expo.inOut", onUpdate: setInk }, 0)
      .to(".amaai span", { autoAlpha: 1, y: 0, duration: 1, ease: EASE }, 0.35)
      .to(".seal", { autoAlpha: 1, scale: 1, duration: 0.6, ease: EASE }, 0.75)
      .to(".tagline", { autoAlpha: 1, y: 0, duration: 1, ease: EASE }, 0.45)
      .to(".hero-foot", { autoAlpha: 1, y: 0, duration: 1, ease: EASE }, 0.6);
  }

  /* ---------- 2. Ripples where the pointer rests ---------- */
  function startRipples() {
    var canvas = hero.querySelector(".hero-canvas");
    if (!canvas || !nameChars.length) return;
    var ctx = canvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0;
    var H = 0;
    var rings = [];
    var raf = 0;
    var onScreen = true;
    var centers = null;
    var setters = nameChars.map(function (c) {
      return { x: gsap.quickSetter(c, "x", "px"), y: gsap.quickSetter(c, "y", "px") };
    });
    var MAX_R = finePointer ? 240 : 170;
    var LIFE = 2600;

    function size() {
      var r = hero.getBoundingClientRect();
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      centers = null;
    }
    function measure() {
      var hr = hero.getBoundingClientRect();
      centers = nameChars.map(function (c) {
        var r = c.getBoundingClientRect();
        return { x: r.left - hr.left + r.width / 2, y: r.top - hr.top + r.height * 0.55 };
      });
    }
    function settle() {
      for (var i = 0; i < setters.length; i++) {
        setters[i].x(0);
        setters[i].y(0);
      }
      ctx.clearRect(0, 0, W, H);
    }
    function frame(now) {
      raf = 0;
      ctx.clearRect(0, 0, W, H);
      rings = rings.filter(function (g) {
        return now - g.t0 < LIFE;
      });
      if (!rings.length) {
        settle();
        return;
      }
      var dx = new Float32Array(centers.length);
      var dy = new Float32Array(centers.length);
      ctx.lineWidth = 1;
      for (var k = 0; k < rings.length; k++) {
        var g = rings[k];
        var p = Math.max(0, (now - g.t0) / LIFE);
        var e = p >= 1 ? 1 : 1 - Math.pow(2, -10 * p); // expo.out
        var R = e * MAX_R;
        var fade = Math.pow(1 - p, 1.6);
        ctx.strokeStyle = "rgba(28,27,26," + (0.2 * fade).toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(g.x, g.y, Math.max(0.5, R), 0, Math.PI * 2);
        ctx.stroke();
        if (R > 24) {
          ctx.strokeStyle = "rgba(28,27,26," + (0.09 * fade).toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(g.x, g.y, R * 0.58, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Letterforms nudged outward as the wavefront passes, a few px at most
        var amp = 3.5 * fade;
        for (var i = 0; i < centers.length; i++) {
          var cx = centers[i].x - g.x;
          var cy = centers[i].y - g.y;
          var d = Math.sqrt(cx * cx + cy * cy) || 1;
          var band = (d - R) / 26;
          if (band > 3 || band < -3) continue;
          var f = amp * Math.exp(-band * band);
          dx[i] += (cx / d) * f;
          dy[i] += (cy / d) * f;
        }
      }
      for (var j = 0; j < setters.length; j++) {
        setters[j].x(dx[j]);
        setters[j].y(dy[j]);
      }
      raf = requestAnimationFrame(frame);
    }
    function drop(x, y) {
      if (!onScreen || document.hidden || rings.length >= 3) return;
      if (!rings.length) measure();
      else if (!centers) measure();
      rings.push({ x: x, y: y, t0: performance.now() });
      if (!raf) raf = requestAnimationFrame(frame);
    }

    var restTimer = 0;
    var last = { x: -999, y: -999, t: 0 };
    function local(e) {
      var r = hero.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    hero.addEventListener(
      "pointermove",
      function (e) {
        if (e.pointerType === "touch") return;
        var pt = local(e);
        clearTimeout(restTimer);
        restTimer = setTimeout(function () {
          var moved = Math.hypot(pt.x - last.x, pt.y - last.y);
          var t = performance.now();
          if (moved < 40 && t - last.t < 1800) return;
          last = { x: pt.x, y: pt.y, t: t };
          drop(pt.x, pt.y);
        }, 380);
      },
      { passive: true }
    );
    hero.addEventListener("pointerleave", function () {
      clearTimeout(restTimer);
    });
    hero.addEventListener(
      "pointerdown",
      function (e) {
        if (e.pointerType !== "touch") return;
        var pt = local(e);
        drop(pt.x, pt.y);
      },
      { passive: true }
    );

    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      if (!onScreen) {
        rings = [];
        clearTimeout(restTimer);
      }
    }).observe(hero);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        rings = [];
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        settle();
      }
    });
    var resizeT = 0;
    window.addEventListener("resize", function () {
      clearTimeout(resizeT);
      resizeT = setTimeout(size, 150);
    });
    size();
  }

  /* ---------- 4. Headings: line-by-line mask reveal, once ---------- */
  function headings() {
    gsap.utils.toArray("[data-lines]").forEach(function (el) {
      var done = false;
      SplitText.create(el, {
        type: "lines",
        mask: "lines",
        tag: "span",
        linesClass: "split-line",
        aria: "none",
        autoSplit: true,
        onSplit: function (self) {
          if (done) return;
          self.masks.forEach(function (m) {
            m.classList.add("split-mask");
          });
          return gsap.from(self.lines, {
            yPercent: 135,
            duration: 1.1,
            ease: EASE,
            stagger: 0.09,
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
            onComplete: function () {
              done = true;
              self.revert();
            },
          });
        },
      });
    });
  }

  /* ---------- 5. Hairlines draw left to right ---------- */
  function hairlines() {
    gsap.utils.toArray(".rule").forEach(function (rule) {
      gsap.to(rule, {
        scaleX: 1,
        duration: 1.2,
        ease: EASE,
        scrollTrigger: { trigger: rule, start: "top 94%", once: true },
      });
    });
  }

  /* ---------- What I do: title shift (CSS) + the stack re-inks in mono ---------- */
  function stacks() {
    document.querySelectorAll(".service").forEach(function (svc) {
      var stack = svc.querySelector(".stack");
      if (!stack) return;
      var words = stack.textContent.trim().split(/\s+/);
      stack.textContent = "";
      var inner = [];
      words.forEach(function (w, i) {
        var outer = document.createElement("span");
        outer.className = "w";
        var s = document.createElement("span");
        s.textContent = w;
        outer.appendChild(s);
        stack.appendChild(outer);
        if (i < words.length - 1) stack.appendChild(document.createTextNode(" "));
        inner.push(s);
      });
      if (!finePointer) return;
      svc.addEventListener("mouseenter", function () {
        gsap.fromTo(
          inner,
          { yPercent: 110 },
          { yPercent: 0, duration: 0.7, ease: EASE, stagger: 0.045, overwrite: true }
        );
      });
    });
  }

  /* ---------- Boot ---------- */
  root.classList.add("ready");
  var fontDone = false;
  // The intro starts at once and gates its own fall on the font; the hero name
  // and every split wait for the font (capped by FONT_TIMEOUT).
  var intro = playIntro();
  fontsReady.then(function () {
    fontDone = true;
    if (!intro) heroEntrance(0.15);
    stacks();
    headings();
    hairlines();
    ScrollTrigger.refresh();
  });
  // A late swap (slow CDN) changes line heights slightly; re-measure triggers.
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener("loadingdone", function () {
      ScrollTrigger.refresh();
    });
  }
})();
