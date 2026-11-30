// Vitamin lesson engine: one 3D grandma, several body scenes, 3D foods.
// Each episode is plain data (see episodes.js); the engine turns it into a ~16 s animation.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const DURATION = 16;

const ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
const lerp = (a, b, u) => a + (b - a) * u;
const clamp01 = x => Math.min(1, Math.max(0, x));
function kf(t, frames) {
  if (t <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i++) {
    const [t1, v1] = frames[i], [t0, v0] = frames[i - 1];
    if (t <= t1) {
      const u = ease((t - t0) / (t1 - t0));
      return Array.isArray(v0) ? v0.map((a, k) => lerp(a, v1[k], u)) : lerp(v0, v1, u);
    }
  }
  return frames[frames.length - 1][1];
}
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

export function createPlayer(ui) {
  const { stage, caption, endcard, playBtn, scrub, time, loading } = ui;

  // ---------- renderer ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const bgWarm = new THREE.Color('#f7d9bd'), bgXray = new THREE.Color('#22384f'), bgNight = new THREE.Color('#0e1734');
  scene.background = bgWarm.clone();
  const camera = new THREE.PerspectiveCamera(30, 2 / 3, 0.1, 50);
  const hemi = new THREE.HemisphereLight(0xfff1e0, 0xc98f6a, 1.3); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(3, 6, 5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -1, near: 1, far: 20 });
  key.shadow.radius = 4; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfe2ff, 1.8); rim.position.set(-4, 3, -3); scene.add(rim);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 768), 0.3, 0.4, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, ...o });
  const glowMat = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: .4, transparent: true, opacity: 0 });
  function mesh(geo, mat, pos = [0, 0, 0], scale = [1, 1, 1], parent = scene) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos); m.scale.set(...scale);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }
  const group = (parent, pos = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); parent.add(g); return g; };

  // ---------- kitchen ----------
  const wallMat = std('#f6d3b1');
  mesh(new THREE.PlaneGeometry(30, 16), wallMat, [0, 4, -2.6]).castShadow = false;
  mesh(new THREE.BoxGeometry(1.5, 1.7, .08), std('#fff6ea'), [-1.75, 2.75, -2.55]);
  const paneMat = new THREE.MeshStandardMaterial({ color: '#dff1ff', emissive: '#cfe9ff', emissiveIntensity: .15 });
  for (const [x, y] of [[-2.06, 3.15], [-1.44, 3.15], [-2.06, 2.35], [-1.44, 2.35]]) mesh(new THREE.BoxGeometry(.55, .68, .02), paneMat, [x, y, -2.5]);
  mesh(new THREE.BoxGeometry(1.2, .08, .4), std('#d99a6c'), [1.85, 2.15, -2.4]);
  mesh(new THREE.CylinderGeometry(.16, .12, .3, 24), std('#e0855a'), [1.85, 2.34, -2.4]);
  const leafMat = std('#6fae6c');
  mesh(new THREE.SphereGeometry(.17, 20, 16), leafMat, [1.78, 2.62, -2.4], [1, 1.4, 1]);
  mesh(new THREE.SphereGeometry(.13, 20, 16), leafMat, [1.98, 2.56, -2.4], [1, 1.5, 1]);
  mesh(new THREE.SphereGeometry(.12, 20, 16), leafMat, [1.86, 2.85, -2.4], [1, 1.5, 1]);
  mesh(new THREE.BoxGeometry(8, .12, 1.7), std('#c98656', { roughness: .4 }), [0, .7, .95]);
  mesh(new THREE.BoxGeometry(8, 1.6, 1.5), std('#f1c08f'), [0, -.15, 1.0]);
  for (let i = -3; i <= 3; i++) mesh(new THREE.BoxGeometry(.03, 1.1, .02), std('#d9a675'), [i * 1.1 + .55, -.1, 1.76]);

  // night sky (vitamin A)
  const night = group(scene);
  const moon = mesh(new THREE.SphereGeometry(.32, 32, 24), new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#fff1b0', emissiveIntensity: 1.4, transparent: true, opacity: 0 }), [1.7, 3.7, -2.4], [1, 1, 1], night);
  const starMatNight = new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 2, 1.6), transparent: true, opacity: 0 });
  const rs = rng(11);
  for (let i = 0; i < 40; i++) mesh(new THREE.SphereGeometry(.025, 6, 4), starMatNight, [(rs() - .5) * 6, 1.6 + rs() * 3.2, -2.5], [1, 1, 1], night);

  // ---------- character ----------
  const char = group(scene);
  const skinBody = std('#f3c4a0', { transparent: true });
  const topMat = std('#26a3ba', { transparent: true });
  const skinFace = std('#f5c8a4');
  const dark = std('#2a1d17', { roughness: .2 });
  mesh(new THREE.CapsuleGeometry(.44, .7, 8, 32), topMat, [0, 1.06, 0], [1.05, 1, .78], char);
  const skinNeck = std('#f3c4a0', { transparent: true });  // own material so it can flush with the face
  mesh(new THREE.CylinderGeometry(.15, .17, .34, 24), skinNeck, [0, 1.86, 0], [1, 1, 1], char);
  mesh(new THREE.TorusGeometry(.2, .035, 12, 32), std('#1d8597', { transparent: true }), [0, 1.74, 0], [1, 1, .8], char).rotation.x = Math.PI / 2;
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -.06); heartShape.bezierCurveTo(-.12, .02, -.07, .12, 0, .06); heartShape.bezierCurveTo(.07, .12, .12, .02, 0, -.06);
  mesh(new THREE.ExtrudeGeometry(heartShape, { depth: .02, bevelEnabled: false }), std('#ffd25e', { transparent: true }), [-.2, 1.42, .33], [1.2, 1.2, 1], char).rotation.y = -.25;

  const L1 = .5, L2 = .52;
  const jointMat = glowMat('#ffd166');
  const boneMat = new THREE.MeshStandardMaterial({ color: '#f4f8ff', emissive: '#bfe6ff', emissiveIntensity: 0, roughness: .35, transparent: true, opacity: 0 });
  function makeArm(side) {
    const shoulder = group(char, [side * .5, 1.6, 0]);
    mesh(new THREE.SphereGeometry(.16, 24, 16), topMat, [0, 0, 0], [1, 1, 1], shoulder);
    mesh(new THREE.CapsuleGeometry(.125, L1 - .1, 8, 20), skinBody, [0, -L1 / 2, 0], [1, 1, 1], shoulder);
    const bicep = mesh(new THREE.SphereGeometry(.12, 24, 16), glowMat('#ff7a2f'), [0, -L1 * .5, .05], [1, 1.6, 1], shoulder);
    mesh(new THREE.CapsuleGeometry(.032, L1 - .12, 6, 10), boneMat, [0, -L1 / 2, 0], [1, 1, 1], shoulder);
    const elbow = group(shoulder, [0, -L1, 0]);
    mesh(new THREE.CapsuleGeometry(.11, L2 - .14, 8, 20), skinBody, [0, -L2 / 2, 0], [1, 1, 1], elbow);
    mesh(new THREE.CapsuleGeometry(.028, L2 - .16, 6, 10), boneMat, [0, -L2 / 2, 0], [1, 1, 1], elbow);
    const hand = mesh(new THREE.SphereGeometry(.14, 24, 16), skinBody, [0, -L2, 0], [1, 1, 1], elbow);
    const jointGlow = [shoulder, elbow, hand].map(parent => mesh(new THREE.SphereGeometry(parent === hand ? .1 : .13, 20, 14), jointMat, [0, 0, .03], [1, 1, 1], parent));
    return { shoulder, elbow, hand, bicep, jointGlow };
  }
  const armR = makeArm(1), armL = makeArm(-1);
  const DOWN = new THREE.Vector3(0, -1, 0), _q = new THREE.Quaternion();
  function solveArm(arm, target, pole) {
    const S = arm.shoulder.position;
    const P = new THREE.Vector3(...target).sub(S);
    const d = Math.min(P.length(), L1 + L2 - 1e-3);
    const dir = P.clone().normalize();
    const a = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const perp = new THREE.Vector3(...pole).projectOnPlane(dir).normalize();
    const E = dir.clone().multiplyScalar(Math.cos(a) * L1).add(perp.multiplyScalar(Math.sin(a) * L1));
    arm.shoulder.quaternion.setFromUnitVectors(DOWN, E.clone().normalize());
    const fore = dir.multiplyScalar(d).sub(E).normalize();
    _q.copy(arm.shoulder.quaternion).invert();
    arm.elbow.quaternion.setFromUnitVectors(DOWN, fore.applyQuaternion(_q));
  }

  // head
  const head = group(char, [0, 2.42, 0]);
  mesh(new THREE.SphereGeometry(.6, 48, 32), skinFace, [0, 0, 0], [1, .96, .95], head);
  const eyes = [], happyEyes = [], eyeGlows = [], beams = [];
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(.075, 24, 16), dark, [s * .2, .04, .52], [1, 1.25, .6], head);
    mesh(new THREE.SphereGeometry(.026, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [.03, .035, .07], [1, .8, 1], e);
    eyes.push(e);
    const h = mesh(new THREE.TorusGeometry(.065, .018, 8, 20, Math.PI), dark, [s * .2, .02, .55], [1, 1, 1], head);
    h.visible = false; happyEyes.push(h);
    eyeGlows.push(mesh(new THREE.SphereGeometry(.12, 24, 16), glowMat('#ffb347'), [s * .2, .04, .52], [1, 1.1, .5], head));
    const beam = mesh(new THREE.ConeGeometry(.35, 2.2, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe29a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), [s * .2, .04, 1.65], [1, 1, 1], head);
    beam.rotation.x = -Math.PI / 2; beams.push(beam);
    mesh(new THREE.TorusGeometry(.15, .022, 12, 40), std('#7a4630', { metalness: .3, roughness: .3 }), [s * .2, .04, .575], [1, 1, 1], head);
    mesh(new THREE.SphereGeometry(.1, 20, 12), new THREE.MeshStandardMaterial({ color: '#ff8e8e', transparent: true, opacity: .55, roughness: .8 }), [s * .33, -.13, .46], [1, .6, .35], head);
  }
  mesh(new THREE.CylinderGeometry(.018, .018, .12, 8), std('#7a4630'), [0, .07, .6], [1, 1, 1], head).rotation.z = Math.PI / 2;
  mesh(new THREE.SphereGeometry(.055, 16, 12), std('#eeb08a'), [0, -.06, .58], [1, .8, 1], head);
  const smile = mesh(new THREE.TorusGeometry(.1, .024, 8, 24, Math.PI), std('#9c3f35'), [0, -.18, .54], [1, 1, 1], head);
  smile.rotation.z = Math.PI;
  const openMouth = mesh(new THREE.CircleGeometry(.12, 32, Math.PI, Math.PI), new THREE.MeshStandardMaterial({ color: '#8c2f2a', side: THREE.DoubleSide }), [0, -.17, .555], [1, 1, 1], head);
  mesh(new THREE.CircleGeometry(.06, 20, Math.PI, Math.PI), new THREE.MeshStandardMaterial({ color: '#ff8a8a', side: THREE.DoubleSide }), [0, -.06, .004], [1, 1, 1], openMouth);
  openMouth.rotation.x = -.15; openMouth.visible = false;
  const nomMouth = mesh(new THREE.SphereGeometry(.07, 20, 12), new THREE.MeshStandardMaterial({ color: '#7d2a26' }), [0, -.19, .55], [1, 1, .4], head);
  nomMouth.visible = false;

  // grey bob + flower clip
  const hairMat = std('#dcdce4', { roughness: .45, side: THREE.DoubleSide });
  mesh(new THREE.SphereGeometry(.665, 72, 40, Math.PI / 2 + .82, Math.PI * 2 - 1.64, 0, 2.05), hairMat, [0, .04, -.02], [1.02, 1.06, 1.02], head);
  mesh(new THREE.SphereGeometry(.665, 72, 40, Math.PI / 2 - .98, 1.96, 0, .8), hairMat, [0, .05, 0], [1.03, 1.05, 1.04], head).rotation.y = .12;
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(.09, .05, 12, 24), hairMat, [s * .55, -.36, .12], [1, 1, 1], head).rotation.y = Math.PI / 2;
  const clip = group(head, [.42, .38, .38]);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; mesh(new THREE.SphereGeometry(.06, 16, 12), std('#ff9db5'), [Math.cos(a) * .07, Math.sin(a) * .07, 0], [1, 1, .5], clip); }
  mesh(new THREE.SphereGeometry(.045, 16, 12), std('#ffd34d'), [0, 0, .02], [1, 1, .6], clip);

  // ---------- inside the body ----------
  const muscleMat = glowMat('#ff7a2f');
  mesh(new THREE.SphereGeometry(.2, 24, 16), muscleMat, [-.19, 1.45, .22], [1, .62, .45], char);
  mesh(new THREE.SphereGeometry(.2, 24, 16), muscleMat, [.19, 1.45, .22], [1, .62, .45], char);
  for (const y of [1.2, 1.04, .88]) for (const x of [-.085, .085]) mesh(new THREE.SphereGeometry(.07, 16, 12), muscleMat, [x, y, .27], [1, 1.2, .6], char);
  const stomach = mesh(new THREE.SphereGeometry(.17, 24, 16), glowMat('#ff5a2a'), [.06, .98, .18], [1.2, .9, .8], char);

  // skeleton
  const skeleton = group(char);
  for (let i = 0; i < 9; i++) mesh(new THREE.CylinderGeometry(.05, .05, .07, 16), boneMat, [0, .8 + i * .11, -.08], [1, 1, .8], skeleton);
  for (let i = 0; i < 5; i++) {
    const r = mesh(new THREE.TorusGeometry(.3 - Math.abs(i - 1.5) * .02, .022, 8, 32, Math.PI * 1.5), boneMat, [0, 1.58 - i * .1, -.02], [1, .75, 1], skeleton);
    r.rotation.set(Math.PI / 2, 0, Math.PI * .25 + Math.PI);
  }
  for (const s of [-1, 1]) { const c = mesh(new THREE.CapsuleGeometry(.025, .3, 6, 10), boneMat, [s * .22, 1.7, .08], [1, 1, 1], skeleton); c.rotation.z = Math.PI / 2 + s * .15; }
  const teeth = mesh(new THREE.BoxGeometry(.12, .035, .02), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0, transparent: true, opacity: 0 }), [0, -.145, .565], [1, 1, 1], head);

  // heart + red blood cells
  const heart = group(char, [.12, 1.43, .18]);
  const heartMat = glowMat('#ff3355');
  mesh(new THREE.SphereGeometry(.07, 20, 14), heartMat, [-.05, .03, 0], [1, 1, .8], heart);
  mesh(new THREE.SphereGeometry(.07, 20, 14), heartMat, [.05, .03, 0], [1, 1, .8], heart);
  const hc = mesh(new THREE.ConeGeometry(.1, .14, 20), heartMat, [0, -.06, 0], [1, 1, .7], heart); hc.rotation.z = Math.PI;
  const cellMat = new THREE.MeshStandardMaterial({ color: '#e8283c', emissive: '#ff2040', emissiveIntensity: 0, roughness: .35, transparent: true, opacity: 0 });
  const cells = [];
  for (let i = 0; i < 36; i++) cells.push(mesh(new THREE.TorusGeometry(.035, .022, 10, 20), cellMat, [0, 0, 0], [1, 1, .7], char));
  let bloodLoops = [];

  // thyroid (iodine): two glowing lobes at the front of the neck
  const thyroidMat = glowMat('#4aa3d9');
  const thyroid = group(char, [0, 1.8, .16]);
  for (const s of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(.07, 20, 14), thyroidMat, [s * .075, 0, 0], [.9, 1.4, .45], thyroid); l.rotation.z = s * .45; }
  const thyroidHalo = mesh(new THREE.TorusGeometry(.17, .012, 8, 40), glowMat('#4aa3d9'), [0, 0, .02], [1, .8, 1], thyroid);
  mesh(new THREE.CylinderGeometry(.018, .018, .06, 10), thyroidMat, [0, -.01, 0], [1, 1, .6], thyroid).rotation.z = Math.PI / 2;

  // gut: glowing intestine with friendly bacteria moving along it
  const gutMat = glowMat('#ffb36b');
  const gutPath = new THREE.CatmullRomCurve3([[-.2, 1.2, .26], [.18, 1.18, .28], [.21, 1.08, .28], [-.18, 1.06, .28], [-.21, .96, .28], [.18, .94, .28], [.16, .84, .26]].map(p => new THREE.Vector3(...p)));
  const gut = mesh(new THREE.TubeGeometry(gutPath, 80, .045, 10), gutMat, [0, 0, 0], [1, 1, 1], char);
  const bugMat = new THREE.MeshStandardMaterial({ color: '#7fe08a', emissive: '#4cd964', emissiveIntensity: 0, transparent: true, opacity: 0 });
  const bugs = [];
  for (let i = 0; i < 12; i++) { const b = mesh(new THREE.CapsuleGeometry(.018, .04, 4, 8), bugMat, [0, 0, 0], [1, 1, 1], char); bugs.push(b); }
  // liver: on the body's right side, under the ribs
  const liverMat = glowMat('#d9624a');
  const liver = mesh(new THREE.SphereGeometry(.16, 24, 16), liverMat, [-.15, 1.17, .2], [1.5, .75, .6], char);
  liver.rotation.z = -.25;

  // sleep / calm: little Z letters float up beside the head
  const zShape = new THREE.Shape([[0, 0], [1, 0], [1, .2], [.32, .8], [1, .8], [1, 1], [0, 1], [0, .8], [.68, .2], [0, .2]].map(([x, y]) => new THREE.Vector2(x - .5, y - .5)));
  const zMat = new THREE.MeshStandardMaterial({ color: '#e8e4ff', emissive: '#b9a8ff', emissiveIntensity: 0, transparent: true, opacity: 0 });
  const zees = [0, 1, 2].map(i => mesh(new THREE.ExtrudeGeometry(zShape, { depth: .15, bevelEnabled: false }), zMat, [0, 0, 0], [.11 + i * .03, .11 + i * .03, .11], char));

  // brain: a glowing "bright idea" lightbulb pops up above the head
  const bulb = group(head, [0, 1.0, .1]);
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff3b0', emissive: '#ffd54f', emissiveIntensity: 0, transparent: true, opacity: 0 });
  mesh(new THREE.SphereGeometry(.16, 24, 18), bulbMat, [0, 0, 0], [1, 1.1, 1], bulb);
  const bulbBaseMat = new THREE.MeshStandardMaterial({ color: '#9e9e9e', metalness: .6, roughness: .3, transparent: true, opacity: 0 });
  mesh(new THREE.CylinderGeometry(.075, .07, .12, 16), bulbBaseMat, [0, -.21, 0], [1, 1, 1], bulb);
  const rays = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const r = mesh(new THREE.BoxGeometry(.025, .1, .02), bulbMat, [Math.cos(a) * .3, Math.sin(a) * .3, 0], [1, 1, 1], bulb); r.rotation.z = a - Math.PI / 2; rays.push(r); }

  // immune bubble + germs
  const bubble = mesh(new THREE.SphereGeometry(1.25, 48, 32), new THREE.MeshPhysicalMaterial({ color: '#8fe3ff', emissive: '#4cc3d9', emissiveIntensity: 0, transparent: true, opacity: 0, roughness: 0, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide }), [0, 1.75, 0], [1, 1.12, 1], char);
  const germMat = new THREE.MeshStandardMaterial({ color: '#7ccf5a', roughness: .5, flatShading: true });
  const germs = [];
  const rg = rng(23);
  for (let i = 0; i < 9; i++) {
    const g = group(char);
    mesh(new THREE.IcosahedronGeometry(.11, 0), germMat, [0, 0, 0], [1, 1, 1], g);
    for (const s of [-1, 1]) {
      const e = mesh(new THREE.SphereGeometry(.03, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [s * .04, .03, .09], [1, 1, 1], g);
      mesh(new THREE.SphereGeometry(.015, 8, 6), new THREE.MeshBasicMaterial({ color: '#111111' }), [0, 0, .02], [1, 1, 1], e);
    }
    const a = rg() * Math.PI * 2, el = (rg() - .3) * 1.2;
    g.userData = { dir: new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.abs(Math.sin(a)) * .8 + .2).normalize(), phase: rg() * 2.4 };
    germs.push(g);
  }

  // free radicals (vitamin E)
  const radMat = new THREE.MeshStandardMaterial({ color: '#8b5cf6', emissive: '#7c3aed', emissiveIntensity: .6, roughness: .4, flatShading: true });
  const shieldMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, .6), transparent: true, opacity: 0, depthWrite: false });
  const radicals = [];
  const rr = rng(31);
  for (let i = 0; i < 10; i++) {
    const r = mesh(new THREE.OctahedronGeometry(.1, 0), radMat, [0, 0, 0], [1, 1, 1], char);
    const target = new THREE.Vector3((rr() - .5) * .7, .9 + rr() * 1.4, .35);
    const from = target.clone().add(new THREE.Vector3((rr() - .5) * 3, (rr() - .3) * 1.5, 1.2 + rr()));
    const flash = mesh(new THREE.SphereGeometry(.16, 16, 12), shieldMat.clone(), target.toArray(), [1, 1, 1], char);
    r.userData = { target, from, t0: 6.8 + i * .32, flash };
    radicals.push(r);
  }

  // skin glow sparkles (zinc) + general sparkles
  const sparkleMat = new THREE.MeshStandardMaterial({ color: '#fff4c4', emissive: '#ffe680', emissiveIntensity: 2.4, transparent: true, opacity: 0 });
  const sparkles = [];
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    sparkles.push(mesh(new THREE.OctahedronGeometry(.06), sparkleMat, [Math.cos(a) * (.8 + (i % 2) * .2), 2.4 + Math.sin(a) * .75, .4], [1, 1, .35], char));
  }

  // travelling spark
  const sparkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 1) });
  const spark = mesh(new THREE.SphereGeometry(.065, 16, 12), sparkMat, [0, 0, 0], [1, 1, 1], char);
  const sparkLight = new THREE.PointLight(0xffa040, 0, 1.6); spark.add(sparkLight);
  const C = (...pts) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const pathIn = C([0, 2.22, .45], [0, 1.9, .16], [.02, 1.45, .14], [.06, .98, .2]);
  const targets = {
    eyes: C([.06, .98, .2], [0, 1.5, .15], [0, 1.95, .2], [0, 2.3, .4], [-.2, 2.46, .52]),
    skin: C([.06, .98, .2], [0, 1.5, .2], [0, 1.95, .3], [0, 2.3, .55]),
    bones: C([.06, .98, .2], [0, 1.2, 0], [0, 1.5, -.08]),
    blood: C([.06, .98, .2], [.1, 1.2, .15], [.12, 1.43, .18]),
    energy: C([.06, .98, .2], [.25, 1.3, .2], [.5, 1.62, .1]),
    muscles: C([.06, .98, .2], [.12, 1.3, .2], [.12, 1.43, .18]),
    immune: C([.06, .98, .2], [0, 1.4, .3], [0, 1.75, .4]),
    antioxidant: C([.06, .98, .2], [0, 1.4, .3], [0, 1.75, .4]),
    thyroid: C([.06, .98, .2], [0, 1.3, .18], [0, 1.65, .14], [0, 1.82, .14]),
    gut: C([.06, .98, .2], [0, 1.1, .27], [-.18, 1.06, .28]),
    liver: C([.06, .98, .2], [-.05, 1.08, .22], [-.15, 1.17, .22]),
    joints: C([.06, .98, .2], [.25, 1.3, .2], [.5, 1.62, .1]),
    sleep: C([.06, .98, .2], [0, 1.5, .15], [0, 1.95, .2], [0, 2.4, .5]),
    brain: C([.06, .98, .2], [0, 1.5, .15], [0, 1.95, .2], [0, 2.7, .3], [0, 3.4, .15]),
  };

  // confetti
  const confetti = [];
  const rc = rng(7);
  const confColors = ['#ff5c7a', '#ffd34d', '#4cc3d9', '#8be07a', '#b98cff', '#ff9a3c'];
  for (let i = 0; i < 70; i++) {
    const m = mesh(new THREE.BoxGeometry(.06, .1, .01), new THREE.MeshStandardMaterial({ color: confColors[i % 6], side: THREE.DoubleSide }), [0, -10, 0]);
    m.castShadow = false;
    m.userData = { v: [(rc() - .5) * 3.2, 2.2 + rc() * 2.6, .4 + rc() * 1.4], spin: [rc() * 10, rc() * 10, rc() * 10], delay: rc() * .25 };
    confetti.push(m);
  }

  // ---------- foods ----------
  const foodHolder = group(char);
  const FOOD = {
    carrot() { const g = new THREE.Group(); const b = mesh(new THREE.ConeGeometry(.09, .42, 20), std('#f37a1f'), [0, -.05, 0], [1, 1, 1], g); b.rotation.z = Math.PI; for (const r of [-.4, 0, .4]) { const l = mesh(new THREE.ConeGeometry(.025, .2, 8), std('#57a64a'), [r * .1, .24, 0], [1, 1, 1], g); l.rotation.z = r; } return g; },
    sweetpotato() { const g = new THREE.Group(); mesh(new THREE.SphereGeometry(.12, 24, 16), std('#b5533a'), [0, 0, 0], [1.7, .85, .85], g); return g; },
    spinach() { const g = new THREE.Group(); for (const r of [-.5, 0, .5]) { const l = mesh(new THREE.SphereGeometry(.1, 20, 12), std('#2f8a3a'), [Math.sin(r) * .1, .05, 0], [.7, 1.4, .18], g); l.rotation.z = -r; } return g; },
    bread() { const g = new THREE.Group(); mesh(new THREE.BoxGeometry(.3, .22, .12), std('#f2d39b'), [0, -.03, 0], [1, 1, 1], g); const c = mesh(new THREE.CylinderGeometry(.15, .15, .12, 24, 1, false, 0, Math.PI), std('#c98a4a'), [0, .08, 0], [1, .55, 1], g); c.rotation.set(Math.PI / 2, 0, Math.PI / 2); return g; },
    beans() { const g = new THREE.Group(); const r = rng(5); for (let i = 0; i < 6; i++) mesh(new THREE.SphereGeometry(.05, 14, 10), std(i % 2 ? '#8a3b2a' : '#a8553a'), [(r() - .5) * .2, (r() - .5) * .16, (r() - .5) * .08], [1.4, .9, .9], g); return g; },
    nuts() { const g = new THREE.Group(); const r = rng(9); for (let i = 0; i < 5; i++) { const n = mesh(new THREE.SphereGeometry(.05, 14, 10), std('#b07a4a'), [(r() - .5) * .2, (r() - .5) * .16, (r() - .5) * .06], [1.5, .9, .7], g); n.rotation.z = r() * 3; } return g; },
    seeds() { const g = new THREE.Group(); const r = rng(13); for (let i = 0; i < 7; i++) { const n = mesh(new THREE.SphereGeometry(.04, 12, 8), std('#9fb36a'), [(r() - .5) * .22, (r() - .5) * .18, (r() - .5) * .05], [1.4, .8, .4], g); n.rotation.z = r() * 3; } return g; },
    sunflower() { const g = new THREE.Group(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const p = mesh(new THREE.SphereGeometry(.05, 12, 8), std('#ffcc2e'), [Math.cos(a) * .11, Math.sin(a) * .11, 0], [1.4, .7, .3], g); p.rotation.z = a; } mesh(new THREE.SphereGeometry(.08, 16, 12), std('#6b4423'), [0, 0, .02], [1, 1, .5], g); return g; },
    fish() { const g = new THREE.Group(); mesh(new THREE.SphereGeometry(.12, 24, 16), std('#ff9b7a'), [0, 0, 0], [1.7, .85, .55], g); const t = mesh(new THREE.ConeGeometry(.09, .14, 3), std('#ff8a66'), [-.24, 0, 0], [1, 1, .4], g); t.rotation.z = -Math.PI / 2; mesh(new THREE.SphereGeometry(.02, 8, 6), dark, [.13, .03, .06], [1, 1, 1], g); return g; },
    egg() { const g = new THREE.Group(); mesh(new THREE.SphereGeometry(.11, 24, 16), std('#fff3e0'), [0, 0, 0], [.85, 1.1, .85], g); return g; },
    milk() { const g = new THREE.Group(); mesh(new THREE.CylinderGeometry(.11, .09, .3, 24), std('#ffffff', { roughness: .3 }), [0, 0, 0], [1, 1, 1], g); mesh(new THREE.TorusGeometry(.11, .012, 8, 24), std('#e9eef5'), [0, .15, 0], [1, 1, 1], g).rotation.x = Math.PI / 2; return g; },
    orange() { const g = new THREE.Group(); mesh(new THREE.SphereGeometry(.13, 24, 16), std('#ff9a1f', { roughness: .7 }), [0, 0, 0], [1, 1, 1], g); mesh(new THREE.SphereGeometry(.04, 10, 8), std('#4f9a3c'), [.03, .13, 0], [1.6, .5, .8], g); return g; },
    strawberry() { const g = new THREE.Group(); const b = mesh(new THREE.ConeGeometry(.11, .2, 20), std('#e8344a'), [0, -.02, 0], [1, 1, 1], g); b.rotation.z = Math.PI; mesh(new THREE.SphereGeometry(.11, 20, 12), std('#e8344a'), [0, .07, 0], [1, .45, 1], g); mesh(new THREE.ConeGeometry(.09, .05, 6), std('#3f9a3c'), [0, .12, 0], [1, 1, 1], g); return g; },
    broccoli() { const g = new THREE.Group(); mesh(new THREE.CylinderGeometry(.035, .045, .16, 12), std('#9ccf6e'), [0, -.08, 0], [1, 1, 1], g); for (const [x, y] of [[-.07, .04], [.07, .04], [0, .08], [-.035, .1], [.04, .11]]) mesh(new THREE.SphereGeometry(.065, 14, 10), std('#2f7d32'), [x, y, 0], [1, 1, 1], g); return g; },
    sun() { const g = new THREE.Group(); mesh(new THREE.SphereGeometry(.12, 24, 16), new THREE.MeshStandardMaterial({ color: '#ffd23a', emissive: '#ffb800', emissiveIntensity: 1.2 }), [0, 0, 0], [1, 1, 1], g); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const r = mesh(new THREE.ConeGeometry(.03, .08, 8), new THREE.MeshStandardMaterial({ color: '#ffd23a', emissive: '#ffb800', emissiveIntensity: 1 }), [Math.cos(a) * .19, Math.sin(a) * .19, 0], [1, 1, 1], g); r.rotation.z = a - Math.PI / 2; } return g; },
    cheese() { const g = new THREE.Group(); const w = mesh(new THREE.CylinderGeometry(.17, .17, .12, 3), std('#ffcc4d'), [0, 0, 0], [1, 1, 1], g); w.rotation.x = Math.PI / 2; for (const [x, y] of [[-.03, .02], [.04, -.04]]) mesh(new THREE.SphereGeometry(.025, 10, 8), std('#e6a92e'), [x, y, .06], [1, 1, .4], g); return g; },
    beef() { const g = new THREE.Group(); mesh(new THREE.SphereGeometry(.14, 24, 16), std('#b8443c'), [0, 0, 0], [1.3, .9, .35], g); mesh(new THREE.TorusGeometry(.12, .018, 8, 24, Math.PI), std('#fbe7dc'), [0, 0, .04], [1.25, .8, 1], g); return g; },
    seaweed() { const g = new THREE.Group(); for (const [x, r] of [[-.07, .25], [0, -.1], [.07, .2]]) { const w = mesh(new THREE.TorusGeometry(.12, .022, 8, 20, Math.PI * .9), std('#2e6b45'), [x, -.06, 0], [.55, 1.2, .6], g); w.rotation.z = Math.PI * .55 + r; } return g; },
    chocolate() { const g = new THREE.Group(); mesh(new THREE.BoxGeometry(.28, .2, .04), std('#5a3220', { roughness: .4 }), [0, 0, 0], [1, 1, 1], g); for (const x of [-.07, .07]) for (const y of [-.05, .05]) mesh(new THREE.BoxGeometry(.11, .08, .02), std('#6e3d27', { roughness: .35 }), [x, y, .025], [1, 1, 1], g); return g; },
    grapes() { const g = new THREE.Group(); const pts = [[0, .08], [-.06, .03], [.06, .03], [0, -.02], [-.04, -.07], [.04, -.07], [0, -.12], [-.09, .08], [.09, .08]]; for (const [x, y] of pts) mesh(new THREE.SphereGeometry(.045, 14, 10), std('#7b3f9e', { roughness: .3 }), [x, y, 0], [1, 1, 1], g); mesh(new THREE.CylinderGeometry(.01, .01, .08, 6), std('#6b8e3d'), [0, .16, 0], [1, 1, 1], g); return g; },
    coffee() { const g = new THREE.Group(); mesh(new THREE.CylinderGeometry(.11, .09, .18, 24), std('#ffffff', { roughness: .3 }), [0, 0, 0], [1, 1, 1], g); mesh(new THREE.CircleGeometry(.1, 24), std('#5b3822'), [0, .091, 0], [1, 1, 1], g).rotation.x = -Math.PI / 2; mesh(new THREE.TorusGeometry(.05, .015, 8, 16), std('#ffffff'), [.12, 0, 0], [1, 1, 1], g); return g; },
    tea() { const g = new THREE.Group(); mesh(new THREE.CylinderGeometry(.11, .09, .16, 24), std('#e8f1df', { roughness: .3 }), [0, 0, 0], [1, 1, 1], g); mesh(new THREE.CircleGeometry(.1, 24), std('#8fbf5a'), [0, .081, 0], [1, 1, 1], g).rotation.x = -Math.PI / 2; const l = mesh(new THREE.SphereGeometry(.05, 12, 8), std('#4f8f3a'), [-.05, .14, 0], [1, .45, .2], g); l.rotation.z = .6; return g; },
    yogurt() { const g = new THREE.Group(); mesh(new THREE.CylinderGeometry(.12, .09, .14, 24), std('#ffffff', { roughness: .4 }), [0, 0, 0], [1, 1, 1], g); mesh(new THREE.SphereGeometry(.11, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std('#fff7ef'), [0, .07, 0], [1, .35, 1], g); mesh(new THREE.SphereGeometry(.03, 10, 8), std('#c2185b'), [.03, .11, .02], [1, 1, 1], g); mesh(new THREE.SphereGeometry(.03, 10, 8), std('#3949ab'), [-.03, .11, -.01], [1, 1, 1], g); return g; },
    root() { const g = new THREE.Group(); const m = std('#c9a26b'); for (const [x, y, r] of [[0, 0, 0], [-.08, -.04, .7], [.08, -.03, -.6], [.02, -.1, .2]]) { const p = mesh(new THREE.CapsuleGeometry(.035, .14, 4, 10), m, [x, y, 0], [1, 1, 1], g); p.rotation.z = r; } return g; },
    gingerroot() { const g = new THREE.Group(); const m = std('#d9b779'); for (const [x, y, sx] of [[0, 0, 1.4], [-.1, .05, 1], [.1, .06, 1], [.05, -.06, .9]]) mesh(new THREE.SphereGeometry(.06, 14, 10), m, [x, y, 0], [sx, .9, .8], g); return g; },
    herb() { const g = new THREE.Group(); mesh(new THREE.CylinderGeometry(.008, .008, .26, 6), std('#5d8a3a'), [0, 0, 0], [1, 1, 1], g); for (let i = 0; i < 6; i++) { const l = mesh(new THREE.SphereGeometry(.045, 12, 8), std('#5fa047'), [(i % 2 ? .05 : -.05), -.09 + i * .04, 0], [1.3, .55, .25], g); l.rotation.z = i % 2 ? -.5 : .5; } return g; },
    flower() { const g = new THREE.Group(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const p = mesh(new THREE.SphereGeometry(.04, 10, 8), std('#ffffff'), [Math.cos(a) * .08, Math.sin(a) * .08, 0], [1.4, .6, .3], g); p.rotation.z = a; } mesh(new THREE.SphereGeometry(.05, 14, 10), std('#ffcc2e'), [0, 0, .02], [1, 1, .6], g); return g; },
    cherry() { const g = new THREE.Group(); for (const x of [-.05, .05]) { mesh(new THREE.SphereGeometry(.06, 16, 12), std('#a3122a', { roughness: .25 }), [x, -.05, 0], [1, 1, 1], g); const st = mesh(new THREE.CylinderGeometry(.006, .006, .14, 6), std('#5d8a3a'), [x * .5, .04, 0], [1, 1, 1], g); st.rotation.z = -x * 4; } return g; },
    garlic() { const g = new THREE.Group(); mesh(new THREE.SphereGeometry(.11, 20, 14), std('#f3eee2'), [0, 0, 0], [1, .9, 1], g); mesh(new THREE.ConeGeometry(.04, .09, 10), std('#e8e0cc'), [0, .12, 0], [1, 1, 1], g); return g; },
    tomato() { const g = new THREE.Group(); mesh(new THREE.SphereGeometry(.12, 20, 14), std('#e53935', { roughness: .3 }), [0, 0, 0], [1, .85, 1], g); mesh(new THREE.ConeGeometry(.06, .03, 6), std('#3f9a3c'), [0, .11, 0], [1, 1, 1], g); return g; },
    cinnamon() { const g = new THREE.Group(); for (const x of [-.04, .04]) { const c = mesh(new THREE.CylinderGeometry(.03, .03, .3, 12, 1, true), std('#8b4a24', { side: THREE.DoubleSide }), [x, 0, 0], [1, 1, 1], g); c.rotation.z = x * 3; } return g; },
    algae() { const g = new THREE.Group(); const r = rng(17); for (let i = 0; i < 9; i++) mesh(new THREE.SphereGeometry(.035 + r() * .02, 12, 8), std(i % 2 ? '#1f7a4d' : '#2e9c63'), [(r() - .5) * .2, (r() - .5) * .16, (r() - .5) * .06], [1, 1, 1], g); return g; },
    apple() { const g = new THREE.Group(); mesh(new THREE.SphereGeometry(.12, 20, 14), std('#d32f2f', { roughness: .35 }), [0, 0, 0], [1, .92, 1], g); mesh(new THREE.CylinderGeometry(.008, .008, .06, 6), std('#5d4037'), [0, .13, 0], [1, 1, 1], g); const l = mesh(new THREE.SphereGeometry(.035, 10, 8), std('#4f9a3c'), [.04, .14, 0], [1.4, .5, .3], g); l.rotation.z = -.5; return g; },
    onion() { const g = new THREE.Group(); mesh(new THREE.SphereGeometry(.11, 20, 14), std('#8e3b6b', { roughness: .4 }), [0, 0, 0], [1, .9, 1], g); mesh(new THREE.ConeGeometry(.035, .08, 10), std('#a85c86'), [0, .12, 0], [1, 1, 1], g); return g; },
    mushroom() { const g = new THREE.Group(); mesh(new THREE.CylinderGeometry(.04, .05, .14, 12), std('#f3e5d0'), [0, -.05, 0], [1, 1, 1], g); mesh(new THREE.SphereGeometry(.12, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), std('#8d5a3b', { roughness: .4 }), [0, .02, 0], [1, .7, 1], g); return g; },
    pomegranate() { const g = new THREE.Group(); mesh(new THREE.SphereGeometry(.12, 20, 14), std('#b71c1c', { roughness: .35 }), [0, 0, 0], [1, .95, 1], g); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const c = mesh(new THREE.ConeGeometry(.02, .05, 4), std('#8e1515'), [Math.cos(a) * .03, .13, Math.sin(a) * .03], [1, 1, 1], g); c.rotation.z = Math.cos(a) * -.4; } return g; },
    beet() { const g = new THREE.Group(); const b = mesh(new THREE.SphereGeometry(.11, 20, 14), std('#7b1f3a', { roughness: .4 }), [0, 0, 0], [1, 1.05, 1], g); const tail = mesh(new THREE.ConeGeometry(.03, .1, 8), std('#7b1f3a'), [0, -.15, 0], [1, 1, 1], g); tail.rotation.z = Math.PI; for (const r of [-.3, .3]) { const l = mesh(new THREE.SphereGeometry(.04, 10, 8), std('#4f9a3c'), [r * .2, .16, 0], [.8, 1.6, .3], g); l.rotation.z = r; } return g; },
    olive() { const g = new THREE.Group(); for (const [x, y] of [[-.05, 0], [.05, .02], [0, -.06]]) mesh(new THREE.SphereGeometry(.045, 14, 10), std('#556b2f', { roughness: .3 }), [x, y, 0], [1, 1.3, 1], g); return g; },
    lavender() { const g = new THREE.Group(); for (const x of [-.05, 0, .05]) { mesh(new THREE.CylinderGeometry(.006, .006, .22, 6), std('#6b8e3d'), [x, -.05, 0], [1, 1, 1], g); for (let i = 0; i < 5; i++) mesh(new THREE.SphereGeometry(.018, 8, 6), std('#9575cd'), [x, .06 + i * .025, 0], [1, 1.3, 1], g); } return g; },
    berries() { const g = new THREE.Group(); const r = rng(29); for (let i = 0; i < 8; i++) mesh(new THREE.SphereGeometry(.04, 12, 10), std(i % 3 ? '#3949ab' : '#4a148c', { roughness: .3 }), [(r() - .5) * .2, (r() - .5) * .14, (r() - .5) * .08], [1, 1, 1], g); return g; },
    goji() { const g = new THREE.Group(); const r = rng(31); for (let i = 0; i < 7; i++) { const b = mesh(new THREE.SphereGeometry(.03, 10, 8), std('#e64a19', { roughness: .4 }), [(r() - .5) * .2, (r() - .5) * .14, (r() - .5) * .06], [1.6, 1, 1], g); b.rotation.z = r() * 3; } return g; },
    pepper() { const g = new THREE.Group(); const c = mesh(new THREE.ConeGeometry(.05, .3, 16), std('#d50000', { roughness: .3 }), [0, -.02, 0], [1, 1, 1], g); c.rotation.z = Math.PI * .9; mesh(new THREE.CylinderGeometry(.015, .02, .05, 8), std('#2e7d32'), [-.02, .14, 0], [1, 1, 1], g); return g; },
    watermelon() { const g = new THREE.Group(); const w = mesh(new THREE.CylinderGeometry(.16, .16, .05, 24, 1, false, 0, Math.PI), std('#ef5350'), [0, 0, 0], [1, 1, 1], g); w.rotation.set(Math.PI / 2, 0, 0); const rind = mesh(new THREE.TorusGeometry(.16, .02, 8, 24, Math.PI), std('#2e7d32'), [0, 0, 0], [1, 1, 1], g); rind.rotation.z = Math.PI; w.rotation.z = Math.PI; for (const [x, y] of [[-.06, -.05], [0, -.08], [.06, -.05]]) mesh(new THREE.SphereGeometry(.01, 6, 4), std('#212121'), [x, y, .03], [1, 1.5, 1], g); return g; },
    aloe() { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const l = mesh(new THREE.ConeGeometry(.035, .28, 6), std('#66bb6a'), [(i - 2) * .03, .02, 0], [1, 1, .4], g); l.rotation.z = (i - 2) * .3; } return g; },
    hibiscus() { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const p = mesh(new THREE.SphereGeometry(.06, 12, 8), std('#d81b60'), [Math.cos(a) * .07, Math.sin(a) * .07, 0], [1.3, .9, .25], g); p.rotation.z = a; } mesh(new THREE.CylinderGeometry(.008, .008, .12, 6), std('#ffeb3b'), [0, .03, .04], [1, 1, 1], g).rotation.x = .6; return g; },
    grass() { const g = new THREE.Group(); for (let i = 0; i < 7; i++) { const b = mesh(new THREE.ConeGeometry(.012, .26, 4), std('#7cb342'), [(i - 3) * .025, 0, 0], [1, 1, .5], g); b.rotation.z = (i - 3) * .08; } return g; },
    banana() { const g = new THREE.Group(); const b = mesh(new THREE.TorusGeometry(.16, .045, 12, 24, Math.PI * .85), std('#ffd84a'), [0, -.08, 0], [1, 1, 1], g); b.rotation.z = Math.PI * 1.08; return g; },
  };
  const FOOD_SLOTS = [[-.72, .98, .8], [0, 1.0, .95], [.72, .98, .8]];
  let foodMeshes = [];

  // ---------- materials that turn see-through ----------
  scene.traverse(o => { if (o.isMesh && o.material.transparent && o.material.opacity === 0) o.castShadow = false; });
  const xrayMats = [skinBody, topMat];
  char.traverse(o => { if (o.isMesh && o.material.transparent && !xrayMats.includes(o.material) && o.material.opacity === 1 && !head.getObjectById(o.id) && o.material !== cellMat) xrayMats.push(o.material); });
  const baseCol = new Map(xrayMats.map(m => [m, m.color.clone()]));
  const xrayCol = new THREE.Color('#9fd8ff'), xrayEm = new THREE.Color('#1b4a78');
  const skinGlowCol = new THREE.Color('#ffb98a');
  const flushCol = new THREE.Color('#ff6f6f'), faceBase = new THREE.Color('#f5c8a4');

  // ---------- episode state ----------
  let ep = null, epColor = new THREE.Color('#ffb347');
  const REST_R = [.62, .86, .42], REST_L = [-.62, .86, .42], FLEX_R = [.78, 2.22, .12], FLEX_L = [-.78, 2.22, .12];
  const CHEER_R = [.72, 2.55, .25], CHEER_L = [-.72, 2.55, .25];
  const poleR = [1, -.6, -.8], poleL = [-1, -.6, -.8];
  const CAM = {
    wide: [0, 1.75, 7.3, 0, 1.6, 0], torso: [.3, 1.45, 5.6, 0, 1.3, 0], head: [0, 2.48, 3.4, 0, 2.42, 0],
    arms: [0, 1.8, 6.6, 0, 1.65, 0], body: [0, 1.6, 6.2, 0, 1.45, 0], bubble: [0, 1.85, 8.6, 0, 1.75, 0],
    neck: [0, 2.0, 3.6, 0, 1.9, 0], brain: [0, 2.85, 4.8, 0, 2.8, 0],
  };
  const TARGET_CAM = { eyes: 'head', skin: 'head', bones: 'body', blood: 'torso', energy: 'arms', muscles: 'arms', immune: 'bubble', antioxidant: 'body', thyroid: 'neck', gut: 'torso', liver: 'torso', joints: 'arms', sleep: 'head', brain: 'brain' };
  let camFrames, captions, armRFrames, armLFrames, xrayFrames;

  function load(episode) {
    ep = episode;
    epColor = new THREE.Color(ep.color);
    sparkMat.color.copy(epColor).multiplyScalar(2.6);
    sparkLight.color.copy(epColor);
    // foods
    foodMeshes.forEach(f => foodHolder.remove(f));
    foodMeshes = ep.foods.slice(0, 3).map((k, i) => { const f = (FOOD[k] || FOOD.orange)(); f.position.set(...FOOD_SLOTS[i]); f.traverse(o => { if (o.isMesh) o.castShadow = false; }); foodHolder.add(f); return f; });
    // red blood cell loops follow the resting arms
    solveArm(armR, REST_R, poleR); solveArm(armL, REST_L, poleL); char.updateMatrixWorld(true);
    const loc = o => char.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
    const eR = loc(armR.elbow), hR = loc(armR.hand), eL = loc(armL.elbow), hL = loc(armL.hand);
    const H = new THREE.Vector3(.12, 1.43, .2);
    bloodLoops = [
      new THREE.CatmullRomCurve3([H, new THREE.Vector3(.45, 1.62, .12), eR.clone().setZ(eR.z + .06), hR.clone().setZ(hR.z + .06), eR.clone().setZ(eR.z - .04), new THREE.Vector3(.4, 1.5, .05)], true),
      new THREE.CatmullRomCurve3([H, new THREE.Vector3(-.45, 1.62, .12), eL.clone().setZ(eL.z + .06), hL.clone().setZ(hL.z + .06), eL.clone().setZ(eL.z - .04), new THREE.Vector3(-.4, 1.5, .05)], true),
      new THREE.CatmullRomCurve3([H, new THREE.Vector3(.05, 1.9, .1), new THREE.Vector3(-.12, 2.15, .15), new THREE.Vector3(-.15, 1.8, .2), new THREE.Vector3(-.2, 1.2, .25), new THREE.Vector3(.1, .9, .25), new THREE.Vector3(.25, 1.2, .25)], true),
    ];
    const fx = ep.effect;
    const tcam = CAM[TARGET_CAM[fx]] || CAM.body;
    camFrames = [[0, CAM.wide], [3.6, CAM.wide], [4.2, CAM.torso], [5.8, CAM.torso], [6.6, tcam], [10.4, tcam], [11.3, CAM.wide]];
    const flexes = fx === 'energy' || fx === 'muscles' || fx === 'joints';
    armRFrames = [[0, REST_R], [6.8, REST_R], ...(flexes ? [[7.5, FLEX_R], [9.8, FLEX_R], [10.5, REST_R]] : [[10.5, REST_R]]), [11.2, REST_R], [11.6, CHEER_R], [13.0, CHEER_R], [13.6, REST_R]];
    armLFrames = [[0, REST_L], [6.8, REST_L], ...(flexes ? [[7.5, FLEX_L], [9.8, FLEX_L], [10.5, REST_L]] : [[10.5, REST_L]]), [11.2, REST_L], [11.6, CHEER_L], [13.0, CHEER_L], [13.6, REST_L]];
    const surface = fx === 'skin' || fx === 'immune' || fx === 'eyes' || fx === 'sleep' || fx === 'brain';
    xrayFrames = surface ? [[0, 0], [3.6, 0], [4.2, 1], [6.2, 1], [6.9, 0]] : [[0, 0], [3.6, 0], [4.2, 1], [10.4, 1], [11.1, 0]];
    const zh = ep.lang === 'zh';
    captions = [[.2, ep.title.toUpperCase()], [1.9, ep.inside ? (zh ? `${ep.inside.length} 种成分！` : `${ep.inside.length} INGREDIENT${ep.inside.length > 1 ? 'S' : ''}!`) : (zh ? '好吃！' : 'YUM!')], [3.7, zh ? '进入身体' : 'INSIDE'], [6.6, ep.captionTarget], [11.3, ep.captionEnd], [13, '']];
    endcard.querySelector('[data-title]').textContent = ep.title;
    endcard.querySelector('[data-area]').textContent = ep.areaLabel || ep.area;
    endcard.querySelector('[data-foods]').textContent = ep.inside ? ep.inside.map(x => x[0]).join(' ') : ep.foodEmoji.join('  ');
    endcard.classList.toggle('many', !!ep.inside && ep.inside.length > 6);
    lastCaption = null;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    fetchVoice();
    scrub.max = ep.duration || DURATION;
    seek(0);
  }

  // ---------- render ----------
  const tmp = new THREE.Vector3();
  let lastCaption = null;
  // ep.warp = [[voiceTime, cartoonTime], ...]: when a lesson's voices are spread out (Orbi's greeting and question),
  // the cartoon slows down so each scene starts as the grandma starts talking about it
  function warpT(t) {
    const w = ep && ep.warp; if (!w) return t;
    for (let i = 1; i < w.length; i++) if (t <= w[i][0]) { const [a0, b0] = w[i - 1], [a1, b1] = w[i]; return b0 + (b1 - b0) * (t - a0) / (a1 - a0 || 1); }
    return w[w.length - 1][1];
  }
  function render(t) {
    if (!ep) return;
    const tv = t;  // voice time (the slider and timer); t below is cartoon time
    t = warpT(t);
    const fx = ep.effect;
    const c = kf(t, camFrames);
    camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]);

    const jumpU = clamp01((t - 11.6) / .6);
    const land = t > 12.2 && t < 12.5 ? Math.sin((t - 12.2) / .3 * Math.PI) : 0;
    char.position.y = Math.abs(Math.sin(t * 3.2)) * .025 + Math.sin(Math.PI * jumpU) * .38;
    char.scale.set(1 + land * .05, 1 - land * .07, 1 + land * .05);
    head.rotation.z = Math.sin(t * 1.6) * .07;
    head.rotation.x = 0;

    solveArm(armR, kf(t, armRFrames), poleR);
    solveArm(armL, kf(t, armLFrames), poleL);

    // foods: pop in, bob, then fly into the mouth one by one
    const mouth = new THREE.Vector3(0, 2.24, .62);
    foodMeshes.forEach((f, i) => {
      const tIn = .5 + i * .3, tEat = 1.9 + i * .5;
      const pop = clamp01((t - tIn) / .35);
      const fly = clamp01((t - tEat) / .45);
      const s = (pop < 1 ? Math.sin(pop * Math.PI * .5) * (1 + .25 * Math.sin(pop * Math.PI)) : 1) * (1 - ease(fly));
      f.visible = s > .01;
      const home = new THREE.Vector3(...FOOD_SLOTS[i]); home.y += Math.sin(t * 3 + i) * .05;
      f.position.copy(home.lerp(mouth, ease(fly)));
      f.scale.setScalar(Math.max(.001, s * 1.25));
      f.rotation.y = t * 1.5 + i;
    });
    const nom = t > 1.9 && t < 3.5;
    nomMouth.visible = nom && (Math.floor(t * 8) % 2 === 0);

    // x-ray
    const x = kf(t, xrayFrames);
    for (const m of xrayMats) {
      m.opacity = 1 - x * .72; m.depthWrite = x < .05;
      m.color.copy(baseCol.get(m)).lerp(xrayCol, x * .8);
      m.emissive.copy(xrayEm).multiplyScalar(x);
    }
    const nightAmt = (fx === 'eyes' || fx === 'sleep') ? kf(t, [[0, 0], [6.4, 0], [7.0, 1], [10.0, 1], [10.7, 0]]) : 0;
    scene.background.copy(bgWarm).lerp(bgXray, x * .85).lerp(bgNight, nightAmt * .9);
    wallMat.color.set('#f6d3b1').lerp(bgXray, x * .7).lerp(bgNight, nightAmt * .85);
    hemi.intensity = 1.3 - x * .6 - nightAmt * .8;
    key.intensity = 2.4 - nightAmt * 1.8;
    bloom.strength = .25 + Math.max(x, nightAmt) * .35;
    moon.material.opacity = nightAmt; starMatNight.opacity = nightAmt * (.7 + .3 * Math.sin(t * 6));
    night.visible = nightAmt > 0;

    // spark: mouth -> stomach -> target
    let sp = null;
    if (t >= 4.2 && t < 5.4) sp = pathIn.getPoint(ease((t - 4.2) / 1.2));
    else if (t >= 5.6 && t < 6.6) sp = targets[fx].getPoint(ease((t - 5.6) / 1.0));
    spark.visible = !!sp; sparkLight.intensity = sp ? 1.5 : 0;
    if (sp) spark.position.copy(sp);
    const belly = kf(t, [[0, 0], [5.1, 0], [5.5, 1], [6.2, 1], [6.8, 0]]);
    stomach.material.opacity = belly * .9; stomach.material.emissiveIntensity = belly * 2.2;

    const amt = kf(t, [[0, 0], [6.5, 0], [7.1, 1], [10.0, 1], [10.7, 0]]);
    const pulse = .8 + .2 * Math.sin(t * 12);

    // energy / muscles
    const m = (fx === 'energy' || fx === 'muscles') ? amt : 0;
    muscleMat.opacity = m; muscleMat.emissiveIntensity = m * 1.6 * pulse;
    for (const arm of [armR, armL]) {
      arm.bicep.material.opacity = m; arm.bicep.material.emissiveIntensity = m * 1.8 * pulse;
      const puff = 1 + m * (.35 + .2 * Math.sin(t * 14));
      arm.bicep.scale.set(puff, 1.6, puff);
    }
    // heart (blood + muscles)
    const hAmt = (fx === 'blood' || fx === 'muscles') ? amt : 0;
    heartMat.opacity = hAmt; heartMat.emissiveIntensity = hAmt * 2.2;
    const beat = 1 + .18 * Math.max(0, Math.sin(t * 8)) * hAmt;
    heart.scale.setScalar(beat);
    // red blood cells
    const bAmt = fx === 'blood' ? amt : 0;
    cellMat.opacity = bAmt; cellMat.emissiveIntensity = bAmt * .9;
    cells.forEach((cl, i) => {
      cl.visible = bAmt > .01;
      if (!cl.visible) return;
      const loop = bloodLoops[i % 3];
      const u = ((t - 6.5) * .22 + i / cells.length * 3) % 1;
      cl.position.copy(loop.getPointAt((u + 1) % 1));
      cl.rotation.set(t * 2 + i, t * 1.3 + i, 0);
    });
    // bones
    const bn = (fx === 'bones') ? amt : 0;
    boneMat.opacity = bn; boneMat.emissive.copy(epColor).lerp(new THREE.Color('#ffffff'), .5); boneMat.emissiveIntensity = bn * 1.1 * pulse;
    skeleton.visible = bn > .01;
    teeth.material.opacity = (fx === 'bones') ? kf(t, [[0, 0], [8.6, 0], [9.0, 1], [10.4, 1], [10.8, 0]]) : 0;
    teeth.material.emissiveIntensity = teeth.material.opacity * 1.5;
    // brain: lightbulb
    const bAmtB = fx === 'brain' ? amt : 0;
    bulb.visible = bAmtB > .01;
    bulbMat.opacity = bAmtB; bulbBaseMat.opacity = bAmtB; bulbMat.emissiveIntensity = bAmtB * 2.2 * pulse;
    const pop = Math.min(1, bAmtB * 1.3);
    bulb.scale.setScalar(.4 + .6 * pop + .05 * Math.sin(t * 6));
    rays.forEach((r, i) => r.scale.set(1, .6 + .6 * Math.abs(Math.sin(t * 5 + i)), 1));
    // joints
    const jAmt = fx === 'joints' ? amt : 0;
    jointMat.color.copy(epColor); jointMat.emissive.copy(epColor);
    jointMat.opacity = jAmt * .9; jointMat.emissiveIntensity = jAmt * 2 * pulse;
    // sleep / calm
    const zAmt = fx === 'sleep' ? amt : 0;
    zMat.opacity = zAmt; zMat.emissiveIntensity = zAmt * 1.5;
    zees.forEach((z, i) => {
      const u = ((t - 6.6) * .45 + i / 3) % 1;
      z.visible = zAmt > .01;
      z.position.set(.45 + u * .35, 2.65 + u * .55, .35);
      z.rotation.z = -.2 + Math.sin(t * 2 + i) * .15;
      z.material.opacity = zAmt * Math.sin(u * Math.PI);
    });
    head.rotation.z += zAmt * .22;
    // gut
    const gAmt = fx === 'gut' ? amt : 0;
    gutMat.opacity = gAmt; gutMat.emissiveIntensity = gAmt * 1.6 * pulse;
    bugMat.opacity = gAmt; bugMat.emissiveIntensity = gAmt * 1.8;
    bugs.forEach((b, i) => {
      b.visible = gAmt > .01;
      if (!b.visible) return;
      const u = ((t - 6.5) * .12 + i / bugs.length) % 1;
      b.position.copy(gutPath.getPointAt(u)); b.position.z += .05;
      b.rotation.set(0, 0, t * 4 + i);
    });
    // liver
    const lAmt = fx === 'liver' ? amt : 0;
    liverMat.opacity = lAmt; liverMat.emissiveIntensity = lAmt * 2 * pulse;
    liver.scale.set(1.5 * (1 + lAmt * .06 * Math.sin(t * 5)), .75, .6);
    // thyroid
    const tAmt = fx === 'thyroid' ? amt : 0;
    thyroidMat.color.copy(epColor); thyroidMat.emissive.copy(epColor);
    thyroidMat.opacity = tAmt; thyroidMat.emissiveIntensity = tAmt * 3.2 * pulse;
    thyroid.scale.setScalar(1 + tAmt * .12 * Math.sin(t * 6));
    thyroidHalo.material.color.copy(epColor); thyroidHalo.material.emissive.copy(epColor);
    const ring = (t * .8) % 1; thyroidHalo.scale.set(.6 + ring * 1.4, (.6 + ring * 1.4) * .8, 1);
    thyroidHalo.material.opacity = tAmt * (1 - ring); thyroidHalo.material.emissiveIntensity = tAmt * 2.5;
    // eyes
    const eAmt = fx === 'eyes' ? amt : 0;
    eyeGlows.forEach(g => { g.material.color.copy(epColor); g.material.emissive.copy(epColor); g.material.opacity = eAmt * .75; g.material.emissiveIntensity = eAmt * 1.2 * pulse; });
    beams.forEach(b => b.material.opacity = 0);
    // skin glow
    const sAmt = fx === 'skin' ? amt : 0;
    skinFace.emissive.copy(skinGlowCol).multiplyScalar(sAmt * .35 * pulse);
    if (fx === 'skin') { skinBody.emissive.copy(skinGlowCol).multiplyScalar(sAmt * .35 * pulse); }
    // warm red flush on face and neck (lessons with flush: true, e.g. the niacin in Activize)
    const fl = ep.flush ? kf(t, [[0, 0], [7, 0], [8.2, 1], [14.6, 1], [15.6, 0]]) : 0;
    skinFace.color.copy(faceBase).lerp(flushCol, fl * .75);
    if (fl > 0) { skinFace.emissive.copy(flushCol).multiplyScalar(fl * .22); skinNeck.color.lerp(flushCol, fl * .7); }
    // immune bubble + bouncing germs
    const iAmt = fx === 'immune' ? amt : 0;
    bubble.visible = iAmt > .01;
    bubble.material.opacity = iAmt * .22; bubble.material.emissiveIntensity = iAmt * .8 * pulse;
    bubble.scale.set(iAmt, iAmt * 1.12, iAmt);
    germs.forEach(g => {
      g.visible = iAmt > .01;
      if (!g.visible) return;
      const cyc = ((t - 6.6 + g.userData.phase) % 1.6) / 1.6;
      const r = cyc < .5 ? lerp(3.2, 1.38, ease(cyc * 2)) : lerp(1.38, 3.2, ease((cyc - .5) * 2));
      g.position.copy(g.userData.dir).multiplyScalar(r).add(new THREE.Vector3(0, 1.75, 0));
      g.rotation.set(t * 2, t * 3, 0);
      g.scale.setScalar(iAmt);
    });
    // antioxidant: radicals fly in and get caught
    const oxOn = fx === 'antioxidant';
    radicals.forEach(r => {
      const { target, from, t0, flash } = r.userData;
      const u = clamp01((t - t0) / .7);
      r.visible = oxOn && t >= t0 - .2 && u < 1;
      if (r.visible) { r.position.copy(from).lerp(target, ease(u)); r.rotation.set(t * 4, t * 5, 0); r.scale.setScalar(1 - u * .4); }
      const f = oxOn ? clamp01((t - t0 - .7) / .45) : 0;
      flash.visible = f > 0 && f < 1;
      flash.material.opacity = (1 - f) * .9; flash.material.color.copy(epColor).multiplyScalar(2);
      flash.scale.setScalar(.4 + f * 1.4);
    });

    // sparkles + confetti at the end
    const sOn = kf(t, [[0, 0], [11.3, 0], [11.8, 1], [15.4, 1], [16, 0]]) + (fx === 'skin' ? amt : 0);
    sparkleMat.opacity = Math.min(1, sOn);
    sparkles.forEach((s, i) => { s.rotation.z = t * 3 + i; const k = .7 + .5 * Math.abs(Math.sin(t * 4 + i)); s.scale.set(k, k, .35); });
    confetti.forEach(cf => {
      const d = t - 11.75 - cf.userData.delay;
      if (d < 0) { cf.position.y = -10; return; }
      const [vx, vy, vz] = cf.userData.v;
      cf.position.set(vx * d, 2.9 + vy * d - 4.5 * d * d, .3 + vz * d);
      cf.rotation.set(cf.userData.spin[0] * d, cf.userData.spin[1] * d, cf.userData.spin[2] * d);
    });

    // face
    const happy = t > 11.3 || (fx === 'skin' && amt > .5) || (fx === 'sleep' && amt > .4);
    eyes.forEach(e => e.visible = !happy); happyEyes.forEach(e => e.visible = happy);
    const blink = (t % 3.3) < .12 ? .1 : 1;
    eyes.forEach(e => e.scale.y = 1.25 * blink);
    const laughing = t > 11.3 || (fx === 'skin' && amt > .5);
    smile.visible = !laughing && !nomMouth.visible; openMouth.visible = laughing;

    // overlays
    let cap = '';
    for (const [ct, text] of captions) if (t >= ct) cap = text;
    if (cap !== lastCaption) {
      caption.textContent = cap; caption.classList.remove('pop'); void caption.offsetWidth;
      if (cap) caption.classList.add('pop'); else caption.style.opacity = 0;
      lastCaption = cap;
    }
    endcard.classList.toggle('show', t >= 13);
    scrub.value = tv; time.textContent = tv.toFixed(1) + 's';
    composer.render();
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  if (loading) loading.remove();

  // ---------- narration (the device's built-in voice) ----------
  const canSpeak = 'speechSynthesis' in window;
  let soundOn = true, unlocked = false, voice = null;
  function pickVoice() {
    if (!canSpeak) return null;
    const zh = document.documentElement.lang.startsWith('zh');
    const vs = speechSynthesis.getVoices().filter(v => zh ? /^zh[-_]?(CN|Hans)?/i.test(v.lang) && !/HK|TW/i.test(v.lang) : /^en/i.test(v.lang));
    const names = zh ? ['Tingting', 'Lili', 'Google 普通话', 'Microsoft Xiaoxiao', 'Microsoft Huihui']
      : ['Samantha', 'Karen', 'Moira', 'Tessa', 'Google UK English Female', 'Google US English', 'Microsoft Jenny', 'Microsoft Aria'];
    for (const n of names)
      { const v = vs.find(v => v.name.includes(n)); if (v) return v; }
    return vs.find(v => /female/i.test(v.name)) || vs[0] || null;
  }
  if (canSpeak) { voice = pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', () => { voice = pickVoice(); }); }
  function say(text) {
    if (!canSpeak || !soundOn || !unlocked) return;
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = voice?.lang || (document.documentElement.lang.startsWith('zh') ? 'zh-CN' : 'en-US'); u.rate = 1; u.pitch = 1.1;
    speechSynthesis.speak(u);
  }
  // Recorded voice: voicepacks/<lesson-id>.json holds that lesson's clips ({"1": dataURL, ...}).
  // A pack is downloaded only when its lesson is opened, so the page stays small with hundreds of lessons.
  // One shared <audio> element so phones only need to unlock it once.
  const voiceEl = new Audio(); voiceEl.preload = 'auto';
  const packs = new Map();
  let pack = null;
  // Chinese lessons use voicepacks-zh/ (the device's Chinese voice reads them until those exist)
  // ui.packDirs = { en, zh } lets a test page use other voices (e.g. the new grandma) without touching the live ones
  const packDir = () => document.documentElement.lang.startsWith('zh') ? (ui.packDirs?.zh || 'voicepacks-zh') : (ui.packDirs?.en || 'voicepacks');
  function loadPack(id) {
    // packs embedded in the page (claude.ai preview) come first; a real website fetches them one by one
    if (!packs.has(id)) packs.set(id, packDir() === 'voicepacks' && window.__PACKS && window.__PACKS[id] ? Promise.resolve(window.__PACKS[id])
      : fetch(`${packDir()}/${id}.json`).then(r => r.ok ? r.json() : null).catch(() => null));
    return packs.get(id);
  }
  function fetchVoice() {
    pack = null; orbiPack = null;
    const id = ep.id;
    loadPack(id).then(p => { if (ep && ep.id === id) pack = p; });
    if (ep.orbi) { loadPack(id + '-orbi').then(p => { if (ep && ep.id === id) orbiPack = p; }); loadPack('orbi-common').then(p => { commonPack = p; }); }
  }
  // Orbi · 星宝, the little student beside the grandma: its own lines (ep.orbi), its own voice pack (<id>-orbi.json)
  // and its own audio element, so it never cuts the grandma off. ui.onOrbi shows its speech bubble.
  let orbiPack = null, commonPack = null;  // commonPack: lines every lesson shares, like the Orbi-ding! greeting
  const orbiEl = new Audio(); orbiEl.preload = 'auto';
  // an Orbi line is [time, text, key]; key 'common:1' is the shared Orbi-ding! greeting, followed by Orbi's bell
  function cueOrbi(i, text, key) {
    ui.onOrbi?.(text, key);
    const common = key && key.startsWith('common:');
    const src = common ? commonPack && commonPack[key.slice(7)] : orbiPack && orbiPack[key || String(i + 1)];
    if (!soundOn || !unlocked) return;
    orbiEl.onended = common ? () => { orbiEl.onended = null; chime(); } : null;
    // ui.orbiRate: Orbi talks a little quicker than its recordings (Margaret asked for about 12% faster); pitch stays the same
    if (src) { orbiEl.src = src; orbiEl.currentTime = 0; orbiEl.preservesPitch = true; orbiEl.defaultPlaybackRate = orbiEl.playbackRate = ui.orbiRate || 1; orbiEl.play().catch(() => {}); }
    else if (canSpeak) { const u = new SpeechSynthesisUtterance(text); if (voice) u.voice = voice; u.lang = voice?.lang || 'en-US'; u.pitch = 1.6; u.rate = ui.orbiRate || 1; speechSynthesis.speak(u); if (common) setTimeout(chime, 1200); }
  }
  // Orbi's bell: two soft notes made in the browser (no file), the same as in 内经小课
  let actx = null;
  function chime() {
    if (!soundOn || !unlocked) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume();
      [[1568, 0], [2093, .12]].forEach(([f, d]) => {
        const o = actx.createOscillator(), g = actx.createGain(), at = actx.currentTime + d;
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.16, at + .01); g.gain.exponentialRampToValueAtTime(.001, at + 1.2);
        o.connect(g); g.connect(actx.destination); o.start(at); o.stop(at + 1.3);
      });
    } catch (e) {}
  }
  function cue(i, text) {
    const src = pack && pack[String(i + 1)];
    if (src && soundOn && unlocked) {
      voiceEl.src = src; voiceEl.currentTime = 0;
      voiceEl.play().catch(() => say(text));
    } else say(text);
  }
  function hush() { if (canSpeak) speechSynthesis.cancel(); voiceEl.pause(); orbiEl.pause(); }
  // phones only allow speech after a tap; call this from a tap handler
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    voiceEl.muted = true; voiceEl.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='; voiceEl.play().catch(() => {}).finally(() => { voiceEl.pause(); voiceEl.muted = false; });
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {}
    orbiEl.muted = true; orbiEl.src = voiceEl.src; orbiEl.play().catch(() => {}).finally(() => { orbiEl.pause(); orbiEl.muted = false; });
    if (canSpeak) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); }
  }
  function setSound(on) { soundOn = on; if (!on) hush(); }

  let t = 0, playing = false, last = null;
  const ZHB = document.documentElement.lang.startsWith('zh');
  // a lesson may run a little longer than the cartoon (ep.duration) so the last voice line can finish over the end card
  const dur = () => ep?.duration || DURATION;
  const setBtn = () => playBtn.textContent = playing ? (ZHB ? '❚❚ 暂停' : '❚❚ Pause') : (t >= dur() ? (ZHB ? '↺ 重播' : '↺ Replay') : (ZHB ? '▶ 播放' : '▶ Play'));
  function loop(ts) {
    if (playing && last !== null) {
      const prev = t;
      t += Math.min(.1, (ts - last) / 1000);
      (ep?.voice || []).forEach(([ct, text], i) => { if (prev < ct && t >= ct) cue(i, text); });
      (ep?.orbi || []).forEach(([ct, text, key], i) => { if (prev < ct && t >= ct) cueOrbi(i, text, key); });
      if (t >= dur()) { t = dur(); playing = false; setBtn(); }
    }
    last = ts;
    render(t);
    requestAnimationFrame(loop);
  }
  function play() { if (t >= dur()) t = 0; hush(); playing = true; setBtn(); }
  function pause() { playing = false; hush(); setBtn(); }
  function seek(v) { t = v; playing = false; hush(); setBtn(); render(t); }
  playBtn.onclick = () => { unlock(); playing ? pause() : play(); };
  scrub.max = DURATION;
  scrub.oninput = e => seek(+e.target.value);
  requestAnimationFrame(loop);
  return { load, play, pause, seek, unlock, setSound, get soundOn() { return soundOn; }, get unlocked() { return unlocked; }, canSpeak: canSpeak || true };
}
