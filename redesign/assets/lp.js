/* INF Healthcare ad landing page: attribution, keyword-matched headline, multi-step form,
   RCM health check, conversion events. Events go to window.dataLayer for GTM / Google Ads. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  window.dataLayer = window.dataLayer || [];
  const track = (event, data = {}) => window.dataLayer.push(Object.assign({ event }, data));

  /* ---------- attribution: keep gclid / UTMs for the whole visit ---------- */
  const qs = new URLSearchParams(location.search);
  const KEYS = ['gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'kw'];
  const attr = {};
  KEYS.forEach((k) => {
    let v = qs.get(k);
    try { if (v) sessionStorage.setItem('inf_' + k, v); else v = sessionStorage.getItem('inf_' + k); } catch (e) {}
    if (v) attr[k] = v;
  });

  /* ---------- ad mode: paid visitors get a distraction-free page (no menu, no exit links) ---------- */
  const paid = attr.gclid || attr.gbraid || attr.wbraid || /^(cpc|ppc|paid|paidsearch|display)$/i.test(attr.utm_medium || '');
  if (paid) {
    document.documentElement.classList.add('ad-mode');
    const logo = $('header a[aria-label="INF Healthcare home"]');
    if (logo) { logo.removeAttribute('href'); logo.setAttribute('aria-disabled', 'true'); }
  }

  /* ---------- keyword-matched headline (message match with the ad) ----------
     Final URL suffix in Google Ads:  kw={keyword}&utm_term={keyword}
     Only whitelisted headlines are ever shown; the raw keyword is never printed. */
  const kw = (attr.kw || attr.utm_term || '').toLowerCase();
  const variants = [
    { test: /(dme|hme|durable)/, html: 'DME &amp; HME revenue cycle management that <span class="text-mint">pays for itself.</span>', id: 'dme' },
    { test: /(outsourc|offshore|india)/, html: 'Outsource your revenue cycle to a team that <span class="text-mint">pays for itself.</span>', id: 'outsource' },
    { test: /(compan|service|vendor|firm|provider)/, html: 'Revenue cycle management services that <span class="text-mint">pay for themselves.</span>', id: 'services' },
    { test: /(medical billing|billing)/, html: 'Medical billing &amp; RCM that <span class="text-mint">pays for itself.</span>', id: 'billing' },
  ];
  const h1 = $('[data-dki]');
  const match = kw && variants.find((v) => v.test.test(kw));
  if (h1 && match) h1.innerHTML = match.html;
  attr.landing_variant = match ? match.id : 'default';

  /* ---------- two-step form: contact first (the lead), details second (qualification) ---------- */
  const form = $('[data-lp-form]');
  if (form) {
    Object.entries(attr).forEach(([k, v]) => { const i = form.elements[k]; if (i) i.value = v; });
    if (match && match.id === 'dme' && form.elements.specialty) form.elements.specialty.value = 'DME / HME supplier';
    const bar = $('[data-step-bar]', form), label = $('[data-step-label]', form);
    const s1 = $('[data-step="1"]', form), s2 = $('[data-step="2"]', form);
    let started = false;
    $$('input', s1).forEach((i) => i.addEventListener('input', () => { if (!started) { started = true; track('lp_form_start'); } }));

    $$('[data-chips]', form).forEach((g) => $$('[data-chip-val]', g).forEach((b) => b.addEventListener('click', () => {
      const on = !b.classList.contains('is-selected');
      $$('[data-chip-val]', g).forEach((x) => x.classList.remove('is-selected'));
      b.classList.toggle('is-selected', on);
      form.elements[g.dataset.chips].value = on ? b.dataset.chipVal : '';
    })));

    const payload = () => Object.fromEntries(new FormData(form).entries());
    const done = (qualified) => {
      const d = payload();
      if (qualified) track('lead_qualified', { form_id: 'lp-rcm', specialty: d.specialty || '', claim_volume: d.claim_volume || '', denial_rate: d.denial_rate || '' });
      // Production: PATCH the lead created in step 1 with these details, then go to /thank-you.
      $$('[data-step], [data-form-head], [data-form-trust]', form).forEach((el) => el.classList.add('hidden'));
      const fn = $('[data-first-name]', form); if (fn && d.name) fn.textContent = d.name.trim().split(/\s+/)[0] + ', you’re';
      const t = $('[data-thanks]', form); t.classList.remove('hidden'); t.classList.add('flex');
      if (window.gsap) gsap.from(t, { y: 16, opacity: 0, duration: 0.5, ease: 'power3.out' });
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const bad = $$('input[required]', s1).find((i) => !i.checkValidity());
      if (bad) { bad.reportValidity(); return; }
      const d = payload();
      // Step 1 is the conversion: name, phone, business and email are captured even if step 2 is skipped.
      track('generate_lead', { form_id: 'lp-rcm', landing_variant: d.landing_variant, health_score: d.health_score || '' });
      // Production: POST `d` to the lead endpoint here.
      s1.classList.add('hidden'); s2.classList.remove('hidden');
      bar.style.width = '100%'; label.textContent = 'Step 2 of 2 (optional)';
      if (window.gsap) gsap.from(s2, { x: 24, opacity: 0, duration: 0.45, ease: 'power3.out' });
      const sticky = $('[data-sticky-cta]'); if (sticky) sticky.remove();
    });
    $('[data-finish]', form).addEventListener('click', () => done(true));
    $('[data-skip]', form).addEventListener('click', () => { track('lead_details_skipped'); done(false); });
  }

  /* ---------- RCM health check ---------- */
  const health = $('[data-health]');
  if (health) {
    let reported = false;
    const msgs = [
      'Every number is on target. An audit can still find underpayments and missed charges.',
      'One KPI is off benchmark. It usually points to a single step failing upstream.',
      'Two KPIs off benchmark usually means one upstream step is failing. That is very fixable.',
      'Three KPIs off benchmark: revenue is leaking at more than one step of your cycle.',
      'All four KPIs off benchmark: your revenue cycle needs attention, and fast.',
    ];
    const run = (user) => {
      let below = 0;
      if (!user) {
        $$('[data-kpi]', health).forEach((k) => { $('[data-kpi-val]', k).textContent = $('input', k).value; });
        return;
      }
      $$('[data-kpi]', health).forEach((k) => {
        const inp = $('input', k), v = +inp.value, t = +k.dataset.target, ok = k.dataset.dir === 'lower' ? v <= t : v >= t;
        $('[data-kpi-val]', k).textContent = v;
        const f = $('[data-kpi-flag]', k);
        f.textContent = ok ? '✓ On target' : '! Below benchmark';
        f.className = 'pill !text-[11px] ' + (ok ? 'bg-mint/25 text-mint' : 'bg-crimson/80 text-white');
        if (!ok) below++;
      });
      $('[data-health-score]').textContent = below;
      $('[data-health-msg]').textContent = msgs[below];
      if (form && form.elements.health_score) form.elements.health_score.value = below + '/4 below benchmark';
      if (user && !reported) { reported = true; track('health_check_used'); }
    };
    $$('input', health).forEach((i) => i.addEventListener('input', () => run(true)));
    run(false);
    const cta = $('[data-health-cta]');
    if (cta) cta.addEventListener('click', () => track('health_check_cta', { below: $('[data-health-score]').textContent }));
  }

  /* ---------- click tracking (calls, Calendly) ---------- */
  $$('[data-track]').forEach((a) => a.addEventListener('click', () => track(a.dataset.track, { location: a.closest('section,header,footer,[data-sticky-cta]') ? (a.closest('section,header,footer,[data-sticky-cta]').tagName.toLowerCase()) : '' })));

  /* ---------- sticky mobile bar: hidden while the form is on screen ---------- */
  const sticky = $('[data-sticky-cta]'), audit = $('#audit');
  if (sticky && audit) {
    const io = new IntersectionObserver(([e]) => {
      const below = e.boundingClientRect.top < 0;
      sticky.style.transform = !e.isIntersecting && below ? 'translateY(0)' : '';
    });
    io.observe(audit);
  }
})();
