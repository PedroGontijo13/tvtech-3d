(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = matchMedia('(max-width: 768px)').matches;
  gsap.registerPlugin(ScrollTrigger);

  /* ---------- text scramble ("decode") ---------- */
  const GLYPHS = '!<>-_\\/[]{}—=+*^?#01';
  function scramble(el, finalText = el.dataset.final || el.textContent, dur = 0.9) {
    el.dataset.final = finalText;
    const len = finalText.length, start = performance.now();
    cancelAnimationFrame(el._raf);
    (function tick(now) {
      const p = Math.min((now - start) / (dur * 1000), 1);
      let out = '';
      for (let i = 0; i < len; i++) {
        const ch = finalText[i];
        out += ch === ' ' || ch === '\n' ? ch : (i / len < p ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]);
      }
      el.textContent = out;
      if (p < 1) el._raf = requestAnimationFrame(tick);
    })(start);
  }

  /* ---------- boot ---------- */
  const boot = document.getElementById('boot');
  const log = document.getElementById('boot-log');
  const lines = ['> TVTECH_OS v2070.1', '> uplink to sprawl ........ OK', '> rain engine ............. OK', '> neon grid ............... OK', '> descending_'];
  let booted = false;
  function finishBoot() {
    if (booted) return; booted = true;
    gsap.to(boot, { opacity: 0, duration: 0.5, onComplete: () => { boot.style.display = 'none'; heroIntro(); } });
  }
  if (reduce) { boot.style.display = 'none'; booted = true; }
  else {
    boot.addEventListener('click', finishBoot);
    let i = 0;
    (function next() {
      if (booted) return;
      if (i < lines.length) { log.textContent += lines[i++] + '\n'; setTimeout(next, 240); }
      else setTimeout(finishBoot, 300);
    })();
  }

  /* =====================================================================
     CITY — scroll drives a camera from the sky down into the rainy street
     ===================================================================== */
  const canvas = document.getElementById('city');
  const hudAlt = document.getElementById('hud-alt');
  const hudDist = document.getElementById('hud-dist');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch (e) { renderer = null; canvas.style.display = 'none'; document.body.style.background = '#0a0a1a'; }
  if (renderer) initCity();

  function initCity() {
    const PR = isMobile ? 0.4 : 0.55;           // low internal resolution = lo-fi pixels
    renderer.setPixelRatio(PR);
    const FOG = new THREE.Color(0x0d0b22);
    const DENS = 0.011;
    const scene = new THREE.Scene();
    scene.background = FOG.clone();
    scene.fog = new THREE.FogExp2(FOG, DENS);
    const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 600);

    const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const R = rng(2070);
    const PAL = [0x00ff88, 0xff2bd6, 0x22d3ee, 0xff9a3c, 0xff3355];

    /* ---- buildings (instanced, windows generated in shader) ---- */
    const blds = [];
    for (const s of [-1, 1]) for (const row of [0, 1]) {
      let z = 130;
      while (z > -330) {
        const w = 6 + R() * 9;
        const d = row ? 18 + R() * 10 : 11 + R() * 6;
        const h = row ? 45 + R() * 130 : 16 + Math.pow(R(), 1.6) * 65;
        const inner = row ? 27 + R() * 4 : 9.6;
        blds.push({ cx: s * (inner + d / 2), cz: z - w / 2, sx: d, sy: h, sz: w, s, row });
        z -= w + (R() < 0.18 ? 4 + R() * 5 : 0.6);
      }
    }
    const TINTS = [[.35, .4, .7], [.5, .3, .7], [.3, .5, .6], [.6, .35, .55]];
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const tint = new Float32Array(blds.length * 3), seed = new Float32Array(blds.length);
    const m4 = new THREE.Matrix4();
    const bMatShared = { uTime: { value: 0 }, uFlash: { value: 0 } };
    const mkBMat = dim => new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uTime: bMatShared.uTime, uFlash: bMatShared.uFlash, uDim: { value: dim }, uFogCol: { value: FOG }, uDens: { value: DENS } },
      vertexShader: `
        attribute vec3 aTint; attribute float aSeed;
        varying vec3 vWorld, vN, vTint; varying float vSeed, vDist;
        void main(){
          vec4 w = modelMatrix * instanceMatrix * vec4(position,1.);
          vWorld = w.xyz; vN = normal; vTint = aTint; vSeed = aSeed;
          vec4 mv = viewMatrix * w; vDist = length(mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uTime, uFlash, uDim, uDens; uniform vec3 uFogCol;
        varying vec3 vWorld, vN, vTint; varying float vSeed, vDist;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        void main(){
          vec3 col;
          if (abs(vN.y) > .5) { col = vec3(.03,.03,.06) + vTint*.04; }
          else {
            float u = abs(vN.x) > .5 ? vWorld.z : vWorld.x;
            vec2 g = vec2(u/1.7, vWorld.y/2.4); vec2 c = floor(g); vec2 f = fract(g);
            float m = step(.16,f.x)*step(f.x,.84)*step(.22,f.y)*step(f.y,.78);
            float r = h21(c + vSeed*17.);
            float lit = step(.66, r);
            float k = h21(c*1.7 + vSeed*5.);
            vec3 wc = k<.5 ? vec3(1.,.74,.38) : k<.72 ? vec3(.15,.85,1.) : k<.88 ? vec3(1.,.15,.75) : vec3(.5,1.,.7);
            float fl = .85 + .15*sin(uTime*(2.+r*6.) + r*50.);
            vec3 wall = vTint * (.10 + .10*smoothstep(0.,60.,vWorld.y));
            col = wall + m*lit*wc*fl*.8;
          }
          col += uFlash * .22 * vec3(.6,.7,1.);
          col *= uDim;
          float fg = 1. - exp(-pow(uDens*vDist, 2.));
          gl_FragColor = vec4(mix(col, uFogCol, fg), 1.);
        }`
    });
    const bGeo = boxGeo.clone();
    blds.forEach((b, i) => {
      m4.makeScale(b.sx, b.sy, b.sz).setPosition(b.cx, b.sy / 2, b.cz);
      const t = TINTS[(R() * TINTS.length) | 0];
      tint.set(t, i * 3); seed[i] = R() * 10;
    });
    bGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
    bGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
    const city = new THREE.InstancedMesh(bGeo, mkBMat(1), blds.length);
    blds.forEach((b, i) => { m4.makeScale(b.sx, b.sy, b.sz).setPosition(b.cx, b.sy / 2, b.cz); city.setMatrixAt(i, m4); });
    city.frustumCulled = false;
    const cityRef = new THREE.InstancedMesh(bGeo, mkBMat(0.5), blds.length);
    cityRef.instanceMatrix = city.instanceMatrix; cityRef.scale.y = -1; cityRef.frustumCulled = false;
    scene.add(city, cityRef);

    /* ---- neon signs on the street-facing walls (instanced, glow texture) ---- */
    const glowTex = (() => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 128;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.shadowColor = '#fff'; x.shadowBlur = 14;
      x.fillRect(18, 22, 28, 84);
      return new THREE.CanvasTexture(c);
    })();
    const signs = [];
    blds.filter(b => b.row === 0).forEach(b => {
      const n = R() < .8 ? 1 + (R() < .35 ? 1 : 0) : 0;
      for (let k = 0; k < n; k++) signs.push({
        x: b.s * 9.4, y: 5 + R() * Math.max(4, Math.min(b.sy, 48) - 10), z: b.cz + (R() - .5) * b.sz * .7,
        w: 1.6 + R() * 2.6, h: 4 + R() * 10, ry: b.s > 0 ? -Math.PI / 2 : Math.PI / 2, c: PAL[(R() * PAL.length) | 0]
      });
    });
    const signMat = () => new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mkSigns = flip => {
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), signMat(), signs.length);
      const d = new THREE.Object3D(), col = new THREE.Color();
      signs.forEach((s, i) => {
        d.position.set(s.x, flip ? -s.y : s.y, s.z); d.rotation.set(0, s.ry, 0); d.scale.set(s.w, s.h, 1); d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, col.setHex(s.c).multiplyScalar(flip ? .5 : 1.3));
      });
      mesh.frustumCulled = false; mesh.renderOrder = 3; if (flip) mesh.scale.y = 1;
      return mesh;
    };
    scene.add(mkSigns(false), mkSigns(true));

    /* ---- hanging brand signs across the street ---- */
    const brand = [
      { text: 'TV_TECH', color: '#00ff88', z: -55, y: 21 },
      { text: 'LEAD_FLOW', color: '#ff2bd6', z: -125, y: 17 },
      { text: "LET'S_TALK", color: '#22d3ee', z: -205, y: 15 }
    ];
    const brandTex = [];
    function drawSign(cv, text, color) {
      const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
      x.font = '800 120px Orbitron, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.shadowColor = color; x.shadowBlur = 36; x.fillStyle = color; x.fillText(text, cv.width / 2, cv.height / 2 + 6);
      x.shadowBlur = 0; x.strokeStyle = color; x.lineWidth = 6; x.strokeRect(10, 10, cv.width - 20, cv.height - 20);
    }
    brand.forEach(b => {
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
      const tex = new THREE.CanvasTexture(cv); brandTex.push([cv, tex, b]);
      drawSign(cv, b.text, b.color);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const mk = flip => { const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 4), mat); m.position.set(0, flip ? -b.y : b.y, b.z); if (flip) m.scale.y = -1; m.renderOrder = 4; return m; };
      scene.add(mk(false), mk(true));
    });
    document.fonts.load('800 120px Orbitron').then(() => brandTex.forEach(([cv, tex, b]) => { drawSign(cv, b.text, b.color); tex.needsUpdate = true; }));

    /* ---- wet street ---- */
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 700), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uFogCol: { value: FOG }, uDens: { value: DENS }, uTime: bMatShared.uTime },
      vertexShader: `varying vec3 vWorld; varying float vDist;
        void main(){ vec4 w = modelMatrix*vec4(position,1.); vWorld = w.xyz; vec4 mv = viewMatrix*w; vDist = length(mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uFogCol; uniform float uDens, uTime; varying vec3 vWorld; varying float vDist;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        void main(){
          vec2 p = vWorld.xz;
          vec3 col = vec3(.02,.02,.045);
          float dash = step(abs(p.x), .14) * step(.5, fract(p.y/6.));
          col += dash * vec3(.95,.8,.25) * .45;
          col += step(abs(abs(p.x)-8.4), .09) * vec3(.1,.7,.9) * .5;
          float n = h21(floor(p * vec2(2., .5)));
          col += step(.965, n) * vec3(.2,.3,.6) * .5;
          float fg = 1. - exp(-pow(uDens*vDist, 2.));
          gl_FragColor = vec4(mix(col, uFogCol, fg), .7);
        }`
    }));
    ground.rotation.x = -Math.PI / 2; ground.position.z = -100; ground.renderOrder = 1;
    scene.add(ground);

    /* ---- rain ---- */
    const RN = isMobile ? 2800 : 6000;
    const rp = new Float32Array(RN * 6), re = new Float32Array(RN * 2), rs = new Float32Array(RN * 2);
    for (let i = 0; i < RN; i++) {
      const x = R() * 80, y = R() * 70, z = R() * 120, sp = 38 + R() * 22;
      for (let v = 0; v < 2; v++) { rp.set([x, y, z], (i * 2 + v) * 3); re[i * 2 + v] = v; rs[i * 2 + v] = sp; }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    rg.setAttribute('aEnd', new THREE.BufferAttribute(re, 1));
    rg.setAttribute('aSpd', new THREE.BufferAttribute(rs, 1));
    const rainU = { uTime: bMatShared.uTime, uCam: { value: new THREE.Vector3() } };
    const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: rainU,
      vertexShader: `uniform float uTime; uniform vec3 uCam; attribute float aEnd, aSpd; varying float vA;
        void main(){
          vec3 p = position;
          p.x = mod(p.x - uCam.x + 40., 80.) - 40. + uCam.x;
          p.z = mod(p.z - uCam.z + 60., 120.) - 60. + uCam.z;
          p.y = mod(p.y - uTime*aSpd, 70.) - 35. + uCam.y;
          p.y += aEnd*1.2; p.x += aEnd*.14;
          vec4 mv = viewMatrix*vec4(p,1.);
          vA = (1. - smoothstep(8., 50., length(mv.xyz))) * step(-.5, p.y);
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(.6,.8,1., .4*vA); }`
    }));
    rain.frustumCulled = false; rain.renderOrder = 5;
    scene.add(rain);

    /* ---- flying cars ---- */
    const CN = isMobile ? 40 : 90;
    const cp = new Float32Array(CN * 3), cc = new Float32Array(CN * 3), cs = new Float32Array(CN);
    const carCol = [[1, .85, .6], [1, .2, .25], [.3, .9, 1], [1, .2, .8]];
    for (let i = 0; i < CN; i++) {
      cp.set([(R() - .5) * 44, 7 + R() * 45, 120 - R() * 440], i * 3);
      cc.set(carCol[(R() * carCol.length) | 0], i * 3);
      cs[i] = (R() < .5 ? -1 : 1) * (14 + R() * 26);
    }
    const carG = new THREE.BufferGeometry();
    carG.setAttribute('position', new THREE.BufferAttribute(cp, 3));
    carG.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.4, '#fff8'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
    const cars = new THREE.Points(carG, new THREE.PointsMaterial({ size: 2.4, map: dot, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    cars.frustumCulled = false; cars.renderOrder = 6;
    scene.add(cars);

    /* ---- camera path (sky -> street canyon) ---- */
    const camPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 115, 85), new THREE.Vector3(0, 72, 45), new THREE.Vector3(0, 32, 5),
      new THREE.Vector3(0, 9, -30), new THREE.Vector3(0, 3.4, -75), new THREE.Vector3(0, 3.2, -140), new THREE.Vector3(0, 3.2, -205)
    ]);
    const lookPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 25), new THREE.Vector3(0, 6, -10), new THREE.Vector3(0, 10, -55),
      new THREE.Vector3(0, 9, -95), new THREE.Vector3(0, 9, -150), new THREE.Vector3(0, 10, -215), new THREE.Vector3(0, 10, -300)
    ]);

    const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
    addEventListener('resize', resize); resize();
    const mouse = { x: 0, y: 0, cx: 0, cy: 0 };
    addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; });

    let prog = 0, flash = 0, nextFlash = 5;
    const clock = new THREE.Clock(), tmp = new THREE.Vector3(), lk = new THREE.Vector3();
    const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);

    (function loop() {
      requestAnimationFrame(loop);
      const dt = Math.min(clock.getDelta(), 0.05), t = reduce ? 0 : clock.elapsedTime;
      const target = Math.min(1, Math.max(0, scrollY / maxScroll()));
      prog += (target - prog) * (1 - Math.pow(0.001, dt));       // smooth follow
      mouse.cx += (mouse.x - mouse.cx) * 0.05; mouse.cy += (mouse.y - mouse.cy) * 0.05;

      camPath.getPoint(prog, tmp); lookPath.getPoint(prog, lk);
      const street = 1 - Math.min(1, tmp.y / 40);                 // 0 sky .. 1 street
      camera.position.set(tmp.x + mouse.cx * 3 * street + Math.sin(t * .5) * .25 * street, tmp.y + Math.sin(t * .7) * .1 * street, tmp.z);
      camera.lookAt(lk.x + mouse.cx * 6, lk.y - mouse.cy * 3, lk.z);
      camera.rotation.z = Math.sin(t * .3) * .01 * street;

      bMatShared.uTime.value = t; rainU.uCam.value.copy(camera.position);

      // lightning
      if (!reduce) { if (t > nextFlash) { flash = 1; nextFlash = t + 6 + Math.random() * 9; } flash *= 0.88; bMatShared.uFlash.value = flash > .02 ? flash * (Math.random() > .3 ? 1 : .4) : 0; }

      // flying cars
      if (!reduce) {
        const a = carG.attributes.position.array;
        for (let i = 0; i < CN; i++) { a[i * 3 + 2] += cs[i] * dt; if (a[i * 3 + 2] > 130) a[i * 3 + 2] = -320; else if (a[i * 3 + 2] < -320) a[i * 3 + 2] = 130; }
        carG.attributes.position.needsUpdate = true;
      }

      hudAlt.textContent = 'ALT ' + String(Math.round(camera.position.y * 2.5)).padStart(3, '0') + 'm';
      hudDist.textContent = 'DIST ' + String(Math.max(0, Math.round(85 - camera.position.z))).padStart(3, '0') + 'm';
      renderer.render(scene, camera);
    })();
  }

  /* ---------- hero intro ---------- */
  const h1 = document.querySelector('.hero h1');
  function heroIntro() {
    ScrollTrigger.refresh();
    if (reduce) return;
    gsap.from('.hero-content > *', { y: 30, opacity: 0, duration: 0.9, stagger: 0.12, ease: 'power3.out' });
    const eb = document.querySelector('.hero .eyebrow'); scramble(eb, eb.textContent, 1);
    glitchBurst(); setInterval(glitchBurst, 4500);
  }
  function glitchBurst() { h1.classList.remove('go'); void h1.offsetWidth; h1.classList.add('go'); }

  if (reduce) return;

  /* ---------- scroll effects ---------- */
  gsap.to('.hero-content', { yPercent: -12, opacity: 0, scrollTrigger: { trigger: '.hero', start: 'top top', end: '70% top', scrub: true } });

  document.querySelectorAll('[data-scramble]:not(.hero .eyebrow)').forEach(el => {
    const final = el.textContent;
    ScrollTrigger.create({ trigger: el, start: 'top 85%', once: true, onEnter: () => scramble(el, final, 0.9) });
  });
  document.querySelectorAll('[data-hover-scramble]').forEach(el => {
    const final = el.textContent;
    el.closest('.feature-card').addEventListener('pointerenter', () => scramble(el, final, 0.5));
  });

  gsap.from('.feature-card', { scrollTrigger: { trigger: '.cards', start: 'top 80%' }, y: 50, opacity: 0, duration: 0.7, stagger: 0.15, ease: 'power2.out' });
  gsap.from('.tl-item', { scrollTrigger: { trigger: '.work-grid', start: 'top 80%' }, y: 50, opacity: 0, duration: 0.7, stagger: 0.12, ease: 'power2.out' });

  if (matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.feature-card').forEach(card => {
      const rx = gsap.quickTo(card, 'rotationX', { duration: 0.4 }), ry = gsap.quickTo(card, 'rotationY', { duration: 0.4 });
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        ry((x - .5) * 20); rx(-(y - .5) * 20);
        card.style.setProperty('--mx', x * 100 + '%'); card.style.setProperty('--my', y * 100 + '%');
      });
      card.addEventListener('pointerleave', () => { rx(0); ry(0); });
    });
  }

  /* ---------- CRM lead moves as you scroll (no pin) ---------- */
  const steps = [...document.querySelectorAll('.steps li')];
  const setStep = i => steps.forEach((s, k) => s.classList.toggle('on', k === i));
  const slots = { new: document.querySelector('[data-col="new"] .slot'), talk: document.querySelector('[data-col="talk"] .slot'), won: document.querySelector('[data-col="won"] .slot') };
  const lead = document.querySelector('.lead'), winCol = document.querySelector('.col.win');
  const dx = to => () => slots[to].getBoundingClientRect().left - slots.new.getBoundingClientRect().left;
  gsap.set('.toast', { opacity: 0, y: 8 });
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '.board', start: 'top 70%', end: 'bottom 25%', scrub: 0.6, invalidateOnRefresh: true,
      onUpdate: self => { const p = self.progress; setStep(p < .33 ? 0 : p < .66 ? 1 : 2); winCol.classList.toggle('hit', p > .95); }
    }
  });
  tl.to(lead, { x: dx('talk'), duration: 1, ease: 'power2.inOut' }).to({}, { duration: .3 })
    .to(lead, { x: dx('won'), duration: 1, ease: 'power2.inOut' }).to('.toast', { opacity: 1, y: 0, duration: .4 });

  gsap.from('.terminal p', { opacity: 0, x: -20, stagger: .35, scrollTrigger: { trigger: '.terminal', start: 'top 85%' } });

  document.fonts.ready.then(() => ScrollTrigger.refresh());
  addEventListener('load', () => ScrollTrigger.refresh());
})();
