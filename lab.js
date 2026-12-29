/* The hands-on pieces: hanging mobile, skill keys and terminal.
   They need no libraries; motion is added only when script.js says it is on. */
(() => {
  'use strict';

  const { $, $$, motion, gsap, glyph, decrypt, copyText, showToast, openProject, scrollToSection } = window.portfolio;
  /* ── Hanging mobile ───────────────────────────────────────────────────
     Seven hobbies on balanced arms. Each arm's pivot is placed by the law of
     the lever from the weights below it, so it hangs level at rest, and a nudge
     to one piece travels through the rest. */
  (() => {
    const svg = $('#mobile svg');
    const front = $('.mob-front', svg);
    const shade = $('.mob-shade', svg);
    const NS = 'http://www.w3.org/2000/svg';
    const GRAVITY = 1100, WIRE = 0.25, DROP = 13; // arm ends sit a little below the pivot, which keeps it stable

    // piece: [hobby, weight, thread length to the middle of the shape]; arm: { span, thread, left, right }
    const design = { span: 262, thread: 92, left:
      { span: 176, thread: 40, left: ['Biking', 1.7, 118], right:
        { span: 92, thread: 92, left: ['Drawing', 0.8, 96], right: ['Badminton', 0.9, 70] } }, right:
      { span: 196, thread: 78, left:
        { span: 112, thread: 206, left: ['Travel', 0.9, 66], right: ['Photography', 1.4, 104] }, right:
        { span: 88, thread: 56, left: ['Swimming', 1.1, 66], right: ['Hiking', 1.3, 158] } } };

    const arms = [], pieces = [];
    const weigh = node => Array.isArray(node) ? node[1] : WIRE + weigh(node.left) + weigh(node.right);
    const make = (name, className, parent) => {
      const el = document.createElementNS(NS, name);
      el.setAttribute('class', className);
      parent.append(el);
      return el;
    };
    const both = (name, className) => [make(name, className, shade), make(name, className, front)];
    // hook: where this node hangs from. An arm body turns about its pivot; a piece is a weight on a thread.
    function hang(node, hook) {
      const [hx, hy] = hook.at();
      if (Array.isArray(node)) {
        const [name, mass, length] = node;
        const thread = both('path', 'mob-thread');
        const groups = [shade, front].map(layer => {
          const g = make('g', 'mob-piece', layer);
          g.append($(`#mob-${name.toLowerCase()}`).content.querySelector('g').cloneNode(true));
          return g;
        });
        pieces.push({ name, mass, length, hook, thread, groups, x: hx, y: hy + length, vx: 0, vy: 0, turn: 0, spin: 0, seed: pieces.length * 1.9 });
        return;
      }
      const l = weigh(node.left), r = weigh(node.right);
      const arm = { mass: WIRE, inertia: WIRE * node.span ** 2 / 12, length: node.thread, hook, a: -node.span * r / (l + r), b: node.span * l / (l + r),
        x: hx, y: hy + node.thread, angle: 0, vx: 0, vy: 0, va: 0, turn: 0, seed: arms.length * 2.3, thread: both('path', 'mob-thread'), wire: both('path', 'mob-wire') };
      arms.push(arm);
      const end = key => ({ arm, key, at: () => [arm.x + arm[key] * Math.cos(arm.angle) - DROP * Math.sin(arm.angle), arm.y + arm[key] * Math.sin(arm.angle) + DROP * Math.cos(arm.angle)] });
      hang(node.left, end('a'));
      hang(node.right, end('b'));
    }
    hang(design, { at: () => [272, 0] });
    const bodies = [...arms, ...pieces];

    /* Physics: many tiny steps, each pulling every thread back to its length. */
    let held = null, target = null, clock = 0;
    function step(h) {
      const breeze = Math.sin(clock * 0.7) * 14 + Math.sin(clock * 1.9) * 7;
      const drag = Math.exp(-0.85 * h);
      for (const b of bodies) {
        b.ox = b.x; b.oy = b.y;
        b.vy += GRAVITY * h;
        if (b.groups) b.vx += breeze * Math.sin(b.seed + clock * 0.4) * h;
        if (b === held) {
          let fx = (target[0] - b.x) * 420 - b.vx * 26, fy = (target[1] - b.y) * 420 - b.vy * 26;
          const f = Math.hypot(fx, fy), cap = Math.min(1, 9000 / (f || 1)); // a firm pull, never enough to tear it down
          b.vx += fx * cap * h; b.vy += fy * cap * h;
        }
        b.vx *= drag; b.vy *= drag;
        b.x += b.vx * h; b.y += b.vy * h;
        if (b.wire) { b.va *= drag; b.oa = b.angle; b.angle += b.va * h; }
      }
      for (const b of bodies) {
        const [hx, hy] = b.hook.at(), dx = b.x - hx, dy = b.y - hy, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d, off = d - b.length;
        const arm = b.hook.arm;
        let lever = 0, share = 1 / b.mass;
        if (arm) { lever = (hx - arm.x) * ny - (hy - arm.y) * nx; share += 1 / arm.mass + lever * lever / arm.inertia; }
        const pull = off / share;
        b.x -= nx * pull / b.mass; b.y -= ny * pull / b.mass;
        if (arm) { arm.x += nx * pull / arm.mass; arm.y += ny * pull / arm.mass; arm.angle += lever * pull / arm.inertia; }
      }
      for (const b of bodies) {
        b.vx = (b.x - b.ox) / h; b.vy = (b.y - b.oy) / h;
        if (b.wire) b.va = (b.angle - b.oa) / h;
      }
      clock += h;
    }

    /* Drawing: arms and shapes also turn slowly about their threads, so they foreshorten like the real thing. */
    const n = value => value.toFixed(1);
    const set = (pair, name, value) => pair.forEach(el => el.setAttribute(name, value));
    function draw() {
      for (const b of bodies) {
        const [hx, hy] = b.hook.at();
        const from = b.hook.arm ? b.hook.arm.ends[b.hook.key] : [272, 0];
        const x = from[0] + b.x - hx, y = from[1] + b.y - hy;
        b.shift = [x - b.x, y - b.y];
        if (b.wire) {
          const c = Math.cos(b.angle), s = Math.sin(b.angle), flat = Math.cos(b.turn);
          const end = v => [x + (v * c - DROP * s) * flat, y + v * s + DROP * c];
          b.ends = { a: end(b.a), b: end(b.b) };
          const u = -b.a / (b.b - b.a), k = 2 * u * (1 - u), [p, q] = [b.ends.a, b.ends.b];
          const bend = i => ([x, y][i] - (1 - u) ** 2 * p[i] - u * u * q[i]) / k;
          set(b.wire, 'd', `M${n(p[0])} ${n(p[1])}Q${n(bend(0))} ${n(bend(1))} ${n(q[0])} ${n(q[1])}`);
          set(b.thread, 'd', `M${n(from[0])} ${n(from[1])}L${n(x)} ${n(y)}`);
        } else {
          const lean = Math.atan2(from[0] - x, y - from[1]) * 180 / Math.PI;
          const flat = Math.cos(b.turn);
          set(b.thread, 'd', `M${n(from[0])} ${n(from[1])}L${n(x)} ${n(y)}`);
          set(b.groups, 'transform', `translate(${n(x)} ${n(y)}) rotate(${n(lean)}) scale(${(Math.abs(flat) < 0.06 ? 0.06 : flat).toFixed(3)} 1)`);
        }
      }
    }
    draw();
    if (!motion) return;

    let frame = 0, last = 0, seen = false;
    function tick(now) {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(1 / 30, (now - last) / 1000);
      last = now;
      if (dt <= 0) return;
      for (let i = 0; i < 10; i++) step(dt / 10);
      for (const arm of arms) arm.turn = Math.sin(clock * 0.32 + arm.seed) * 0.42;
      for (const b of pieces) {
        // A flicked piece spins, slows down, then comes to rest facing forward.
        const rest = Math.round(b.turn / Math.PI / 2) * Math.PI * 2 + Math.sin(clock * 0.5 + b.seed) * 0.4;
        b.spin += ((rest - b.turn) * 5 - b.spin * 1.5) * dt;
        b.turn += b.spin * dt;
      }
      draw();
    }

    const names = $$('.beyond li').map(li => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = li.textContent;
      li.replaceChildren(button);
      return button;
    });
    const kick = (b, vx, vy) => { b.vx += vx; b.vy += vy; b.spin += clampTo(vx / 55, 9); };
    const clampTo = (value, most) => Math.max(-most, Math.min(most, value));
    const place = event => {
      const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
      return [p.x, p.y];
    };
    pieces.forEach((b, i) => {
      const el = b.groups[1];
      const button = names.find(name => name.textContent === b.name);
      button.addEventListener('click', () => kick(b, (i % 2 ? -1 : 1) * 240, -60));
      const light = on => { button.classList.toggle('is-lit', on); };
      let from = null;
      el.addEventListener('pointerenter', event => {
        light(true);
        // Brushing past gives a push in the direction of travel.
        if (!held && event.pointerType === 'mouse') kick(b, clampTo(event.movementX * 16, 320), clampTo(event.movementY * 8, 120));
      });
      el.addEventListener('pointerleave', () => { if (held !== b) light(false); });
      el.addEventListener('pointerdown', event => {
        if (event.button) return;
        event.preventDefault();
        el.setPointerCapture(event.pointerId);
        const [x, y] = place(event);
        from = [x - b.x, y - b.y, x, y];
        held = b; target = [b.x, b.y];
        light(true);
        svg.classList.add('is-held');
      });
      el.addEventListener('pointermove', event => {
        if (held !== b) return;
        const [x, y] = place(event);
        target = [x - from[0], y - from[1]];
        b.spin += clampTo(event.movementX * 0.05, 0.6);
        from[4] = true;
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => el.addEventListener(type, event => {
        if (held !== b) return;
        const [x, y] = place(event);
        held = null;
        light(false);
        svg.classList.remove('is-held');
        if (type === 'pointerup' && Math.hypot(x - from[2], y - from[3]) < 5) kick(b, (x < 280 ? -1 : 1) * 260, -70); // a plain tap
      }));
    });

    const run = () => {
      const go = seen && !document.hidden;
      if (go && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
      if (!go && frame) { cancelAnimationFrame(frame); frame = 0; }
    };
    let first = true;
    new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen && first) { first = false; pieces.forEach((b, i) => { b.vx = 130 + i * 14; }); } // arrives already swaying
      run();
    }, { threshold: 0.15 }).observe(svg);
    document.addEventListener('visibilitychange', run);
  })();

  /* ── Skill tiles and keys───────────────────────────────────────────── */
  (() => {
    const board = $('#keyboard');
    const name = $('.kb-name', board);
    const used = $('.kb-used', board);
    const keys = $$('.key', board);

    function press(key) {
      keys.forEach(k => k.setAttribute('aria-pressed', String(k === key)));
      name.textContent = key.textContent;
      decrypt(name, { duration: 320 });
      const places = key.dataset.used.split('|');
      if (!places[0].includes(':')) { used.textContent = places[0]; return; }
      used.textContent = 'Used in ';
      places.forEach(place => {
        const [kind, id, label] = place.split(':');
        const link = document.createElement('button');
        link.type = 'button';
        link.textContent = label;
        link.addEventListener('click', () => { if (kind === 'p') openProject(id); else scrollToSection('#experience'); });
        used.append(link);
      });
    }
    keys.forEach(key => key.addEventListener('click', () => press(key)));

    if (motion) {
      // A quick wave runs across each tile's keys as it arrives.
      const wave = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        wave.unobserve(entry.target);
        gsap.to($$('.key:not([aria-pressed="true"]) span', entry.target), { y: 3, duration: 0.09, yoyo: true, repeat: 1, ease: 'power2.out', stagger: 0.035, delay: 0.25, clearProps: 'transform' });
      }), { threshold: 0.6 });
      $$('.skill-tile', board).forEach(tile => wave.observe(tile));
    }
  })();

  /* ── Terminal ─────────────────────────────────────────────────────── */
  (() => {
    const box = $('#term');
    const form = $('form', box);
    const log = $('#term-log');
    const input = $('#term-input');
    const history = [];
    let at = 0;

    const projects = { pomodoro: 'Cozy Pomodoro', toolkit: 'Cyber Security Assessment Toolkit', prepsphere: 'PrepSphere', tabitha: 'Tabitha', clunk: 'Clunk', scraping: 'Python Web Scraping', blog: 'FastAPI Blog API' };
    function print(text, kind = '') {
      const line = document.createElement('p');
      line.className = kind;
      line.textContent = text;
      log.append(line);
      while (log.children.length > 80) log.firstChild.remove();
      log.scrollTop = log.scrollHeight;
      return line;
    }
    const commands = {
      help: () => {
        print('about        who I am');
        print('skills       what I work with');
        print('projects     things I’ve built');
        print('open <name>  open a project, e.g. open toolkit');
        print('experience   internships and club work');
        print('hash <text>  SHA-256, worked out in your browser');
        print('decrypt      a secret message');
        print('cv, email    my resume and address');
        print('reboot       start the computer again');
      },
      about: () => print('Second-year computer science student in Chennai. I like understanding how things work.'),
      whoami: () => print('visitor. Glad you stopped by.'),
      skills: () => { print('Taking you to my skills.'); scrollToSection('#skills'); },
      projects: () => { Object.entries(projects).forEach(([id, title]) => print(`${id.padEnd(12)} ${title}`)); print('Type open and a name to see one.', 'is-dim'); },
      open: name => {
        const id = Object.keys(projects).find(key => key === name || (name.length > 2 && projects[key].toLowerCase().includes(name)));
        if (!id) { print(name ? `No project called “${name}”. Type projects to see them all.` : 'Open which one? Type projects to see them all.'); return; }
        print(`Opening ${projects[id]}.`);
        openProject(id);
      },
      experience: () => { print('Taking you to the timeline.'); scrollToSection('#experience'); },
      hash: async (name, raw) => {
        if (!raw) { print('Hash what? Try hash hello.'); return; }
        if (!crypto.subtle) { print('Hashing needs HTTPS or localhost.'); return; }
        const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
        print([...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join(''), 'is-hash');
      },
      decrypt: () => decrypt(print('Thanks for scrolling all the way down here.', 'is-bright'), { duration: 1500, spread: 0.85 }),
      cv: () => { print('Opening my resume in a new tab.'); open('./assets/resume.pdf', '_blank', 'noopener'); },
      email: async () => {
        const address = $('#email-text').textContent;
        print(await copyText(address) ? `${address} (copied)` : address);
        input.focus({ preventScroll: true });
      },
      reboot: async () => {
        print('Rebooting...');
        try { sessionStorage.removeItem('intro-seen'); } catch { /* private mode */ }
        box.classList.add('is-off');
        await new Promise(resolve => setTimeout(resolve, motion ? 600 : 0));
        globalThis.history.replaceState(null, '', location.pathname + location.search);
        scrollTo(0, 0);
        location.reload();
      },
      clear: () => { log.textContent = ''; },
      sudo: () => print('Nice try. Visitors don’t get root here.')
    };
    Object.assign(commands, { resume: commands.cv, contact: commands.email, exit: commands.reboot, ls: commands.projects });

    function run(text) {
      const raw = text.trim();
      if (!raw) return;
      print(`$ ${raw}`, 'is-command');
      history.push(raw);
      at = history.length;
      const [word, ...rest] = raw.split(/\s+/);
      const command = Object.hasOwn(commands, word.toLowerCase()) && commands[word.toLowerCase()];
      if (command) command(rest.join(' ').toLowerCase(), raw.slice(word.length).trim());
      else print(`I don’t know “${word}”. Type help to see what works.`);
    }
    form.addEventListener('submit', event => { event.preventDefault(); run(input.value); input.value = ''; });
    input.addEventListener('keydown', event => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      at = Math.max(0, Math.min(history.length, at + (event.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[at] ?? '';
    });
    // Clicking the glass focuses the prompt, unless text is being selected.
    form.addEventListener('click', () => { if (!String(getSelection())) input.focus({ preventScroll: true }); });
    $$('.term-keys button', box).forEach(button => button.addEventListener('click', () => run(button.textContent)));

    print('Poojitha portfolio, ready.', 'is-bright');
    print('Type a command or tap one below.', 'is-dim');
    if (motion) {
      box.classList.add('is-off');
      new IntersectionObserver(([entry], observer) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        box.classList.remove('is-off');
      }, { threshold: 0.4 }).observe(box);
    }
  })();
})();
