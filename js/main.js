/* KOLMAN GRAINS: main.js
   Loaded with `defer` on every page. Each init function looks for its own
   markup and returns quietly when the page does not use it. No dependencies. */
(function () {
  'use strict';

  const root = document.documentElement;
  if (root.dataset.kgReady) return;            // never bind listeners twice
  root.dataset.kgReady = 'true';
  root.classList.remove('no-js');

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = window.matchMedia('(min-width: 1025px)');

  /* ── Header and navigation ─────────────────────────────────────────────── */
  function initNavigation() {
    const header = $('.site-header');
    const nav = $('#site-nav');
    const menuBtn = $('.menu-btn');
    if (!header || !nav || !menuBtn) return;

    const toggles = $$('.nav__toggle', nav);
    const outside = $$('main, .site-footer, .skip-link');

    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const setPanel = (toggle, open) => toggle.setAttribute('aria-expanded', String(open));
    const closePanels = except => toggles.forEach(t => { if (t !== except) setPanel(t, false); });

    const setMenu = open => {
      menuBtn.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
      document.body.classList.toggle('menu-open', open);
      outside.forEach(el => { el.inert = open; });   // keep focus inside the open menu
      if (!open) closePanels();
    };
    menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));

    toggles.forEach(toggle => {
      const item = toggle.closest('.nav__item');
      let openedByHover = 0;
      let leaveTimer;

      toggle.addEventListener('click', () => {
        // A mouse click straight after hover-open should not close the panel.
        if (Date.now() - openedByHover < 400) return;
        const open = toggle.getAttribute('aria-expanded') !== 'true';
        closePanels(toggle);
        setPanel(toggle, open);
      });

      item.addEventListener('pointerenter', e => {
        if (e.pointerType !== 'mouse' || !desktop.matches) return;
        clearTimeout(leaveTimer);
        if (toggle.getAttribute('aria-expanded') === 'true') return;
        openedByHover = Date.now();
        closePanels(toggle);
        setPanel(toggle, true);
      });
      item.addEventListener('pointerleave', e => {
        if (e.pointerType !== 'mouse' || !desktop.matches) return;
        leaveTimer = setTimeout(() => setPanel(toggle, false), 180);
      });
      item.addEventListener('focusout', e => {
        if (desktop.matches && e.relatedTarget && !item.contains(e.relatedTarget)) setPanel(toggle, false);
      });
    });

    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      const open = toggles.find(t => t.getAttribute('aria-expanded') === 'true');
      if (open) {
        const hadFocus = open.closest('.nav__item').contains(document.activeElement);
        setPanel(open, false);
        if (hadFocus) open.focus();
      } else if (nav.classList.contains('is-open')) {
        setMenu(false);
        menuBtn.focus();
      }
    });
    document.addEventListener('click', e => { if (desktop.matches && !nav.contains(e.target)) closePanels(); });
    // Same-page links (contact.html#faq from the contact page) must also close it.
    nav.addEventListener('click', e => {
      if (!e.target.closest('a')) return;
      if (nav.classList.contains('is-open')) setMenu(false); else closePanels();
    });
    desktop.addEventListener('change', () => setMenu(false));
  }

  /* ── Tabs (WAI-ARIA tabs pattern, automatic activation) ────────────────── */
  function initTabs() {
    $$('[data-tabs]').forEach(group => {
      const tabs = $$('[role="tab"]', group);
      const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
      const media = $$('[data-tab-media]', group);
      const isHero = group.hasAttribute('data-tabs-stacked');   // panels share one grid cell

      const select = (index, focus) => {
        tabs.forEach((tab, i) => {
          const on = i === index;
          tab.setAttribute('aria-selected', String(on));
          tab.tabIndex = on ? 0 : -1;
          panels[i].classList.toggle('is-active', on);
          if (!isHero) panels[i].hidden = !on;
          if (media[i]) media[i].classList.toggle('is-active', on);
        });
        if (focus) tabs[index].focus();
      };
      tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => select(i));
        tab.addEventListener('keydown', e => {
          const next = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
          if (next === undefined) return;
          e.preventDefault();
          select(next, true);
        });
      });

      const fromHash = () => {
        const i = panels.findIndex(p => '#' + p.id === location.hash);
        if (i < 0) return;
        select(i);
        group.scrollIntoView();
      };
      if (!isHero) { window.addEventListener('hashchange', fromHash); fromHash(); }
    });
  }

  /* ── Carousel (native scroll-snap, enhanced with buttons and dots) ─────── */
  function initCarousels() {
    $$('[data-carousel]').forEach(carousel => {
      const view = $('.carousel__viewport', carousel);
      const slides = Array.from(view.children);
      const prev = $('[data-carousel-prev]', carousel);
      const next = $('[data-carousel-next]', carousel);
      const dots = $('.carousel__dots', carousel);
      let positions = [];
      let current = 0;

      const go = i => view.scrollTo({ left: positions[Math.max(0, Math.min(i, positions.length - 1))], behavior: reducedMotion.matches ? 'auto' : 'smooth' });

      const update = () => {
        const x = view.scrollLeft;
        current = positions.reduce((best, p, i) => (Math.abs(p - x) < Math.abs(positions[best] - x) ? i : best), 0);
        Array.from(dots.children).forEach((d, i) => d.setAttribute('aria-current', String(i === current)));
        prev.setAttribute('aria-disabled', String(current === 0));
        next.setAttribute('aria-disabled', String(current === positions.length - 1));
      };

      const build = () => {
        const max = view.scrollWidth - view.clientWidth;
        const start = slides[0].offsetLeft;
        positions = [...new Set(slides.map(s => Math.round(Math.min(s.offsetLeft - start, max))))];
        dots.replaceChildren(...positions.map((_, i) => {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'carousel__dot';
          dot.setAttribute('aria-label', 'Go to position ' + (i + 1) + ' of ' + positions.length);
          dot.addEventListener('click', () => go(i));
          return dot;
        }));
        update();
      };

      let queued = false;
      view.addEventListener('scroll', () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; update(); });
      }, { passive: true });
      prev.addEventListener('click', () => go(current - 1));
      next.addEventListener('click', () => go(current + 1));
      new ResizeObserver(build).observe(view);
      build();
    });
  }

  /* ── Counters: the real value is in the HTML, this only animates to it ─── */
  function initCounters() {
    const counters = $$('[data-count]');
    if (!counters.length || reducedMotion.matches) return;
    const run = el => {
      const target = parseFloat(el.dataset.count);
      const decimals = (el.dataset.count.split('.')[1] || '').length;
      const started = performance.now();
      const tick = now => {
        const t = Math.min((now - started) / 1200, 1);
        el.textContent = (target * (1 - Math.pow(1 - t, 3))).toFixed(decimals);
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      seen.unobserve(entry.target);
      run(entry.target);
    }), { threshold: 0.6 });
    counters.forEach(el => seen.observe(el));
  }

  /* ── Scroll reveal: only for blocks that start below the fold ──────────── */
  function initReveal() {
    if (reducedMotion.matches) return;
    const items = $$('[data-reveal]').filter(el => el.getBoundingClientRect().top > window.innerHeight);
    if (!items.length) return;
    const seen = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      seen.unobserve(entry.target);
    }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach(el => { el.classList.add('reveal'); seen.observe(el); });
  }

  /* ── Knowledge centre filters (state kept in the URL) ──────────────────── */
  function initLearnFilters() {
    const wrap = $('[data-learn]');
    if (!wrap) return;
    const buttons = $$('[data-filter-type]', wrap);
    const topic = $('#topic', wrap);
    const cards = $$('[data-type]', wrap);
    const status = $('.filters__status', wrap);
    const empty = $('[data-learn-empty]', wrap);
    const reset = $('[data-learn-reset]', wrap);
    const state = { type: 'all', topic: 'all' };

    const apply = push => {
      let shown = 0;
      cards.forEach(card => {
        const match = (state.type === 'all' || card.dataset.type === state.type) &&
          (state.topic === 'all' || card.dataset.topic.split(' ').includes(state.topic));
        card.hidden = !match;
        if (match) shown += 1;
      });
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filterType === state.type)));
      topic.value = state.topic;
      status.textContent = 'Showing ' + shown + ' of ' + cards.length + ' resources';
      empty.hidden = shown > 0;
      reset.hidden = state.type === 'all' && state.topic === 'all';
      if (push) {
        const url = new URL(location.href);
        Object.entries(state).forEach(([k, v]) => (v === 'all' ? url.searchParams.delete(k) : url.searchParams.set(k, v)));
        history.replaceState(null, '', url);
      }
    };

    const params = new URLSearchParams(location.search);
    if (buttons.some(b => b.dataset.filterType === params.get('type'))) state.type = params.get('type');
    if (Array.from(topic.options).some(o => o.value === params.get('topic'))) state.topic = params.get('topic');

    buttons.forEach(b => b.addEventListener('click', () => { state.type = b.dataset.filterType; apply(true); }));
    topic.addEventListener('change', () => { state.topic = topic.value; apply(true); });
    reset.addEventListener('click', () => {
      state.type = state.topic = 'all';
      apply(true);
      buttons[0].focus();
    });
    apply(false);
  }

  /* ── Enquiry form ──────────────────────────────────────────────────────── */
  function initEnquiryForm() {
    const form = $('[data-enquiry]');
    if (!form) return;
    const fields = $$('input:not([type="hidden"]), select, textarea', form).filter(f => !f.closest('.form__trap'));
    const status = $('.form__status', form);
    const button = $('[type="submit"]', form);
    const label = button.textContent;
    let sending = false;

    // Links such as contact.html?interest=Grain+Drying&about=Request+a+quote
    const params = new URLSearchParams(location.search);
    [['interest', '#interest'], ['about', '#enquiry-subject']].forEach(([key, sel]) => {
      const select = $(sel, form);
      if (Array.from(select.options).some(o => o.value && o.value === params.get(key))) select.value = params.get(key);
    });

    form.noValidate = true;     // our messages replace the browser bubbles

    const messageFor = f => {
      const name = f.dataset.label;
      if (f.required && !f.value.trim()) return (f.tagName === 'SELECT' ? 'Choose ' : 'Enter ') + name + '.';
      if (f.type === 'email' && f.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(f.value.trim())) return 'Enter an email address in the format name@example.com.';
      if (f.type === 'tel' && f.value.trim() && !/^\+?[\d\s().-]{7,20}$/.test(f.value.trim())) return 'Enter a phone number using digits, for example with the country code first.';
      if (f.minLength > 0 && f.value.trim().length < f.minLength) return 'Give a little more detail, at least ' + f.minLength + ' characters.';
      return '';
    };
    const show = (f, message) => {
      const id = f.id + '-error';
      let el = document.getElementById(id);
      if (message && !el) {
        el = document.createElement('p');
        el.id = id;
        el.className = 'field__error';
        f.after(el);
      }
      if (message) {
        el.textContent = message;
        f.setAttribute('aria-invalid', 'true');
        f.setAttribute('aria-describedby', [f.dataset.hint, id].filter(Boolean).join(' '));
      } else {
        if (el) el.remove();
        f.removeAttribute('aria-invalid');
        if (f.dataset.hint) f.setAttribute('aria-describedby', f.dataset.hint); else f.removeAttribute('aria-describedby');
      }
      return !message;
    };
    fields.forEach(f => {
      f.addEventListener('blur', () => { if (f.value.trim()) show(f, messageFor(f)); });
      f.addEventListener('input', () => { if (f.getAttribute('aria-invalid')) show(f, messageFor(f)); });
    });

    const setStatus = (title, body, items) => {
      const h = document.createElement('h3');
      h.textContent = title;
      const p = document.createElement('p');
      p.textContent = body;
      status.replaceChildren(h, p);
      if (items) {
        const ul = document.createElement('ul');
        items.forEach(f => {
          const a = document.createElement('a');
          a.href = '#' + f.id;
          a.textContent = messageFor(f);
          a.addEventListener('click', e => { e.preventDefault(); f.focus(); });
          const li = document.createElement('li');
          li.append(a);
          ul.append(li);
        });
        status.append(ul);
      }
      status.hidden = false;
      status.focus();
    };

    const setSending = on => {
      sending = on;
      button.setAttribute('aria-disabled', String(on));
      if (on) {
        const spin = document.createElement('span');
        spin.className = 'spinner';
        spin.setAttribute('aria-hidden', 'true');
        button.replaceChildren(spin, 'Sending your enquiry');
      } else button.textContent = label;
    };

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (sending) return;
      status.hidden = true;
      const invalid = fields.filter(f => !show(f, messageFor(f)));
      if (invalid.length) {
        setStatus('Please check the form', invalid.length === 1 ? 'One field needs attention:' : invalid.length + ' fields need attention:', invalid);
        return;
      }
      setSending(true);
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), 20000);
      try {
        const res = await fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(new FormData(form)).toString(),
          signal: abort.signal
        });
        /* Netlify answers 404 when the form is not registered, and stamps every
           response with x-nf-request-id. A plain web server can answer 200 to
           this request without storing anything, so a missing stamp is a failure:
           the visitor must never be told an enquiry was sent when it was not. The
           platform server confirms with x-enquiry-reference instead. */
        if (!res.ok || !(res.headers.get('x-nf-request-id') || res.headers.get('x-enquiry-reference'))) throw new Error('Form endpoint answered ' + res.status);
        const done = $('.form-success');
        form.hidden = true;
        done.hidden = false;
        done.focus();
        form.reset();
      } catch (err) {
        const offline = navigator.onLine === false;
        setStatus('Your enquiry was not sent', offline
          ? 'You appear to be offline. Everything you typed is still here, so reconnect and send it again.'
          : 'Something went wrong on our side. Everything you typed is still here. Please wait a moment and send it again.');
      } finally {
        clearTimeout(timer);
        setSending(false);
      }
    });
  }

  [initNavigation, initTabs, initCarousels, initCounters, initReveal, initLearnFilters, initEnquiryForm].forEach(init => init());
}());
