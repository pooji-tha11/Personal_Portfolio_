/* The 3D intro computer. Loaded by script.js only while the intro is showing.
   window.createIntroScene(THREE, gsap, host) returns the controls used there. */
window.createIntroScene = (THREE, gsap, host) => {
  'use strict';

  const css = getComputedStyle(document.documentElement);
  const token = name => css.getPropertyValue(name).trim();
  const IVORY = token('--bg-ivory');
  const SAND = token('--bg-sand');
  const CARAMEL = token('--border-caramel');
  const TERRACOTTA = token('--accent-terracotta');
  const ESPRESSO = token('--text-espresso');
  const TAUPE = token('--text-taupe');

  /* ── Renderer ─────────────────────────────────────────────────────── */
  // Throws without WebGL, and refuses slow software rendering: both use the flat fallback.
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, failIfMajorPerformanceCaveat: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.className = 'intro-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);

  scene.add(new THREE.HemisphereLight('#ffffff', '#a08c7c', 1.75));
  const sun = new THREE.DirectionalLight('#fffaf2', 1.75);
  sun.position.set(-4.5, 8, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 7;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -5, near: 1, far: 22 });
  scene.add(sun);

  /* ── Building blocks ──────────────────────────────────────────────── */
  const matte = (color, roughness = 0.72) => new THREE.MeshStandardMaterial({ color, roughness });
  const materials = {
    sand: matte(SAND), ivory: matte(IVORY), caramel: matte(CARAMEL),
    terracotta: matte(TERRACOTTA, 0.6), espresso: matte(ESPRESSO, 0.5), taupe: matte(TAUPE)
  };

  /* A box whose edges are rounded by `r`, with exactly flat faces and smooth corners. */
  function roundedBox(w, h, d, r) {
    const seg = 9;
    const geometry = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg);
    const position = geometry.attributes.position;
    const normal = geometry.attributes.normal;
    const inner = [w / 2 - r, h / 2 - r, d / 2 - r];
    const gap = 0.5 / seg;
    const n = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)];
      n.fromArray(p.map(v => Math.sign(v) * Math.max(0, (Math.abs(v) - gap) / (0.5 - gap)))).normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
      position.setXYZ(i, ...p.map((v, axis) => Math.sign(v) * inner[axis] + n.getComponent(axis) * r));
    }
    return geometry;
  }
  function mesh(geometry, material, x, y, z, parent) {
    const item = new THREE.Mesh(geometry, material);
    item.position.set(x, y, z);
    item.castShadow = item.receiveShadow = true;
    parent.add(item);
    return item;
  }
  function roundedRect(shape, w, h, r) {
    const x = -w / 2, y = -h / 2;
    shape.moveTo(x + r, y);
    shape.lineTo(x + w - r, y); shape.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
    shape.lineTo(x + w, y + h - r); shape.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    shape.lineTo(x + r, y + h); shape.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    shape.lineTo(x, y + r); shape.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return shape;
  }

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: ESPRESSO, opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  /* ── System unit: vents, drive, light, power button ───────────────── */
  const unit = new THREE.Group();
  scene.add(unit);
  mesh(roundedBox(4.3, 0.82, 3, 0.09), materials.sand, 0, 0.47, 0, unit);
  [[-1.8, 1.2], [1.8, 1.2], [-1.8, -1.2], [1.8, -1.2]].forEach(([x, z]) =>
    mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 20), materials.espresso, x, 0.04, z, unit));
  const FRONT = 1.5;
  mesh(roundedBox(1.24, 0.44, 0.06, 0.03), materials.caramel, -1.25, 0.47, FRONT, unit);
  mesh(roundedBox(0.98, 0.075, 0.03, 0.012), materials.espresso, -1.25, 0.5, FRONT + 0.026, unit);
  for (let i = 0; i < 7; i++) mesh(roundedBox(0.045, 0.4, 0.03, 0.012), materials.taupe, 0.05 + i * 0.11, 0.47, FRONT, unit);
  const led = mesh(new THREE.SphereGeometry(0.045, 20, 14), new THREE.MeshStandardMaterial({ color: TAUPE, emissive: TERRACOTTA, emissiveIntensity: 0, roughness: 0.4 }), 1.22, 0.47, FRONT, unit);
  const powerRing = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 40), materials.caramel, 1.65, 0.47, FRONT + 0.01, unit);
  powerRing.rotation.x = Math.PI / 2;
  const power = mesh(new THREE.CylinderGeometry(0.14, 0.145, 0.1, 40), materials.terracotta, 1.65, 0.47, FRONT + 0.05, unit);
  power.rotation.x = Math.PI / 2;

  /* ── Monitor ──────────────────────────────────────────────────────── */
  const monitor = new THREE.Group();
  monitor.position.y = 0.88;
  scene.add(monitor);
  mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.1, 48), materials.caramel, 0, 0.05, 0, monitor);
  mesh(new THREE.CylinderGeometry(0.6, 0.8, 0.16, 48), materials.sand, 0, 0.16, 0, monitor);
  const head = new THREE.Group();
  head.position.set(0, 1.66, 0.25);
  head.rotation.x = -0.05;
  monitor.add(head);
  mesh(roundedBox(3.6, 2.9, 1, 0.16), materials.sand, 0, 0, 0.45, head);
  const back = roundedBox(3.3, 2.6, 1.7, 0.18);
  for (let i = 0, p = back.attributes.position; i < p.count; i++) {
    const s = 1 - 0.32 * (0.85 - p.getZ(i)) / 1.7;
    p.setX(i, p.getX(i) * s);
    p.setY(i, p.getY(i) * s);
  }
  mesh(back, materials.sand, 0, -0.02, -0.75, head);
  for (let i = 0; i < 6; i++) mesh(roundedBox(1.9, 0.045, 0.05, 0.015), materials.taupe, 0, 1.03 - i * 0.012, -0.5 - i * 0.16, head);

  const SCREEN_W = 2.86, SCREEN_H = 2.06, SCREEN_Y = 0.17;
  const frame = roundedRect(new THREE.Shape(), 3.2, 2.4, 0.18);
  frame.holes.push(roundedRect(new THREE.Path(), 2.76, 1.96, 0.16));
  mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 14 }), materials.caramel, 0, SCREEN_Y, 0.95, head);
  mesh(roundedBox(0.5, 0.05, 0.03, 0.012), materials.terracotta, -1.3, -1.24, 0.955, head);
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 24), materials.caramel, 1.1, -1.24, 0.96, head).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 24), materials.caramel, 1.36, -1.24, 0.96, head).rotation.x = Math.PI / 2;

  const bulge = (u, v) => 0.09 * (1 - u * u) * (1 - v * v);
  const glassGeometry = new THREE.PlaneGeometry(SCREEN_W, SCREEN_H, 28, 20);
  for (let i = 0, p = glassGeometry.attributes.position; i < p.count; i++) {
    p.setZ(i, bulge(p.getX(i) / SCREEN_W * 2, p.getY(i) / SCREEN_H * 2));
  }
  glassGeometry.computeVertexNormals();

  const W = 1144, H = 824;
  const paint = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = paint.getContext('2d');
  const texture = new THREE.CanvasTexture(paint);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const screen = new THREE.Mesh(glassGeometry, new THREE.MeshBasicMaterial({ map: texture }));
  screen.position.set(0, SCREEN_Y, 0.962);
  head.add(screen);
  const shine = new THREE.Mesh(glassGeometry, new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.035, roughness: 0.18, clearcoat: 1 }));
  shine.position.set(0, SCREEN_Y, 0.966);
  head.add(shine);
  const glow = new THREE.PointLight('#ffe6cc', 0, 7, 1.6);
  glow.position.set(0, SCREEN_Y, 2);
  head.add(glow);

  /* ── Keyboard ─────────────────────────────────────────────────────── */
  const keyboard = new THREE.Group();
  keyboard.position.set(-0.1, 0.17, 3);
  keyboard.rotation.x = 0.1;
  scene.add(keyboard);
  mesh(roundedBox(3.84, 0.2, 1.46, 0.08), materials.sand, 0, 0, 0, keyboard);
  mesh(roundedBox(3.62, 0.04, 1.26, 0.018), materials.caramel, 0, 0.095, 0, keyboard);
  const KEY = 0.236;
  const ones = count => Array(count).fill(1);
  const rows = [[...ones(13), 2], [1.5, ...ones(12), 1.5], [1.75, ...ones(11), 2.25], [2.25, ...ones(10), 2.75], [1.5, 1.25, 1.25, 7, 1.25, 1.25, 1.5]];
  const keys = [];
  const keyShapes = new Map();
  let enterKey, spaceKey;
  rows.forEach((row, r) => {
    let x = -7.5 * KEY;
    row.forEach((size, i) => {
      if (!keyShapes.has(size)) keyShapes.set(size, roundedBox(size * KEY - 0.035, 0.13, KEY - 0.035, 0.035));
      const last = i === row.length - 1;
      const isEnter = r === 2 && last, isSpace = size === 7;
      const accent = isEnter || (r === 0 && i === 0);
      const key = mesh(keyShapes.get(size), accent ? materials.terracotta : (last || (i === 0 && r > 0) ? materials.sand : materials.ivory), x + size * KEY / 2, 0.16, (r - 2) * KEY, keyboard);
      key.userData.order = i + r;
      x += size * KEY;
      keys.push(key);
      if (isEnter) enterKey = key;
      if (isSpace) spaceKey = key;
    });
  });
  const tap = (key, delay = 0) => gsap.timeline({ delay })
    .to(key.position, { y: 0.105, duration: 0.06, ease: 'power2.out' })
    .to(key.position, { y: 0.16, duration: 0.28, ease: 'back.out(2.5)' });
  const ripple = () => keys.forEach(key => tap(key, key.userData.order * 0.035));

  /* ── Mouse and cable ──────────────────────────────────────────────── */
  const mouse = new THREE.Group();
  mouse.position.set(2.5, 0, 3.05);
  mouse.rotation.y = -0.12;
  scene.add(mouse);
  mesh(roundedBox(0.52, 0.26, 0.8, 0.12), materials.sand, 0, 0.14, 0, mouse);
  mesh(roundedBox(0.014, 0.012, 0.25, 0.005), materials.taupe, 0, 0.268, -0.15, mouse);
  mesh(roundedBox(0.28, 0.012, 0.014, 0.005), materials.taupe, 0, 0.268, -0.02, mouse);
  const cable = new THREE.CatmullRomCurve3([[2.46, 0.12, 2.68], [2.4, 0.05, 2.3], [2.75, 0.04, 1.8], [2.6, 0.04, 1.1], [2.2, 0.1, 0.5], [1.9, 0.2, 0]].map(p => new THREE.Vector3(...p)));
  const cord = mesh(new THREE.TubeGeometry(cable, 60, 0.028, 10), materials.espresso, 0, 0, 0, scene);

  /* ── Floppy disk ──────────────────────────────────────────────────── */
  const floppy = new THREE.Group();
  scene.add(floppy);
  const diskBody = new THREE.Group(); // idle bobbing happens in here
  floppy.add(diskBody);
  mesh(roundedBox(0.88, 0.05, 0.88, 0.02), materials.terracotta, 0, 0, 0, diskBody);
  mesh(roundedBox(0.62, 0.012, 0.42, 0.005), materials.ivory, 0, 0.026, 0.2, diskBody);
  mesh(roundedBox(0.46, 0.014, 0.26, 0.005), materials.caramel, 0.03, 0.026, -0.29, diskBody);
  mesh(roundedBox(0.4, 0.004, 0.02, 0.002), materials.taupe, 0, 0.034, 0.14, diskBody);
  mesh(roundedBox(0.4, 0.004, 0.02, 0.002), materials.taupe, 0, 0.034, 0.24, diskBody);
  const slot = { x: -1.25, y: 0.5 };
  // On narrow screens there is room above the monitor, not beside it.
  if (host.clientWidth / host.clientHeight < 0.8) floppy.position.set(-0.9, 4.9, 1.2);
  else floppy.position.set(-2.75, 1.7, 2.3);
  floppy.rotation.set(0.95, 0.35, 0.18);

  /* ── What the screen shows ────────────────────────────────────────── */
  const state = { stage: 'idle', since: 0, power: 1, lines: 0, bar: 0, typed: 0, flash: 0, dirty: true };
  const bootLines = [
    ['> Base Memory 640K OK', '[OK]'], ['> Loading technical skills...', '[OK]'],
    ['> Loading projects & toolkits...', '[OK]'], ['> Starting Poojitha portfolio...', '[READY]']
  ];
  const greeting = 'Hi, I’m Poojitha.';
  const button = { x: 92, y: 560, w: 560, h: 104 };
  const mono = (size, weight = 400) => `${weight} ${size}px "JetBrains Mono", Menlo, monospace`;

  function text(value, x, y, font, color) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }
  function drawScreen(time) {
    ctx.fillStyle = ESPRESSO;
    ctx.fillRect(0, 0, W, H);
    const blink = time % 1.1 < 0.55;
    ctx.save();
    if (state.power < 1) { // the picture opens out from a bright line
      const open = Math.max(0.006, state.power);
      ctx.translate(0, H / 2 * (1 - open));
      ctx.scale(1, open);
    }
    ctx.textBaseline = 'alphabetic';
    if (state.stage === 'idle') {
      text('> Press any key or', 92, 170, mono(58), CARAMEL);
      text(`  click power to boot${blink ? '_' : ''}`, 92, 250, mono(58), CARAMEL);
    } else if (state.stage === 'boot') {
      bootLines.slice(0, state.lines).forEach(([label, status], i) => {
        text(label, 80, 160 + i * 84, mono(41), CARAMEL);
        ctx.font = mono(41, 600);
        text(status, W - 80 - ctx.measureText(status).width, 160 + i * 84, mono(41, 600), IVORY);
      });
      ctx.strokeStyle = CARAMEL;
      ctx.lineWidth = 4;
      ctx.strokeRect(82, 560, W - 164, 62);
      ctx.fillStyle = TERRACOTTA;
      for (let x = 94; x < 94 + (W - 188) * state.bar - 18; x += 32) ctx.fillRect(x, 572, 24, 38);
    } else {
      text('SYSTEM READY', 92, 190, mono(36), CARAMEL);
      const count = Math.floor(state.typed);
      text(greeting.slice(0, count) + (count < greeting.length ? '▌' : ''), 88, 330, '500 122px "Fraunces", Georgia, serif', IVORY);
      if (count >= greeting.length) {
        text('Welcome to my workspace.', 92, 440, mono(44), CARAMEL);
        ctx.fillStyle = state.hover ? CARAMEL : IVORY;
        ctx.beginPath();
        ctx.roundRect(button.x, button.y, button.w, button.h, 52);
        ctx.fill();
        text('Open portfolio', button.x + 48, button.y + 67, '700 44px "Manrope", sans-serif', ESPRESSO);
        text('↵ Enter', button.x + 378, button.y + 66, mono(34), ESPRESSO);
      }
    }
    if (state.power < 1) {
      ctx.fillStyle = IVORY;
      ctx.globalAlpha = 1 - state.power;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(21, 18, 16, .2)';
    for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);
    ctx.fillStyle = 'rgba(244, 235, 221, .035)';
    ctx.fillRect(0, (time * 150) % (H + 240) - 240, W, 160); // slow refresh band
    const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.66);
    vignette.addColorStop(0, 'rgba(21, 18, 16, 0)');
    vignette.addColorStop(1, 'rgba(21, 18, 16, .55)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
    if (state.flash) { // fills with the page colour as the camera flies in
      ctx.globalAlpha = state.flash;
      ctx.fillStyle = IVORY;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    texture.needsUpdate = true;
  }

  /* ── Camera ───────────────────────────────────────────────────────── */
  const view = { turn: 1.15, lift: 0.1, pull: 1.35, mix: 0 };
  const aim = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  const target = new THREE.Vector3();
  const orbit = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const screenPoint = new THREE.Vector3();
  const screenFacing = new THREE.Vector3();
  let width = 1, height = 1, distance = 12, closeUp = 2;

  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // Fit the computer; on narrow screens the mouse may leave the frame so the text stays readable.
    const wide = camera.aspect < 0.8 ? 4.95 : 7.4;
    distance = Math.max(5.9 / 2 / tan, wide / 2 / (tan * camera.aspect)) + 1.6;
    closeUp = Math.min(SCREEN_H / 2 / tan, SCREEN_W / 2 / (tan * camera.aspect)) * 0.72;
    target.set(camera.aspect < 0.8 ? 0 : 0.1, 1.75, 0.9);
  }

  function hitBox(element, points, minimum) {
    const xs = [], ys = [];
    points.forEach(point => {
      point.project(camera);
      xs.push((point.x + 1) / 2 * width);
      ys.push((1 - point.y) / 2 * height);
    });
    const left = Math.min(...xs), top = Math.min(...ys);
    const w = Math.max(...xs) - left, h = Math.max(...ys) - top;
    const bw = Math.max(w, minimum), bh = Math.max(h, minimum);
    Object.assign(element.style, { left: `${left + (w - bw) / 2}px`, top: `${top + (h - bh) / 2}px`, width: `${bw}px`, height: `${bh}px` });
  }
  const onScreen = (px, py) => {
    const u = px / W * 2 - 1, v = 1 - py / H * 2;
    return screen.localToWorld(new THREE.Vector3(u * SCREEN_W / 2, v * SCREEN_H / 2, bulge(u, v)));
  };

  let hits = null;
  let clock = 0;
  let nextRipple = 4;
  function render(_, milliseconds) {
    const step = Math.min(milliseconds, 100) / 1000;
    clock += step;
    const follow = 1 - Math.exp(-step * 4);
    eased.x += (aim.x - eased.x) * follow;
    eased.y += (aim.y - eased.y) * follow;

    const azimuth = -0.3 * view.turn + Math.sin(clock * 0.45) * 0.07 + eased.x * 0.42;
    const elevation = 0.2 + view.lift + Math.sin(clock * 0.6) * 0.012 - eased.y * 0.13;
    const reach = distance * view.pull;
    orbit.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)).multiplyScalar(reach).add(target);
    screen.getWorldPosition(screenPoint);
    screenFacing.set(0, 0, 1).transformDirection(screen.matrixWorld);
    camera.position.copy(orbit).lerp(screenFacing.multiplyScalar(closeUp).add(screenPoint), view.mix);
    lookAt.copy(target).lerp(screenPoint, Math.min(1, view.mix * 1.6));
    camera.lookAt(lookAt);
    camera.updateMatrixWorld();

    if (state.stage === 'idle') {
      diskBody.position.y = Math.sin(clock * 1.5) * 0.09;
      diskBody.rotation.set(Math.sin(clock * 0.9) * 0.1, Math.sin(clock * 0.7) * 0.3, 0);
      if (clock > nextRipple) { ripple(); nextRipple = clock + 6; }
    }
    glow.intensity = state.glow * (1 + Math.sin(clock * 23) * 0.025);
    drawScreen(clock);
    renderer.render(scene, camera);

    if (hits) {
      if (state.stage === 'idle') {
        const c = power.getWorldPosition(new THREE.Vector3());
        hitBox(hits.power, [[-1, -1], [1, 1], [-1, 1], [1, -1]].map(([x, y]) => c.clone().add(new THREE.Vector3(x * 0.2, y * 0.2, 0))), 44);
      } else if (state.stage === 'ready') {
        const { x, y, w, h } = button;
        hitBox(hits.open, [onScreen(x, y), onScreen(x + w, y), onScreen(x, y + h), onScreen(x + w, y + h)], 44);
      }
    }
  }
  state.glow = 0.5;

  const onPointer = event => {
    aim.x = event.clientX / innerWidth * 2 - 1;
    aim.y = event.clientY / innerHeight * 2 - 1;
  };
  const watcher = new ResizeObserver(resize);
  watcher.observe(host);
  resize();

  /* ── Choreography ─────────────────────────────────────────────────── */
  const timelines = [];
  const play = timeline => { timelines.push(timeline); return timeline.then(() => {}); };

  return {
    /** Assemble the computer. Resolves once it can be switched on. */
    arrive(controls) {
      hits = controls;
      render(0, 0); // compile shaders now, so the first animated frame does not stutter
      const parts = [unit, monitor, keyboard, mouse, cord, floppy];
      parts.forEach(part => { part.visible = false; });
      renderer.clear();
      const show = part => () => { part.visible = true; };
      addEventListener('pointermove', onPointer, { passive: true });
      gsap.ticker.add(render);
      const timeline = gsap.timeline()
        .to(view, { turn: 1, lift: 0, pull: 1, duration: 2.1, ease: 'power3.out' }, 0)
        .from(unit.position, { y: 5, duration: 0.75, ease: 'bounce.out', onStart: show(unit) }, 0.05)
        .from(monitor.position, { y: 7, duration: 0.85, ease: 'bounce.out', onStart: show(monitor) }, 0.4)
        .from(monitor.rotation, { y: 0.5, duration: 1.1, ease: 'power3.out' }, 0.4)
        .from(keyboard.position, { z: 8, y: 1.2, duration: 0.8, ease: 'power3.out', onStart: show(keyboard) }, 0.75)
        .from(mouse.position, { x: 7, duration: 0.8, ease: 'power3.out', onStart: show(mouse) }, 0.95)
        .set(cord, { visible: true }, 1.6)
        .from(floppy.position, { y: 6, duration: 0.9, ease: 'back.out(1.2)', onStart: show(floppy) }, 1.05)
        .from(floppy.rotation, { z: 4, duration: 1.1, ease: 'power3.out' }, 1.05)
        .call(ripple, [], 1.35);
      return play(timeline);
    },
    /** Power button, floppy, picture. */
    async start() {
      state.stage = 'boot';
      state.power = 0;
      const timeline = gsap.timeline()
        .to(power.position, { z: FRONT + 0.015, duration: 0.1, yoyo: true, repeat: 1 }, 0)
        .to(led.material, { emissiveIntensity: 2.2, duration: 0.15 }, 0.1)
        .to(diskBody.position, { y: 0, duration: 0.3 }, 0)
        .to(diskBody.rotation, { x: 0, y: 0, z: 0, duration: 0.3 }, 0)
        .to(floppy.rotation, { x: 0, y: 0, z: 0, duration: 0.5, ease: 'power2.inOut' }, 0)
        .to(floppy.position, { x: slot.x, y: slot.y, z: FRONT + 0.62, duration: 0.5, ease: 'power2.inOut' }, 0)
        .to(floppy.position, { z: FRONT - 0.38, duration: 0.35, ease: 'power3.in' }, 0.5)
        .to(unit.position, { z: -0.04, duration: 0.06, yoyo: true, repeat: 1 }, 0.83)
        .to(state, { power: 1, duration: 0.35, ease: 'power3.out' }, 0.88)
        .to(state, { glow: 3.6, duration: 0.5 }, 0.88)
        .to(led.material, { emissiveIntensity: 0.5, duration: 0.09, yoyo: true, repeat: 3 }, 1);
      await play(timeline.timeScale(1.6));
    },
    line(count, total) {
      state.lines = count;
      gsap.to(state, { bar: count / total, duration: 0.13, ease: 'none' });
      for (let i = 0; i < 5; i++) tap(keys[Math.floor(Math.random() * keys.length)], i * 0.07);
    },
    ready() {
      state.stage = 'ready';
      return play(gsap.timeline()
        .to(state, { typed: greeting.length, duration: 0.5, ease: 'none' })
        .to(view, { pull: 0.96, duration: 0.7, ease: 'power2.inOut' }, 0));
    },
    /** Echo the visitor's own typing on the 3D keyboard. */
    press(event) {
      if (event.key === 'Enter') tap(enterKey);
      else if (event.key === ' ') tap(spaceKey);
      else tap(keys[[...event.code].reduce((sum, c) => sum + c.charCodeAt(0) * 7, 0) % keys.length]);
    },
    hover(on) { state.hover = on; },
    /** Fly through the screen; it turns into the page background on the way. */
    enter() {
      tap(enterKey);
      return play(gsap.timeline()
        .to(aim, { x: 0, y: 0, duration: 0.3 }, 0)
        .to(view, { mix: 1, duration: 1.5, ease: 'power3.inOut' }, 0.05)
        .to(state, { flash: 1, duration: 0.6, ease: 'power2.in' }, 0.8));
    },
    dispose() {
      gsap.ticker.remove(render);
      removeEventListener('pointermove', onPointer);
      watcher.disconnect();
      timelines.forEach(timeline => timeline.kill());
      scene.traverse(item => { item.geometry?.dispose(); item.material?.dispose?.(); });
      texture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    }
  };
};
