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
    if (!msg) return;
    const bad = $$('input[required]', f).find((i) => !i.checkValidity());
    if (bad) { bad.focus(); bad.reportValidity(); return; }
    msg.hidden = false; msg.classList.remove('hidden'); msg.classList.add('flex');
  }));

  /* ---------- blog index category filter ---------- */
  const grid = $('[data-blog-grid]');
  $$('[data-filter]').forEach((btn) => btn.addEventListener('click', () => {
    $$('[data-filter]').forEach((b) => b.classList.toggle('is-on', b === btn));
    const c = btn.dataset.filter;
    $$('[data-cat]', grid).forEach((card) => { card.style.display = c === 'All' || card.dataset.cat === c ? '' : 'none'; });
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }));

  /* ---------- article chapters: one section at a time ---------- */
  const art = $('[data-chapters]');
  const chapters = art ? $$('[data-chapter]', art) : [];
  const tabs = $$('[data-chapter-tab]');
  let chapIdx = 0;
  const showChapter = (i, scroll) => {
    if (!chapters.length) return;
    chapIdx = Math.max(0, Math.min(chapters.length - 1, i));
    chapters.forEach((c, j) => c.classList.toggle('is-current', j === chapIdx));
    tabs.forEach((t) => t.classList.toggle('is-active', +t.dataset.chapterTab === chapIdx));
    const num = $('[data-chapter-num]'); if (num) num.textContent = chapIdx + 1;
    const cb = $('[data-chapter-bar]'); if (cb) cb.style.width = ((chapIdx + 1) / chapters.length * 100) + '%';
    const chip = $('.chap-chip.is-active'); if (chip) chip.parentElement.scrollTo({ left: chip.offsetLeft - 20, behavior: scroll ? 'smooth' : 'auto' });
    if (scroll) {
      const y = art.getBoundingClientRect().top + window.scrollY - (innerWidth < 1024 ? 160 : 150);
      if (window.__lenis) { window.__lenis.resize(); window.__lenis.scrollTo(y, { duration: 0.9 }); } else window.scrollTo({ top: y, behavior: 'smooth' });
      const h = $('h2[id]', chapters[chapIdx]); if (h) history.replaceState(null, '', '#' + h.id);
      if (window.gsap) gsap.fromTo(chapters[chapIdx], { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' });
    }
    if (window.ScrollTrigger) setTimeout(() => ScrollTrigger.refresh(), 50);
  };
  if (chapters.length > 1) {
    document.documentElement.classList.add('js-chapters');
    const fromHash = location.hash && chapters.findIndex((c) => c.querySelector(location.hash.replace(/[^#\w-]/g, '')));
    showChapter(fromHash > 0 ? fromHash : 0, false);
    $$('[data-chapter-tab], [data-chapter-go]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault(); e.stopImmediatePropagation();
      showChapter(+(a.dataset.chapterTab ?? a.dataset.chapterGo), true);
    }, true));
  }

  /* ---------- article: reading progress + sticky mobile CTA ---------- */
  const bar = $('[data-progress]');
  const sticky = $('[data-sticky-cta]');
  const lead = $('#lead');
  const articleScroll = () => {
    if (bar && art) {
      const cur = chapters.length ? chapters[chapIdx] : art;
      const r = cur.getBoundingClientRect();
      const within = Math.min(1, Math.max(0, (innerHeight * 0.3 - r.top) / Math.max(1, r.height)));
      const p = chapters.length ? (chapIdx + within) / chapters.length : within;
      bar.style.transform = `scaleX(${p})`;
    }
    if (sticky && lead) {
      const past = lead.getBoundingClientRect().bottom < 0;
      const footerForm = $('#lead-footer');
      const nearEnd = footerForm && footerForm.getBoundingClientRect().top < innerHeight;
      sticky.style.transform = past && !nearEnd ? 'translateY(0)' : '';
    }
  };
  if (bar || sticky) { window.addEventListener('scroll', articleScroll, { passive: true }); articleScroll(); }

  /* ---------- services list click -> scroll to card ---------- */
  $$('[data-svc-target]').forEach((a) => a.addEventListener('click', (e) => {
    const t = document.getElementById(a.dataset.svcTarget);
    if (!t) return;
    e.preventDefault();
    window.__lenis ? window.__lenis.scrollTo(t, { offset: -140 }) : t.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));

  /* ---------- hero: rotating audience word ---------- */
  const rot = $('[data-rotator]');
  const words = rot ? rot.dataset.words.split('|') : [];

  /* ---------- hero: live activity feed ---------- */
  const feed = $('[data-feed]');
  const cycleFeed = () => {
    const items = $$('[data-feed-item]', feed);
    const nextHidden = items.find((li, i) => i >= 3);
    if (!nextHidden) return;
    const lastVisible = items[2];
    lastVisible.classList.add('hidden');
    feed.insertBefore(nextHidden, feed.firstElementChild);
    nextHidden.classList.remove('hidden');
    feed.appendChild(lastVisible);
    if (window.gsap && !reduce) gsap.from(nextHidden, { y: -18, opacity: 0, duration: 0.6, ease: 'power3.out' });
  };

  /* ---------- hero: claim moving through the pipeline ---------- */
  const stages = $$('[data-stage]');
  const pipe = $('[data-pipe]');
  const claimStatus = $('[data-claim-status]');
  const stageNames = ['Eligibility', 'Coding', 'Submitted', 'Paid'];
  let stageIdx = 0, claimNo = 20418;
  const stepPipeline = () => {
    if (!stages.length) return;
    if (stageIdx > 3) {
      stageIdx = 0; claimNo += 7;
      const lbl = claimStatus && claimStatus.parentElement.firstElementChild;
      if (lbl) lbl.textContent = 'Claim #A-' + claimNo;
    }
    stages.forEach((s, i) => { s.classList.toggle('is-done', i < stageIdx); s.classList.toggle('is-active', i === stageIdx); });
    if (pipe) pipe.style.width = (stageIdx / 3 * 75) + '%';
    if (claimStatus) {
      claimStatus.textContent = stageIdx === 3 ? 'Paid · $1,240' : stageNames[stageIdx];
      claimStatus.classList.toggle('text-crimson', stageIdx === 3);
    }
    stageIdx++;
  };
  if (pipe) pipe.style.transition = 'width .8s cubic-bezier(.4,0,.2,1)';

  if (!reduce) {
    if (rot) {
      let wi = 0;
      setInterval(() => {
        wi = (wi + 1) % words.length;
        if (window.gsap) {
          gsap.to(rot, { yPercent: -110, opacity: 0, duration: 0.35, ease: 'power2.in', onComplete: () => {
            rot.textContent = words[wi];
            gsap.fromTo(rot, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'power3.out' });
          } });
        } else rot.textContent = words[wi];
      }, 2600);
    }
    if (feed) setInterval(cycleFeed, 2800);
    if (stages.length) { stepPipeline(); setInterval(stepPipeline, 1500); }
  } else if (stages.length) {
    stageIdx = 3; stepPipeline();
  }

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
      const cards = $$('[data-card]', hero);
      if (cards.length) {
        tl.from(cards, { y: 60, opacity: 0, scale: 0.94, duration: 1.1, stagger: 0.12, ease: 'expo.out' }, 0.35);
        const line = $('[data-line]', hero);
        if (line) {
          const len = line.getTotalLength();
          tl.fromTo(line, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.8, ease: 'power2.inOut' }, 0.7);
          tl.from($('[data-area]', hero), { opacity: 0, duration: 1.2 }, 1.4);
          tl.from($('[data-dot]', hero), { scale: 0, transformOrigin: 'center', duration: 0.5, ease: 'back.out(3)' }, 2.3);
        }
        tl.fromTo($('[data-ring]', hero), { strokeDashoffset: 213.6 }, { strokeDashoffset: 8.5, duration: 1.8, ease: 'power3.out' }, 0.9);
        tl.from($('[data-appeal]', hero), { width: '0%', duration: 1.6, ease: 'power3.out' }, 1.1);
        $$('[data-count]', hero).forEach((el) => {
          const end = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length, o = { v: 0 };
          el.removeAttribute('data-count');
          tl.to(o, { v: end, duration: 1.8, ease: 'power2.out', onUpdate: () => { el.textContent = o.v.toFixed(dec); } }, 0.8);
        });

        /* pointer parallax (desktop pointers only) */
        if (window.matchMedia('(pointer: fine)').matches) {
          const layers = $$('[data-depth]', hero).map((el) => ({ el, d: parseFloat(el.dataset.depth),
            x: gsap.quickTo(el, 'x', { duration: 1, ease: 'power3.out' }), y: gsap.quickTo(el, 'y', { duration: 1, ease: 'power3.out' }) }));
          hero.addEventListener('pointermove', (e) => {
            const r = hero.getBoundingClientRect();
            const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
            layers.forEach((l) => { l.x(nx * l.d * 22); l.y(ny * l.d * 22); });
          });
          hero.addEventListener('pointerleave', () => layers.forEach((l) => { l.x(0); l.y(0); }));
        }
        /* dashboard drifts up as you scroll away (home hero only) */
        gsap.to($('[data-hero-media]', hero), { yPercent: -8, ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      }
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
