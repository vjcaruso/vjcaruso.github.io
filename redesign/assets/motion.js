/* INF Healthcare redesign demo: motion layer.
   All content is in the HTML; this file only animates it. */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;

  /* ---------- nav: hide on scroll down, show on scroll up ---------- */
  let lastY = 0;
  const onScroll = (y) => {
    root.classList.toggle('nav-scrolled', y > 24);
    if (!root.classList.contains('menu-open')) root.classList.toggle('nav-hidden', y > 320 && y > lastY);
    lastY = y;
  };

  /* ---------- mobile menu ---------- */
  const menuBtn = $('#menu-btn');
  if (menuBtn) {
    menuBtn.addEventListener('click', () => {
      const open = root.classList.toggle('menu-open');
      menuBtn.setAttribute('aria-expanded', open);
      document.body.style.overflow = open ? 'hidden' : '';
      if (window.__lenis) open ? window.__lenis.stop() : window.__lenis.start();
    });
  }

  /* ---------- pricing estimator ---------- */
  const est = $('#estimator');
  if (est) {
    const base = { routine: 4.0, physician: 5.0, dme: 6.0, surgical: 6.2 };
    const fmt = (n) => '$' + Math.round(n).toLocaleString('en-US');
    const upd = () => {
      const sp = $('#est-specialty').value, v = +$('#est-volume').value;
      let lo = base[sp] - (v >= 250000 ? 0.5 : 0) - (v >= 400000 ? 0.3 : 0) + ($('#est-auth').checked ? 0.5 : 0) + ($('#est-backlog').checked ? 0.4 : 0);
      lo = Math.max(4, Math.min(7, Math.round(lo * 10) / 10));
      const hi = Math.min(8, Math.round((lo + 1) * 10) / 10);
      $('#est-vol-out').textContent = fmt(v) + (v >= 500000 ? '+' : '') + ' / mo';
      $('#est-rate').textContent = lo.toFixed(1) + '%–' + hi.toFixed(1) + '%';
      $('#est-fee').textContent = 'Est. ' + fmt(v * lo / 100) + '–' + fmt(v * hi / 100) + '/mo on ' + fmt(v) + ' collected';
      const pct = (v - 25000) / (500000 - 25000) * 100;
      $('#est-volume').style.background = `linear-gradient(90deg,#003546 ${pct}%,#E2E8F0 ${pct}%)`;
    };
    $$('input,select', est).forEach((el) => el.addEventListener('input', upd));
    upd();
  }

  /* ---------- 10-question style checklists ---------- */
  $$('[data-checklist]').forEach((list) => {
    const out = $('[data-checklist-count]', list.parentElement);
    const boxes = $$('input[type=checkbox]', list);
    const upd = () => out && (out.textContent = boxes.filter((b) => b.checked).length + ' / ' + boxes.length + ' asked');
    boxes.forEach((b) => b.addEventListener('change', upd));
  });

  /* ---------- demo-only form ---------- */
  $$('form[data-demo]').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const msg = $('[data-demo-msg]', f);
    if (msg) { msg.hidden = false; }
  }));

  /* ---------- services list click -> scroll to card ---------- */
  $$('[data-svc-target]').forEach((a) => a.addEventListener('click', (e) => {
    const t = document.getElementById(a.dataset.svcTarget);
    if (!t) return;
    e.preventDefault();
    window.__lenis ? window.__lenis.scrollTo(t, { offset: -140 }) : t.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));

  if (reduce || !window.gsap) {
    window.addEventListener('scroll', () => onScroll(window.scrollY), { passive: true });
    return;
  }

  /* ================= GSAP from here ================= */
  gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(SplitText);

  /* smooth scroll */
  if (window.Lenis) {
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    window.__lenis = lenis;
    lenis.on('scroll', (e) => { ScrollTrigger.update(); onScroll(e.scroll); });
    window.addEventListener('scroll', () => ScrollTrigger.update(), { passive: true });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2 || !$(id)) return;
      e.preventDefault(); lenis.scrollTo(id, { offset: -110 });
    }));
  } else {
    window.addEventListener('scroll', () => onScroll(window.scrollY), { passive: true });
  }

  const ease = 'power4.out';

  /* split-line headline reveals */
  const splitReveal = (el, delay = 0, trigger = true) => {
    if (!window.SplitText) return gsap.from(el, { y: 40, opacity: 0, duration: 1, ease, delay });
    const split = new SplitText(el, { type: 'lines', linesClass: 'split-line-inner', mask: 'lines' });
    return gsap.from(split.lines, {
      yPercent: 110, duration: 1.1, ease, stagger: 0.09, delay,
      scrollTrigger: trigger ? { trigger: el, start: 'top 88%', once: true } : undefined,
    });
  };

  document.fonts.ready.then(() => {
    /* hero intro timeline */
    const hero = $('[data-hero]');
    if (hero) {
      const tl = gsap.timeline({ defaults: { ease } });
      const h1 = $('[data-hero-title]', hero);
      if (h1) tl.add(splitReveal(h1, 0.1, false), 0);
      tl.from($$('[data-hero-fade]', hero), { y: 24, opacity: 0, duration: 0.9, stagger: 0.08 }, 0.45);
      tl.from($$('[data-hero-media]', hero), { scale: 0.86, opacity: 0, duration: 1.4, ease: 'expo.out' }, 0.2);
      tl.from($$('[data-chip]', hero), { y: 30, scale: 0.9, opacity: 0, duration: 0.8, stagger: 0.12, ease: 'back.out(1.6)' }, 0.8);
    }

    $$('[data-split]').forEach((el) => splitReveal(el));

    $$('[data-reveal]').forEach((el) => gsap.from(el, {
      y: 48, opacity: 0, duration: 1.1, ease,
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    }));

    $$('[data-reveal-group]').forEach((g) => gsap.from(g.children, {
      y: 56, opacity: 0, duration: 1, ease, stagger: 0.09,
      scrollTrigger: { trigger: g, start: 'top 85%', once: true },
    }));

    $$('[data-img-reveal]').forEach((el) => gsap.fromTo(el,
      { clipPath: 'inset(18% 18% 18% 18% round 32px)' },
      { clipPath: 'inset(0% 0% 0% 0% round 32px)', duration: 1.4, ease: 'expo.out',
        scrollTrigger: { trigger: el, start: 'top 85%', once: true } }));

    /* counters */
    $$('[data-count]').forEach((el) => {
      const end = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length;
      const obj = { v: 0 };
      gsap.to(obj, {
        v: end, duration: 2, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        onUpdate: () => { el.textContent = obj.v.toFixed(dec); },
      });
    });

    /* parallax */
    $$('[data-parallax]').forEach((el) => gsap.to(el, {
      yPercent: parseFloat(el.dataset.parallax || '-12'), ease: 'none',
      scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: true },
    }));

    /* process line draw */
    $$('[data-draw]').forEach((el) => gsap.fromTo(el, { scaleX: 0 }, {
      scaleX: 1, ease: 'none', transformOrigin: 'left center',
      scrollTrigger: { trigger: el.parentElement, start: 'top 75%', end: 'bottom 45%', scrub: 0.6 },
    }));

    /* pinned services: highlight active item */
    const items = $$('.svc-item');
    $$('[data-svc-card]').forEach((card, i) => {
      ScrollTrigger.create({
        trigger: card, start: 'top 55%', end: 'bottom 55%',
        onToggle: (s) => { if (s.isActive) items.forEach((it, j) => it.setAttribute('aria-current', j === i)); },
      });
      gsap.from(card, { y: 80, opacity: 0, duration: 1, ease, scrollTrigger: { trigger: card, start: 'top 90%', once: true } });
    });
    const prog = $('[data-svc-progress]');
    if (prog) gsap.fromTo(prog, { scaleY: 0 }, { scaleY: 1, ease: 'none', transformOrigin: 'top',
      scrollTrigger: { trigger: '[data-svc-cards]', start: 'top 55%', end: 'bottom 55%', scrub: true } });

    /* big footer word drift */
    $$('[data-drift]').forEach((el) => gsap.fromTo(el, { xPercent: 6 }, { xPercent: -6, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } }));

    ScrollTrigger.refresh();
  });
})();
