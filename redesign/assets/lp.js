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

  /* ---------- multi-step form ---------- */
  const form = $('[data-lp-form]');
  if (form) {
    Object.entries(attr).forEach(([k, v]) => { const i = form.elements[k]; if (i) i.value = v; });
    const steps = $$('[data-step]', form);
    const bar = $('[data-step-bar]', form), label = $('[data-step-label]', form);
    let cur = 1;
    const go = (n) => {
      cur = n;
      steps.forEach((s) => s.classList.toggle('hidden', +s.dataset.step !== n));
      bar.style.width = (n / 3 * 100) + '%';
      label.textContent = 'Step ' + n + ' of 3';
      const first = $('[data-step="' + n + '"] input, [data-step="' + n + '"] button', form);
      if (n === 3 && first && window.matchMedia('(pointer: fine)').matches) first.focus({ preventScroll: true });
      track('lp_form_step', { step: n });
      if (window.gsap) gsap.from($('[data-step="' + n + '"]', form), { x: 24, opacity: 0, duration: 0.45, ease: 'power3.out' });
    };
    $$('[data-field]', form).forEach((group) => {
      $$('[data-choice]', group).forEach((btn) => btn.addEventListener('click', () => {
        $$('[data-choice]', group).forEach((b) => b.classList.toggle('is-selected', b === btn));
        form.elements[group.dataset.field].value = btn.dataset.choice;
        if (cur === 1) track('lp_form_start', { org: btn.dataset.choice });
        setTimeout(() => go(cur + 1), 180);
      }));
    });
    $$('[data-back]', form).forEach((b) => b.addEventListener('click', () => go(Math.max(1, cur - 1))));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const bad = $$('[data-step="3"] input[required]', form).find((i) => !i.checkValidity());
      if (bad) { bad.reportValidity(); return; }
      const data = Object.fromEntries(new FormData(form).entries());
      // Lead event for GTM -> Google Ads conversion. No PHI is collected on this form.
      track('generate_lead', { form_id: 'lp-rcm', org: data.org, collections: data.collections, health_score: data.health_score || '', landing_variant: data.landing_variant });
      // Production: POST `data` to the lead endpoint, then redirect to /thank-you for a clean conversion URL.
      const t = $('[data-thanks]', form);
      $$('[data-step]', form).forEach((el) => el.classList.add('hidden'));
      $('[data-step-bar]', form).parentElement.classList.add('hidden');
      $$(':scope > ul, :scope > div:first-child', form).forEach((el) => el.classList.add('hidden'));
      t.classList.remove('hidden', 'absolute', '-inset-3', 'p-3'); t.classList.add('flex');
      const sticky = $('[data-sticky-cta]'); if (sticky) sticky.remove();
    });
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
