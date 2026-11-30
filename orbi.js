// Orbi · 星宝: the Wanet Lab mascot, a small blue star being with a glowing orb.
// Reusable in any app: createOrbi({ parent }) adds a little transparent canvas with Orbi and a speech bubble;
// buildOrbi() gives just the 3D model, to place inside another scene.
//   orbi.say(text, ms)   show a speech bubble (and Orbi talks)
//   orbi.glow(color)     change the orb's colour, e.g. to match a lesson
//   orbi.wave()          a happy wave
//   orbi.snapshot(px)    a still picture of Orbi (PNG data URL with a see-through background), px tall
// Orbi teaches; it never sells products.
import * as THREE from 'three';

// The Orbi model on its own (about 2.3 units tall, feet at y = 0), for use inside any three.js scene.
export function buildOrbi() {
  const root = new THREE.Group();
  const gradientMap = new THREE.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, THREE.RedFormat); gradientMap.needsUpdate = true;
  const toon = c => new THREE.MeshToonMaterial({ color: c, gradientMap });
  const lineMat = new THREE.MeshBasicMaterial({ color: '#1b1d45', side: THREE.BackSide });
  const mesh = (geo, mat, pos, scale, parent, line = .05) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(...pos); if (scale) m.scale.set(...scale); parent.add(m);
    if (line) { const o = new THREE.Mesh(geo, lineMat); o.scale.setScalar(1 + line); m.add(o); }
    return m;
  };
  const group = (p, pos = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); p.add(g); return g; };

  const skin = toon('#6aaef0'), belly = toon('#bfe0ff');
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1d2350' }), white = new THREE.MeshBasicMaterial({ color: '#fff' });
  const body = group(root);
  mesh(new THREE.SphereGeometry(.5, 32, 24), skin, [0, .55, 0], [1, .95, .9], body);
  mesh(new THREE.SphereGeometry(.3, 24, 18), belly, [0, .5, .3], [1, 1, .4], body, 0);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.16, 18, 12), skin, [s * .22, .08, .1], [1.1, .55, 1.4], body);
  const head = group(body, [0, 1.45, 0]);
  mesh(new THREE.SphereGeometry(.62, 40, 30), skin, [0, 0, 0], [1.08, 1, .95], head);
  const eyes = [-1, 1].map(s => {
    const e = group(head, [s * .275, -.02, .52]);
    mesh(new THREE.SphereGeometry(.19, 24, 18), eyeMat, [0, 0, 0], [.78, 1, .45], e, 0);
    mesh(new THREE.SphereGeometry(.056, 12, 10), white, [-.05, .075, .07], [1, 1, .5], e, 0);
    mesh(new THREE.SphereGeometry(.028, 12, 10), white, [.05, -.06, .07], [1, 1, .5], e, 0);
    return e;
  });
  const mouth = mesh(new THREE.SphereGeometry(.07, 16, 12), toon('#c2405a'), [0, -.27, .55], [1, .35, .4], head, .1);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.085, 14, 10), toon('#ff9fb8'), [s * .45, -.19, .48], [1, .6, .3], head, 0);
  // antennae (their glowing star tips are added below, with the orb's light)
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(s * .22, .5, 0), new THREE.Vector3(s * .32, .78, .02), new THREE.Vector3(s * .44, .91, .05)]);
    mesh(new THREE.TubeGeometry(curve, 16, .035, 8), skin, [0, 0, 0], null, head, .12);
  }
  const arms = [-1, 1].map(s => { const p = group(body, [s * .36, .78, .12]); const a = mesh(new THREE.CapsuleGeometry(.09, .3, 6, 12), skin, [0, -.06, .18], null, p); a.rotation.x = 1.1; p.rotation.z = s * .7; return p; });
  // the glowing orb: a bright soft core, a big halo and a twinkling star, all drawn as light (no hard edge)
  const orb = group(body, [0, .82, .66]);
  const spriteTex = draw => { const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const haloMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, color: '#9fd8ff', map: spriteTex(g => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(.3, 'rgba(255,255,255,.6)'); r.addColorStop(.6, 'rgba(255,255,255,.2)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }) });
  const haloSprite = new THREE.Sprite(haloMat); haloSprite.scale.setScalar(1.25); haloSprite.position.z = .1; orb.add(haloSprite);
  // the orb's light is drawn on top (no depth test), so it never flickers against Orbi's tummy
  haloMat.depthTest = false; haloSprite.renderOrder = 10;
  const coreMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, color: '#ffffff', map: spriteTex(g => {
    const r = g.createRadialGradient(118, 110, 0, 128, 128, 120); r.addColorStop(0, '#ffffff'); r.addColorStop(.55, '#e6f6ff'); r.addColorStop(.85, 'rgba(190,230,255,.95)'); r.addColorStop(1, 'rgba(160,215,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }) });
  const core = new THREE.Sprite(coreMat); core.scale.setScalar(.5); orb.add(core); coreMat.depthTest = false; core.renderOrder = 11;
  const starMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, map: spriteTex(g => {
    g.translate(128, 128); g.fillStyle = '#fff6c8'; g.shadowColor = '#ffd84a'; g.shadowBlur = 24;
    g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = k % 2 ? 22 : 92; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); }) });
  const star = new THREE.Sprite(starMat); star.scale.setScalar(.3); star.position.z = .02; orb.add(star); starMat.depthTest = false; star.renderOrder = 12;

  // the antenna tips are little lights too: a warm yellow glow with a twinkling star, like the orb
  const tipGlowTex = spriteTex(g => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,248,210,1)'); r.addColorStop(.45, 'rgba(255,228,130,.8)'); r.addColorStop(.7, 'rgba(255,216,74,.3)'); r.addColorStop(1, 'rgba(255,216,74,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
  const tips = [-1, 1].map(s => {
    const tip = new THREE.Group(); tip.position.set(s * .48, .97, .05); head.add(tip);
    const glowMat = new THREE.SpriteMaterial({ map: tipGlowTex, transparent: true, depthWrite: false, depthTest: false });
    const glow = new THREE.Sprite(glowMat); glow.scale.setScalar(.42); glow.renderOrder = 10; tip.add(glow);
    const sMat = starMat.clone(); sMat.depthTest = false;
    const sp = new THREE.Sprite(sMat); sp.scale.setScalar(.2); sp.renderOrder = 11; tip.add(sp);
    tip.userData = { glow, star: sp };
    return tip;
  });
  // swap the glowing core for another picture (for example a yin-yang orb in the 内经 lessons)
  const setOrbPicture = tex => { tex.colorSpace = THREE.SRGBColorSpace; coreMat.map = tex; coreMat.color.set('#ffffff'); coreMat.needsUpdate = true; star.visible = false; core.scale.setScalar(.46); };
  return { root, body, head, eyes, mouth, arms, tips, orb, haloMat, haloSprite, coreMat, core, starMat, star, setOrbPicture };
}

export function createOrbi({ parent, size = 110, bubbleSide = 'right' } = {}) {
  const box = document.createElement('div');
  box.className = 'orbi';
  box.style.cssText = `position:absolute;width:${size}px;height:${size * 1.25}px;pointer-events:none;z-index:3;`;
  const bubble = document.createElement('div');
  bubble.className = 'orbi-bubble';
  bubble.style.cssText = `position:absolute;top:8px;${bubbleSide === 'right' ? `left:${size - 6}px` : `right:${size - 6}px`};max-width:190px;width:max-content;background:#fff;color:#1d2350;
    border:2px solid #1d2350;border-radius:14px;padding:7px 11px;font:600 13px/1.35 Inter,"PingFang SC",system-ui,sans-serif;box-shadow:0 4px 0 #1d2350;
    opacity:0;transform:scale(.6);transform-origin:${bubbleSide === 'right' ? 'left' : 'right'} center;transition:opacity .25s,transform .3s cubic-bezier(.3,1.6,.5,1);`;
  box.append(bubble);
  parent.append(box);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(size, size * 1.25);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  box.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, .8, .1, 50);
  camera.position.set(0, 1.2, 7); camera.lookAt(0, 1.15, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a80c0, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(-3, 5, 6); scene.add(key);

  const o = buildOrbi(); scene.add(o.root);
  const { body, head, eyes, mouth, arms, tips, haloMat, haloSprite, coreMat, starMat, star } = o;

  let talkUntil = 0, waveAt = -9, hideTimer = 0, still = false;
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (still) return;
    const t = clock.getElapsedTime();
    body.position.y = Math.sin(t * 1.6) * .05; body.rotation.y = Math.sin(t * .6) * .18;
    head.rotation.z = Math.sin(t * 1.1) * .05;
    const b = (t % 3.6) < .12 ? .1 : 1; eyes.forEach(e => e.scale.y = b);
    const talking = performance.now() < talkUntil;
    mouth.scale.y = talking ? .35 + .8 * Math.abs(Math.sin(t * 14)) : .35;
    haloSprite.scale.setScalar(1.2 + Math.sin(t * 3) * .12 + (talking ? .15 : 0));
    starMat.rotation = t * 1.2; star.scale.setScalar(.26 + Math.sin(t * 4) * .05);
    tips.forEach((s, i) => { s.userData.star.material.rotation = t * 1.6 * (i ? 1 : -1); s.userData.glow.scale.setScalar(.4 + Math.sin(t * 3 + i * 1.7) * .05); });
    const w = t - waveAt;
    arms[1].rotation.z = w < 1.6 ? 2.2 + Math.sin(w * 12) * .35 : .7;
    arms[1].rotation.x = w < 1.6 ? -1 : 0;
    renderer.render(scene, camera);
  });

  return {
    el: box,
    say(text, ms = 3500) {
      bubble.textContent = text; bubble.style.opacity = 1; bubble.style.transform = 'none';
      talkUntil = performance.now() + Math.min(ms, 400 + text.length * 70);
      clearTimeout(hideTimer); hideTimer = setTimeout(() => { bubble.style.opacity = 0; bubble.style.transform = 'scale(.6)'; }, ms);
    },
    glow(color) { haloMat.color.set(color); coreMat.color.set('#ffffff').lerp(new THREE.Color(color), .3); },
    wave() { waveAt = clock.getElapsedTime(); },
    snapshot(px = 2048, { halo = true } = {}) {
      // a calm front-facing pose with open eyes, rendered large
      still = true;
      body.position.y = 0; body.rotation.y = 0; head.rotation.z = 0; eyes.forEach(e => e.scale.y = 1);
      mouth.scale.y = .35; arms[1].rotation.set(0, 0, .7); haloSprite.scale.setScalar(1.3); starMat.rotation = .4; star.scale.setScalar(.3);
      const w = Math.round(px * .8);
      haloSprite.visible = halo; renderer.setPixelRatio(1); renderer.setSize(w, px, false); renderer.render(scene, camera); haloSprite.visible = true;
      const url = renderer.domElement.toDataURL('image/png');
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(size, size * 1.25);
      still = false; return url;
    },
  };
}
