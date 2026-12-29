/* Poojitha Ramkumar portfolio
   Everything works without the CDN libraries: if Lenis or GSAP fail to load,
   or the visitor prefers reduced motion, content is simply shown in place. */
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clamp = (min, max, value) => Math.max(min, Math.min(max, value));
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const { gsap, ScrollTrigger, Lenis } = window;
  const motion = Boolean(gsap && ScrollTrigger) && !reduced;

  if (motion) {
    gsap.registerPlugin(ScrollTrigger);
    root.classList.add('motion');
  }

  /* ── Decrypt effect: text settles out of cipher characters ─────────── */
  const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#*!%&?';
  const glyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
  const scrambling = new WeakMap();
  function decrypt(el, { duration = 700, spread = 0.6 } = {}) {
    if (!motion) return;
    scrambling.get(el)?.();
    const original = el.textContent;
    const label = el.getAttribute('aria-label');
    // Real letters are measured first and every slot keeps its width, so lines never re-wrap.
    el.textContent = '';
    const slots = [];
    original.split(/(\s+)/).forEach(part => {
      if (!part.trim()) { el.append(part); return; }
      const word = document.createElement('span');
      word.className = 'dw';
      [...part].forEach(letter => {
        const slot = document.createElement('span');
        slot.className = 'dc';
        slot.textContent = letter;
        word.append(slot);
        slots.push([slot, letter]);
      });
      el.append(word);
    });
    const widths = slots.map(([slot]) => slot.getBoundingClientRect().width);
    slots.forEach(([slot], i) => { slot.style.width = `${widths[i]}px`; });
    el.setAttribute('aria-label', original);
    const started = performance.now();
    let last = 0;
    const tick = () => {
      const now = performance.now();
      const p = (now - started) / duration;
      const roll = now - last > 45;
      if (roll) last = now;
      slots.forEach(([slot, letter], i) => {
        const done = p >= (1 - spread) + spread * (i / slots.length);
        if (done) { if (slot.textContent !== letter) slot.textContent = letter; slot.classList.remove('is-cipher'); }
        else if (roll) { slot.textContent = glyph(); slot.classList.add('is-cipher'); }
      });
      if (p >= 1) finish();
    };
    const finish = () => {
      gsap.ticker.remove(tick);
      scrambling.delete(el);
      el.textContent = original;
      if (label === null) el.removeAttribute('aria-label'); else el.setAttribute('aria-label', label);
    };
    scrambling.set(el, finish);
    gsap.ticker.add(tick);
  }

  /* ── Smooth scrolling ─────────────────────────────────────────────── */
  let lenis = null;
  if (motion && Lenis) {
    lenis = new Lenis({
      duration: 1.2,
      easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true
    });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(time => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const lockScroll = () => {
    const bar = innerWidth - root.clientWidth;
    root.classList.add('is-locked');
    document.body.style.paddingRight = bar ? `${bar}px` : '';
    lenis?.stop();
  };
  const unlockScroll = () => {
    root.classList.remove('is-locked');
    document.body.style.paddingRight = '';
    lenis?.start();
  };

  const HEADER_OFFSET = 84;
  const easeInOutExpo = t =>
    t === 0 || t === 1 ? t : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;

  function scrollToSection(hash) {
    const target = $(hash);
    if (!target) return;
    const top = hash === '#home' ? 0 : target.getBoundingClientRect().top + scrollY - HEADER_OFFSET;
    if (lenis) lenis.scrollTo(top, { duration: 1.4, easing: easeInOutExpo });
    else scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
    target.focus({ preventScroll: true });
    history.replaceState(null, '', hash === '#home' ? location.pathname + location.search : hash);
  }

  document.addEventListener('click', async event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const dialog = link.closest('dialog');
    if (dialog) await closeDialog(dialog);
    scrollToSection(link.getAttribute('href'));
  });

  /* ── Active section indicator ─────────────────────────────────────── */
  const navPill = $('.nav-pill');
  const indicator = $('.nav-indicator');

  function placeIndicator() {
    const active = $('a[aria-current]', navPill);
    if (!active) { indicator.style.width = '0'; return; } // Home is the logo, not a pill entry
    indicator.style.left = `${active.offsetLeft}px`;
    indicator.style.width = `${active.offsetWidth}px`;
  }
  function setActive(name) {
    $$('[data-nav-link]').forEach(link => {
      if (link.dataset.navLink === name) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    placeIndicator();
  }
  const navObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => { if (entry.isIntersecting) setActive(entry.target.dataset.nav); });
  }, { rootMargin: '-45% 0px -55% 0px' });
  $$('[data-nav]').forEach(section => navObserver.observe(section));
  addEventListener('resize', placeIndicator);

  /* ── Header line, and the phone CV button steps aside while reading ── */
  let lastScroll = scrollY;
  const onScroll = () => {
    const y = Math.max(0, scrollY);
    root.classList.toggle('is-scrolled', y > 8);
    if (y < 80) root.classList.remove('is-reading');
    else if (Math.abs(y - lastScroll) > 6) root.classList.toggle('is-reading', y > lastScroll);
    else return;
    lastScroll = y;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ── Dialogs: mobile menu and project drawer ──────────────────────── */
  const menu = $('#menu');
  const menuButton = $('#menu-btn');
  const drawer = $('#drawer');
  const drawerBody = $('#drawer-body');

  function openDialog(dialog) {
    if (dialog.open) return;
    dialog.showModal();
    lockScroll();
    dialog.getBoundingClientRect(); // commit the closed position before animating
    dialog.classList.add('is-open');
  }
  async function closeDialog(dialog) {
    if (!dialog.open) return;
    dialog.classList.remove('is-open');
    await wait(reduced ? 0 : 420);
    if (dialog.open && !dialog.classList.contains('is-open')) dialog.close();
    unlockScroll();
  }
  [menu, drawer].forEach(dialog => {
    dialog.addEventListener('cancel', event => { event.preventDefault(); closeDialog(dialog); });
    dialog.addEventListener('close', () => {
      dialog.classList.remove('is-open');
      unlockScroll();
      menuButton.setAttribute('aria-expanded', 'false');
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog || event.target.closest('[data-close]')) closeDialog(dialog);
    });
  });
  menuButton.addEventListener('click', () => {
    menuButton.setAttribute('aria-expanded', 'true');
    openDialog(menu);
  });
  matchMedia('(min-width: 961px)').addEventListener('change', event => {
    if (event.matches) closeDialog(menu);
  });

  const projects = ['pomodoro', 'toolkit', 'prepsphere', 'tabitha', 'clunk', 'scraping', 'blog'];
  let currentProject = 0;

  function renderProject(index) {
    currentProject = (index + projects.length) % projects.length;
    drawerBody.replaceChildren($(`#detail-${projects[currentProject]}`).content.cloneNode(true));
    [...drawerBody.children].forEach((child, n) => child.style.setProperty('--n', n));
    drawerBody.scrollTop = 0;
    $('#drawer-count').textContent = `Project ${currentProject + 1} of ${projects.length}`;
  }
  function openProject(name) {
    renderProject(projects.indexOf(name));
    openDialog(drawer);
    drawerBody.focus({ preventScroll: true });
  }
  // Extension demos start as a still picture and only move when asked to.
  drawerBody.addEventListener('click', event => {
    const button = event.target.closest('.demo button');
    if (!button) return;
    const img = $('img', button.parentElement);
    img.dataset.still ??= img.getAttribute('src');
    const playing = img.getAttribute('src') === img.dataset.demo;
    img.src = playing ? img.dataset.still : img.dataset.demo;
    $('span', button).textContent = playing ? 'Play demo' : 'Stop demo';
    $('use', button).setAttribute('href', playing ? '#i-play' : '#i-pause');
  });
  $$('[data-step]', drawer).forEach(button => button.addEventListener('click', () => {
    renderProject(currentProject + Number(button.dataset.step));
  }));
  drawer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') renderProject(currentProject + 1);
    if (event.key === 'ArrowLeft') renderProject(currentProject - 1);
  });
  // The button is the accessible control; clicking the rest of the card is a shortcut.
  $$('[data-project]').forEach(card => card.addEventListener('click', event => {
    const opener = event.target.closest('[data-open]');
    if (!opener) {
      if (event.target.closest('a, button, input, label, .visual')) return;
      if (String(getSelection())) return;
    }
    openProject(card.dataset.project);
  }));

  /* ── Project filter ───────────────────────────────────────────────── */
  const bench = $('#bench');
  const stack = $('#stack');
  const cards = $$('.project', stack);
  const extras = [$('#extensions'), $('#explorations')]; // two projects each
  const filterButtons = $$('[data-filter]');
  let filterRun = 0;

  async function applyFilter(name) {
    const run = ++filterRun;
    filterButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === name)));
    const groups = [bench, ...extras];
    const fade = (from, to, y) => Promise.all(groups.map(el => el.animate(
      [{ opacity: from, transform: `translateY(${y[0]}px)` }, { opacity: to, transform: `translateY(${y[1]}px)` }],
      { duration: to ? 450 : 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: to ? 'none' : 'forwards' }
    ).finished));
    const running = () => groups.flatMap(el => el.getAnimations());

    if (!reduced) await fade(1, 0, [0, 8]);
    if (run !== filterRun) return;
    [...cards, ...extras].forEach(el => { el.hidden = name !== 'all' && el.dataset.status !== name; });
    running().forEach(animation => animation.cancel());
    bench.hidden = cards.every(card => card.hidden);
    syncBench();
    if (motion) ScrollTrigger.refresh();
    const count = cards.filter(c => !c.hidden).length + extras.filter(el => !el.hidden).length * 2;
    $('#filter-status').textContent = `Showing ${count} ${count === 1 ? 'project' : 'projects'}`;
    if (!reduced) fade(0, 1, [14, 0]);
  }
  filterButtons.forEach(button => button.addEventListener('click', () => applyFilter(button.dataset.filter)));

  /* ── The project computer ─────────────────────────────────────────────
     On wide screens one computer stays put while the projects scroll by, and
     loads each one from its floppy disk. Elsewhere every project keeps its own screen. */
  const wide = matchMedia('(min-width: 961px) and (min-height: 640px)');
  const rig = $('#rig');
  const rigScreen = $('#rig-screen');
  const loadLine = $('.rig-load', rigScreen);
  const flyer = $('#disk-fly');
  const demos = cards.map(card => {
    const visual = $('.visual', card);
    return { card, visual, home: visual.parentElement, disk: $(`[data-disk="${card.dataset.project}"]`, rig) };
  });
  let loaded = -1;
  let loading = null;
  const benchOn = () => root.classList.contains('bench-on');

  function showDemo(index) {
    demos.forEach((demo, i) => {
      demo.visual.hidden = i !== index;
      demo.disk.classList.toggle('is-loaded', i === index);
      demo.disk.setAttribute('aria-pressed', String(i === index));
      demo.card.classList.toggle('is-current', i === index);
    });
  }
  function loadProject(index) {
    if (index === loaded || !benchOn()) return;
    const demo = demos[index];
    const first = loaded < 0;
    // Finish an unfinished load at once: quick scrolling must never leave the screen half changed.
    loading?.progress(1).kill();
    loading = null;
    const old = demos[loaded]?.visual;
    loaded = index;
    if (first) { showDemo(index); return; }

    demos.forEach((d, i) => {
      d.disk.classList.toggle('is-loaded', i === index);
      d.disk.setAttribute('aria-pressed', String(i === index));
      d.card.classList.toggle('is-current', i === index);
    });
    const frame = rig.getBoundingClientRect();
    const from = $('.disk-art', demo.disk).getBoundingClientRect();
    const slot = $('.rig-slot', rig).getBoundingClientRect();
    const command = `LOAD "${demo.visual.dataset.load}"`;
    const typed = { n: 0 };
    flyer.className = `disk-art disk-fly ${[...demo.disk.classList].find(c => c.startsWith('disk--'))}`;
    gsap.set(flyer, {
      autoAlpha: 1, width: from.width, height: from.height, rotateX: 0, scaleY: 1,
      x: from.left - frame.left, y: from.top - frame.top
    });
    loading = gsap.timeline({ onComplete: () => { loading = null; } })
      .to(old, { scaleY: 0.006, duration: 0.16, ease: 'power3.in' }, 0)
      .to(old, { scaleX: 0, opacity: 0, duration: 0.12, ease: 'power2.in' }, 0.16)
      .to(flyer, { x: slot.left - frame.left + (slot.width - from.width) / 2, y: slot.top - frame.top - from.height * 0.55, duration: 0.36, ease: 'power3.inOut' }, 0)
      .to(flyer, { rotateX: 82, y: slot.top - frame.top - from.height / 2 + slot.height / 2, duration: 0.2, ease: 'power2.in' }, 0.34)
      .to(flyer, { scaleX: 0.94, autoAlpha: 0, duration: 0.12 }, 0.54)
      .to($('.rig-unit', rig), { y: 2, duration: 0.05, yoyo: true, repeat: 1 }, 0.56)
      .add(() => { gsap.set(old, { clearProps: 'transform,opacity' }); showDemo(index); }, 0.6)
      .set(demo.visual, { autoAlpha: 0 }, 0.601)
      .set(loadLine, { autoAlpha: 1 }, 0.3)
      .to(typed, { n: command.length, duration: 0.34, ease: 'none', onUpdate: () => { loadLine.textContent = `> ${command.slice(0, Math.round(typed.n))}`; } }, 0.3)
      .set(loadLine, { autoAlpha: 0 }, 0.78)
      .fromTo(demo.visual, { autoAlpha: 1, clipPath: 'inset(49% 0% 49% 0%)' }, { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: 0.42, ease: 'expo.out', clearProps: 'clipPath,opacity,visibility' }, 0.78);
    rig.classList.remove('is-reading-disk');
    void rig.offsetWidth;
    rig.classList.add('is-reading-disk');
  }
  // The project crossing the middle of the screen is the one in the drive.
  const benchObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => { if (entry.isIntersecting) loadProject(cards.indexOf(entry.target)); });
  }, { rootMargin: '-50% 0px -50% 0px' });
  cards.forEach(card => benchObserver.observe(card));

  function syncBench() {
    const on = motion && wide.matches;
    loading?.progress(1).kill();
    loading = null;
    gsap?.set(flyer, { autoAlpha: 0 });
    if (on !== benchOn()) {
      root.classList.toggle('bench-on', on);
      demos.forEach(demo => { (on ? rigScreen : demo.home).append(demo.visual); });
    }
    if (!on) {
      loaded = -1;
      demos.forEach(demo => { demo.visual.hidden = false; demo.card.classList.remove('is-current'); });
      return;
    }
    demos.forEach(demo => { demo.disk.hidden = demo.card.hidden; });
    const middle = innerHeight / 2;
    const visible = demos.map((demo, i) => i).filter(i => !demos[i].card.hidden);
    const here = visible.find(i => demos[i].card.getBoundingClientRect().bottom > middle) ?? visible.at(-1);
    loaded = -1;
    if (here !== undefined) loadProject(here);
  }
  demos.forEach(({ disk, card }) => disk.addEventListener('click', () => {
    const box = card.getBoundingClientRect();
    const top = box.top + scrollY + box.height / 2 - (innerHeight + HEADER_OFFSET - 8) / 2;
    if (lenis) lenis.scrollTo(top, { duration: 1.1, easing: easeInOutExpo });
    else scrollTo({ top, behavior: 'smooth' });
  }));

  /* ── Roadmap tabs ─────────────────────────────────────────────────── */
  const tabs = $$('.road-node');
  const roadmap = $('.roadmap');
  function selectTab(index, focus) {
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      $(`#${tab.getAttribute('aria-controls')}`).classList.toggle('is-off', !on);
    });
    roadmap.classList.toggle('at-2', index === 1);
    if (focus) tabs[index].focus();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(i));
    tab.addEventListener('keydown', event => {
      const next = { ArrowRight: (i + 1) % 2, ArrowLeft: (i + 1) % 2, Home: 0, End: 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      selectTab(next, true);
    });
  });
  selectTab(0);

  /* ── Demo: Pomodoro ───────────────────────────────────────────────── */
  (() => {
    const TOTAL = 25 * 60;
    const RING = 502.65;
    const box = $('#pomo');
    const time = $('.pomo-time', box);
    const ring = $('.ring-fill', box);
    const toggle = $('#pomo-toggle');
    let left = TOTAL;
    let endsAt = 0;
    let timer = 0;

    const draw = () => {
      const seconds = Math.ceil(left);
      time.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
      ring.style.strokeDashoffset = RING * (1 - left / TOTAL);
      $('use', toggle).setAttribute('href', timer ? '#i-pause' : '#i-play');
      toggle.setAttribute('aria-label', timer ? 'Pause timer' : 'Start timer');
    };
    const stop = () => { clearInterval(timer); timer = 0; };
    toggle.addEventListener('click', () => {
      if (timer) {
        stop();
      } else {
        endsAt = Date.now() + left * 1000;
        timer = setInterval(() => {
          left = Math.max(0, (endsAt - Date.now()) / 1000);
          if (left === 0) { stop(); left = TOTAL; showToast('Focus session complete'); }
          draw();
        }, 250);
      }
      draw();
    });
    $('#pomo-reset').addEventListener('click', () => { stop(); left = TOTAL; draw(); });
    $('#pomo-light').addEventListener('click', event => {
      const light = box.classList.toggle('is-light');
      box.classList.toggle('on-dark', !light);
      event.currentTarget.setAttribute('aria-pressed', String(light));
    });
  })();

  /* ── Demo: strength meter and SHA-256 ─────────────────────────────── */
  (() => {
    const input = $('#pw');
    const label = $('#pw-label');
    const bar = $('#pw-bar');
    const output = $('#pw-hash');
    let run = 0;

    const rate = value => {
      if (!value) return ['None', 0.04, 'var(--text-taupe)'];
      const score = [value.length >= 8, value.length >= 12, /[A-Z]/.test(value), /[a-z]/.test(value), /\d/.test(value), /[^A-Za-z0-9]/.test(value)]
        .filter(Boolean).length;
      if (score <= 2) return ['Weak', 0.25, 'var(--weak-red)'];
      if (score <= 4) return ['Fair', 0.55, 'var(--border-caramel)'];
      if (score === 5) return ['Good', 0.75, 'var(--accent-terracotta)'];
      return ['Strong', 1, 'var(--bg-ivory)'];
    };
    async function update() {
      const id = ++run;
      const [name, amount, colour] = rate(input.value);
      label.textContent = name;
      bar.style.transform = `scaleX(${amount})`;
      bar.style.backgroundColor = colour;
      if (!input.value) { output.textContent = 'Type above to see its hash.'; return; }
      if (!crypto.subtle) { output.textContent = 'Needs HTTPS or localhost.'; return; }
      const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input.value));
      if (id !== run) return;
      output.textContent = [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    input.addEventListener('input', update);
    update();
  })();

  /* ── Copy email and toast ─────────────────────────────────────────── */
  const toast = $('#toast');
  let toastTimer = 0;
  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2600);
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.cssText = 'position:fixed;top:0;opacity:0';
      document.body.append(area);
      area.select();
      const done = document.execCommand('copy');
      area.remove();
      return done;
    }
  }
  const copyButton = $('#copy-email');
  let copyTimer = 0;
  copyButton.addEventListener('click', async () => {
    const done = await copyText($('#email-text').textContent);
    copyButton.focus({ preventScroll: true });
    if (!done) { showToast('Couldn’t copy. Select the address instead.'); return; }
    showToast('Email address copied');
    const icon = $('use', copyButton);
    const text = $('span', copyButton);
    icon.setAttribute('href', '#i-check');
    text.textContent = 'Copied';
    copyButton.classList.add('is-done');
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      icon.setAttribute('href', '#i-copy');
      text.textContent = 'Copy email';
      copyButton.classList.remove('is-done');
    }, 2600);
  });

  /* ── Pointer effects ──────────────────────────────────────────────── */
  if (finePointer) {
    // The computer turns very slightly to face the pointer.
    rig.addEventListener('pointermove', event => {
      const box = rig.getBoundingClientRect();
      rig.style.setProperty('--ry', `${((event.clientX - box.left) / box.width - 0.5) * 5}deg`);
      rig.style.setProperty('--rx', `${((event.clientY - box.top) / box.height - 0.5) * -3}deg`);
    });
    rig.addEventListener('pointerleave', () => { rig.style.removeProperty('--ry'); rig.style.removeProperty('--rx'); });
  }

  if (motion && finePointer) {
    // Magnetism writes the `translate` property, leaving `transform` to CSS hover styles.
    $$('[data-magnetic]').forEach(el => {
      const strength = Number(el.dataset.magnetic) || 0.28;
      const area = el.closest('.nav-pill a, .road-node') || el;
      const offset = { x: 0, y: 0 };
      const move = (x, y, duration, ease) => gsap.to(offset, {
        x, y, duration, ease, overwrite: true,
        onUpdate: () => { el.style.translate = `${offset.x.toFixed(2)}px ${offset.y.toFixed(2)}px`; }
      });
      let box = null;
      area.addEventListener('pointerenter', () => {
        const rect = area.getBoundingClientRect();
        const shift = area === el ? offset : { x: 0, y: 0 };
        box = { x: rect.left + rect.width / 2 - shift.x, y: rect.top + rect.height / 2 - shift.y };
      });
      area.addEventListener('pointermove', event => {
        if (box) move((event.clientX - box.x) * strength, (event.clientY - box.y) * strength, 0.5, 'power3.out');
      });
      area.addEventListener('pointerleave', () => { box = null; move(0, 0, 0.9, 'elastic.out(1, 0.45)'); });
    });

    const cursor = $('#cursor');
    const pointer = { x: 0, y: 0 };
    const dot = { x: 0, y: 0 };
    let seen = false;
    addEventListener('pointermove', event => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (!seen) { Object.assign(dot, pointer); seen = true; }
      const target = event.target instanceof Element ? event.target : document.body;
      cursor.classList.add('is-on');
      cursor.classList.toggle('is-hover', Boolean(target.closest('a, button, input, [data-project]')) && !target.closest('.visual:not(:has(input))'));
      cursor.classList.toggle('is-dark', Boolean(target.closest('.on-dark')));
    }, { passive: true });
    root.addEventListener('pointerleave', () => cursor.classList.remove('is-on'));
    gsap.ticker.add(() => {
      const ease = 1 - Math.pow(1 - 0.22, gsap.ticker.deltaRatio());
      dot.x += (pointer.x - dot.x) * ease;
      dot.y += (pointer.y - dot.y) * ease;
      cursor.style.transform = `translate3d(${dot.x.toFixed(1)}px, ${dot.y.toFixed(1)}px, 0)`;
    });
  }

  /* ── Hero name: decrypt ───────────────────────────────────────────── */
  const chars = [];
  $$('[data-decrypt]').forEach(row => {
    const letters = [...row.textContent];
    row.textContent = '';
    letters.forEach(letter => {
      // Outer span carries the idle wave, inner span the hover lift.
      const outer = document.createElement('span');
      const inner = document.createElement('span');
      outer.className = 'ch';
      outer.style.setProperty('--i', chars.length);
      inner.className = 'ch-lift';
      inner.dataset.final = inner.textContent = letter;
      outer.append(inner);
      row.append(outer);
      chars.push(inner);
    });
  });
  let nameBusy = false;
  const lockSlot = el => { const slot = el.parentElement; if (!slot.style.width) slot.style.width = `${slot.getBoundingClientRect().width}px`; };
  const restore = el => { el.textContent = el.dataset.final; el.parentElement.style.width = ''; el.classList.remove('is-cipher'); };
  // Scrolling away encrypts the name letter by letter; scrolling back decrypts it.
  const order = chars.map((_, i) => ((i * 7) % chars.length) / chars.length);
  function cipherName(progress) {
    if (nameBusy) return;
    chars.forEach((el, i) => {
      if (progress > 0.12 + order[i] * 0.7) {
        lockSlot(el);
        el.textContent = glyph();
        el.classList.add('is-cipher');
      } else if (el.classList.contains('is-cipher')) restore(el);
    });
  }
  function rollLetter(el) {
    if (nameBusy || el.dataset.rolling || el.classList.contains('is-cipher')) return;
    el.dataset.rolling = '1';
    lockSlot(el);
    let n = 0;
    const timer = setInterval(() => {
      if (n++ < 6) { el.textContent = glyph(); return; }
      clearInterval(timer);
      delete el.dataset.rolling;
      if (!el.classList.contains('is-cipher')) restore(el);
    }, 45);
  }
  if (motion && finePointer) chars.forEach(el => el.parentElement.addEventListener('pointerenter', () => rollLetter(el)));

  function decryptName() {
    nameBusy = true;
    setTimeout(() => { nameBusy = false; }, 45 * (12 + chars.length * 2));
    // Hold every slot at its final width so the row does not jump about.
    const widths = chars.map(el => el.parentElement.getBoundingClientRect().width);
    chars.forEach((el, i) => {
      const slot = el.parentElement;
      slot.style.width = `${widths[i]}px`;
      let n = 0;
      const timer = setInterval(() => {
        if (n++ >= 8 + i * 2) {
          el.textContent = el.dataset.final;
          slot.style.width = '';
          clearInterval(timer);
        } else {
          el.textContent = glyph();
        }
      }, 45);
    });
  }
  async function startHero() {
    if (!motion) return;
    // Letter slots are measured, so the display font has to be in place first.
    await Promise.race([document.fonts.load('900 1em "Outfit"').catch(() => {}), wait(1500)]);
    decryptName();
    gsap.to('[data-hero-in]', { opacity: 1, y: 0, duration: 1, stagger: 0.12, delay: 0.35, ease: 'power3.out' });
  }
  if (motion) gsap.set('[data-hero-in]', { opacity: 0, y: 24 });

  /* ── Ticker ───────────────────────────────────────────────────────── */
  if (motion) {
    const ticker = $('#ticker');
    const track = $('.ticker-track', ticker);
    const group = $('.ticker-group', track);
    let groupWidth = 0;
    const fill = () => {
      $$('.ticker-group', track).slice(1).forEach(clone => clone.remove());
      groupWidth = group.offsetWidth;
      const copies = Math.ceil(innerWidth / Math.max(groupWidth, 1)) + 1;
      for (let i = 0; i < copies; i++) {
        const clone = group.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.append(clone);
      }
    };
    fill();
    document.fonts.ready.then(fill);
    addEventListener('resize', fill);

    let visible = true;
    let hovered = false;
    let velocity = 0, speed = 1, skew = 0, pos = 0, lastY = scrollY;
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(ticker);
    ticker.addEventListener('pointerenter', () => { hovered = true; });
    ticker.addEventListener('pointerleave', () => { hovered = false; });
    gsap.ticker.add(() => {
      const delta = scrollY - lastY;
      lastY = scrollY;
      velocity = velocity * 0.88 + delta * 0.12;
      if (!visible) return;
      const target = hovered ? 0 : 1 + Math.min(8, Math.abs(velocity) * 0.25);
      speed += (target - speed) * 0.1;
      skew += (clamp(-6, 6, -velocity * 0.18) - skew) * 0.1;
      pos -= speed * gsap.ticker.deltaRatio();
      if (groupWidth && -pos >= groupWidth) pos += groupWidth;
      track.style.transform = `translate3d(${pos.toFixed(2)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
    });
  }

  /* ── Scroll-linked motion ─────────────────────────────────────────── */
  function splitWords(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    return words.map((word, i) => {
      const span = document.createElement('span');
      span.textContent = word;
      if (i) el.append(' ');
      el.append(span);
      return span;
    });
  }

  function revealHeading(heading) {
    const original = heading.textContent;
    const lines = [];
    let top = null;
    splitWords(heading).forEach(word => {
      if (top === null || Math.abs(word.offsetTop - top) > 4) { lines.push([]); top = word.offsetTop; }
      lines[lines.length - 1].push(word.textContent);
    });
    heading.textContent = '';
    const inners = lines.map((words, i) => {
      const line = document.createElement('span');
      const inner = document.createElement('span');
      line.className = 'line';
      inner.textContent = words.join(' ') + (i < lines.length - 1 ? ' ' : '');
      line.append(inner);
      heading.append(line);
      return inner;
    });
    gsap.from(inners, {
      yPercent: 115, duration: 0.75, stagger: 0.08, ease: 'power3.out',
      scrollTrigger: { trigger: heading, start: 'top 92%', once: true },
      onComplete: () => { heading.textContent = original; } // free to re-wrap on resize
    });
  }

  function buildScrollMotion() {
    gsap.to('.scroll-progress', {
      scaleX: 1, ease: 'none',
      scrollTrigger: { start: 0, end: 'max', scrub: true }
    });

    gsap.to('.hero-inner', {
      opacity: 0.45, y: -28, ease: 'none',
      scrollTrigger: { start: 100, end: 520, scrub: 0.4 }
    });
    ScrollTrigger.create({ start: 60, end: () => innerHeight * 0.75, onUpdate: self => cipherName(self.progress), onLeaveBack: () => cipherName(0) });

    $$('[data-split]:not(.section-title, .contact-title)').forEach(revealHeading);
    $$('.section-title, .contact-title').forEach(title => ScrollTrigger.create({
      trigger: title, start: 'top 88%', once: true, onEnter: () => decrypt(title, { duration: 900 })
    }));

    $$('[data-words]').forEach(paragraph => {
      gsap.fromTo(splitWords(paragraph), { opacity: 0.7 }, {
        opacity: 1, ease: 'none', stagger: 0.1, duration: 0.4,
        scrollTrigger: { trigger: paragraph, start: 'top 85%', end: 'top 25%', scrub: 0.4 }
      });
    });

    gsap.set('.reveal', { opacity: 0, y: 22 });
    ScrollTrigger.batch('.reveal', {
      start: 'top 92%', once: true,
      onEnter: batch => gsap.to(batch, {
        opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', clearProps: 'transform,opacity',
        stagger: i => Math.min(i * 0.08, 0.4)
      })
    });

    $$('[data-parallax]').forEach(el => {
      const factor = Number(el.dataset.parallax);
      const travel = () => (innerHeight + el.offsetHeight) / 2 * factor;
      gsap.fromTo(el, { y: () => -travel() }, {
        y: travel, ease: 'none',
        scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: 0.5, invalidateOnRefresh: true }
      });
    });

    // Dark sections open like a curtain: inset with round corners, then full width.
    $$('[data-curtain]').forEach(el => {
      gsap.fromTo(el,
        { clipPath: 'inset(0% 4% 0% 4% round 40px 40px 0px 0px)' },
        {
          clipPath: 'inset(0% 0% 0% 0% round 0px 0px 0px 0px)', ease: 'none',
          scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'top 25%', scrub: true }
        });
    });

    buildChapters();
  }

  /* ── Experience chapters ──────────────────────────────────────────── */
  function buildChapters() {
    const box = $('#chapters');
    const list = $('.chapters-list', box);
    const chapters = $$('.chapter', list);
    const stage = $('.chapters-stage', box);
    const canvas = $('canvas', stage);
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(root);
    const paper = css.getPropertyValue('--bg-ivory').trim();
    const ink = css.getPropertyValue('--border-caramel').trim();
    const logos = chapters.map(chapter => $('img', chapter));
    const previous = document.createElement('canvas'); // what was showing when a change began
    const change = { progress: 1 };
    let current = -1;
    canvas.width = 0; // sized by the observer, and left at zero while the stage is hidden

    function paintLogo(index) {
      const size = canvas.width;
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, size, size);
      const logo = logos[index];
      if (!logo?.naturalWidth) return;
      const scale = size * Math.min(0.82 / logo.naturalWidth, 0.7 / logo.naturalHeight); // wide logos get more room
      const w = logo.naturalWidth * scale, h = logo.naturalHeight * scale;
      ctx.drawImage(logo, (size - w) / 2, (size - h) / 2, w, h);
    }
    // Halftone wipe: dots swell from the bottom up, then the next logo opens inside them.
    const CELLS = 30;
    const grain = Array.from({ length: CELLS * CELLS }, () => Math.random() * 0.22);
    function dots(phase) {
      const cell = canvas.width / CELLS;
      ctx.beginPath();
      for (let row = 0; row < CELLS; row++) {
        for (let col = 0; col < CELLS; col++) {
          const delay = (1 - row / (CELLS - 1)) * 0.38 + grain[row * CELLS + col];
          const grow = clamp(0, 1, (change.progress - delay - phase) / 0.2);
          if (!grow) continue;
          const x = (col + 0.5) * cell, y = (row + 0.5) * cell, r = grow * cell * 0.74;
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, Math.PI * 2);
        }
      }
    }
    function paint() {
      if (!canvas.width) return;
      if (change.progress >= 1) { paintLogo(current); return; }
      ctx.drawImage(previous, 0, 0);
      dots(0);
      ctx.fillStyle = ink;
      ctx.fill();
      ctx.save();
      dots(0.2);
      ctx.clip();
      paintLogo(current);
      ctx.restore();
    }
    function show(index) {
      if (index === current) return;
      const first = current < 0;
      chapters.forEach((chapter, i) => chapter.classList.toggle('is-active', i === index));
      if (canvas.width) {
        previous.width = previous.height = canvas.width;
        previous.getContext('2d').drawImage(canvas, 0, 0);
      }
      current = index;
      gsap.killTweensOf(change);
      if (first) { change.progress = 1; paint(); return; }
      decrypt($('h3', chapters[index]), { duration: 520 });
      change.progress = 0;
      gsap.to(change, { progress: 1, duration: 1.05, ease: 'power1.inOut', onUpdate: paint });
    }

    new ResizeObserver(() => {
      const size = Math.round(stage.clientWidth * Math.min(devicePixelRatio, 2));
      if (!size || size === canvas.width) return;
      canvas.width = canvas.height = size;
      change.progress = 1;
      gsap.killTweensOf(change);
      paint();
    }).observe(stage);
    logos.forEach(logo => { if (!logo.complete) logo.addEventListener('load', paint, { once: true }); });

    const fill = document.createElement('li');
    fill.className = 'chapters-fill';
    fill.setAttribute('role', 'presentation');
    fill.setAttribute('aria-hidden', 'true');
    list.append(fill);
    gsap.fromTo(fill, { scaleY: 0 }, {
      scaleY: 1, ease: 'none',
      scrollTrigger: { trigger: list, start: () => `top+=${fill.offsetTop} center`, end: 'bottom center', scrub: true, invalidateOnRefresh: true }
    });
    show(0);
    // The last chapter to have reached the middle of the screen, so a jump can never land between two.
    const pick = () => show(Math.max(0, chapters.findLastIndex(chapter => chapter.getBoundingClientRect().top <= innerHeight / 2 + 1)));
    ScrollTrigger.create({ trigger: list, start: 'top bottom', end: 'bottom top', onUpdate: pick, onRefresh: pick });
  }

  syncBench();
  wide.addEventListener('change', syncBench);

  if (motion) {
    // Line breaks and card heights depend on the web fonts, but never wait long for them.
    Promise.race([document.fonts.ready, wait(2500)]).then(() => {
      buildScrollMotion();
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
      placeIndicator();
    });
    let lastWidth = innerWidth;
    let lastHeight = innerHeight;
    let resizeTimer = 0;
    addEventListener('resize', () => {
      // Ignore the small height changes of a mobile address bar.
      if (innerWidth === lastWidth && (!wide.matches || innerHeight === lastHeight)) return;
      lastWidth = innerWidth;
      lastHeight = innerHeight;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => ScrollTrigger.refresh(), 200);
    });
  }

  window.portfolio = { $, $$, clamp, motion, gsap, glyph, decrypt, copyText, showToast, openProject, scrollToSection };

  /* ── Intro ────────────────────────────────────────────────────────── */
  (() => {
    const intro = $('#intro');
    const site = $('#site');
    if (!root.classList.contains('intro-open')) { startHero(); return; }

    const pc = $('#retro-pc');
    const openButton = $('#intro-open');
    const powerButton = $('#intro-power');
    let leaving = false;
    let scene = null;      // the 3D computer, or null for the flat drawing
    let bootable = false;
    let bootQueued = false;

    site.inert = true;
    lenis?.stop();
    scrollTo(0, 0);

    /* Three.js is fetched only here, so returning visitors never download it. */
    const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
    const THREE_HASH = 'sha384-8/hf5tabFfIo0BPku31TKUvGIKpWGYaMwNtlSNqNyZzXgZCMd4lnOGWbJElML9dv';
    async function loadThree() {
      const response = await fetch(THREE_URL, { integrity: THREE_HASH });
      const url = URL.createObjectURL(new Blob([await response.arrayBuffer()], { type: 'text/javascript' }));
      try { return await import(url); } finally { URL.revokeObjectURL(url); }
    }
    const loadScript = src => new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });

    async function prepare() {
      if (motion) {
        intro.dataset.view = 'loading';
        try {
          const parts = Promise.all([
            loadThree(), loadScript('intro3d.js'),
            Promise.race([Promise.all(['400 20px "JetBrains Mono"', '600 20px "JetBrains Mono"', '500 20px "Fraunces"', '700 20px "Manrope"'].map(f => document.fonts.load(f))), wait(1500)])
          ]);
          const loaded = await Promise.race([parts, wait(5000)]);
          if (leaving) return;
          if (loaded) scene = window.createIntroScene(loaded[0], gsap, intro);
        } catch { /* no WebGL or no network: keep the flat drawing */ }
      }
      intro.dataset.view = scene ? '3d' : 'flat';
      if (scene) {
        intro.append(powerButton, openButton); // invisible hit areas that track the model
        openButton.addEventListener('pointerenter', () => scene.hover(true));
        openButton.addEventListener('pointerleave', () => scene.hover(false));
        await Promise.race([scene.arrive({ power: powerButton, open: openButton }), wait(4000)]);
      } else if (finePointer && !reduced) {
        addEventListener('pointermove', tilt, { passive: true });
      }
      bootable = true;
      if (bootQueued) boot();
    }

    async function boot() {
      if (!bootable) { bootQueued = true; return; }
      if (leaving || intro.dataset.stage !== 'idle') return;
      intro.dataset.stage = 'boot';
      const lines = $$('.boot-line', intro);
      const bar = $('.boot-bar span', intro);
      if (scene) await scene.start();
      for (const [i, line] of lines.entries()) {
        await wait(130);
        if (leaving) return;
        line.classList.add('is-on');
        bar.style.width = `${(i + 1) / lines.length * 100}%`;
        scene?.line(i + 1, lines.length);
      }
      await wait(150);
      if (leaving) return;
      if (scene) await scene.ready();
      if (leaving) return;
      intro.dataset.stage = 'ready';
      openButton.focus({ preventScroll: true });
    }

    async function leave(zoom) {
      if (leaving) return;
      leaving = true;
      try { sessionStorage.setItem('intro-seen', '1'); } catch { /* private mode */ }
      removeEventListener('keydown', onKey);
      removeEventListener('pointermove', tilt);
      if (zoom && !reduced) {
        intro.classList.add('intro-zooming');
        if (scene) {
          await Promise.race([scene.enter(), wait(2500)]);
        } else {
          pc.style.transition = 'transform .4s';
          pc.style.transform = '';
          await wait(1100);
        }
      }
      intro.classList.add('is-leaving');
      site.inert = false;
      unlockScroll();
      startHero();
      await wait(450);
      scene?.dispose();
      root.classList.remove('intro-open');
      intro.remove();
      $('#home').focus({ preventScroll: true });
    }

    function onKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey || ['Tab', 'Shift'].includes(event.key)) return;
      if (event.key === 'Escape') { leave(false); return; }
      if (!event.repeat) scene?.press(event);
      if (event.target.closest?.('button') && ['Enter', ' '].includes(event.key)) return; // native click
      if (intro.dataset.stage === 'idle') { event.preventDefault(); boot(); }
      else if (intro.dataset.stage === 'ready' && event.key === 'Enter') leave(true);
    }
    function tilt(event) {
      const box = pc.parentElement.getBoundingClientRect();
      const dx = (event.clientX - (box.left + box.width / 2)) / (innerWidth / 2);
      const dy = (event.clientY - (box.top + box.height / 2)) / (innerHeight / 2);
      pc.style.transform = `rotateX(${clamp(-8, 8, -dy * 8)}deg) rotateY(${clamp(-10, 10, dx * 10)}deg)`;
    }

    addEventListener('keydown', onKey);
    intro.addEventListener('click', event => { if (!event.target.closest('#intro-skip')) boot(); });
    openButton.addEventListener('click', event => { event.stopPropagation(); leave(true); });
    $('#intro-skip').addEventListener('click', () => leave(false));
    prepare();
  })();
})();
