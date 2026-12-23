// New home scene: the v2 turntable (tools/model-turntable.py) with the white-label collection.
// Storyboard: stack → arc on load; pick a sleeve → its record goes to the platter, the deck docks right.
// The page owns the DOM (project list, case panel); this module only drives WebGL.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { createLivingPaper } from './living-paper';

/** The page's half of a transition. The scene places both on its own timeline, so text and deck share one clock. */
export type PageMotion = {
  /** The text on screen leaves, then the page swaps to the next state. */
  out: gsap.core.Timeline;
  /** The next text enters; NEEDLE seconds in, the stylus touches the record. */
  in: gsap.core.Timeline;
};
export const NEEDLE = 0.55;

export type TurntableScene = {
  /** Stack unfolds into the arc around the deck; `instant` when the page opens straight on a case. */
  intro: (instant: boolean) => Promise<void>;
  /** Sleeve index (0 = JP-001) under the pointer, or null. */
  pick: (clientX: number, clientY: number) => number | null;
  hover: (index: number | null) => void;
  /** True when the pointer is over the deck itself (not a sleeve). */
  onDeck: (x: number, y: number) => boolean;
  /** Decorative: the deck stirs (platter half turn, arm nudge) while the pointer rests on it. */
  wake: (on: boolean) => void;
  /** Record `index` (-1 = JP-000, which has no sleeve) goes onto the platter; the deck docks right and starts playing. */
  select: (index: number, page: PageMotion) => Promise<void>;
  /** Back to the centred deck and the arc; the record stays on the platter. */
  close: (page: PageMotion) => Promise<void>;
  /** Fast-forward whatever is running: the visitor already asked for something else. */
  hurry: () => void;
  /** Upright phones only: the docked deck shrinks into the corner, clear of the text, or comes back. */
  corner: (on: boolean) => void;
  /** Point on the chassis under the pointer, or null. A hidden easter egg: nothing on the page points to it. */
  pickChassis: (clientX: number, clientY: number) => THREE.Vector3 | null;
  /** Ink of the next finish soaks outward from `at` (a point from pickChassis) until it covers the plinth. */
  nextFinish: (at: THREE.Vector3) => Promise<number>;
  /** Scrolling (in viewport heights) moves the paper, and pushes the platter's speed, which then falls back to 33⅓ rpm. */
  scroll: (delta: number) => void;
  dispose: () => void;
};

const MODEL = '/models/tocadiscos-v2.glb';
const CODES = ['JP-001', 'JP-002', 'JP-003', 'JP-004', 'JP-005'];
const RPM33 = (33.333 / 60) * Math.PI * 2;
const PUSH_FADE = 0.5; // seconds a scroll push takes to die down
const LEAD_IN = 0.146; // stylus radius on a 12" record, metres
/** Chassis finishes, cycled by clicking the plinth. null = the factory matte black. `dark`: the printed legends turn black to read on it. */
export const FINISHES: { name: string; texture: string | null; dark?: boolean }[] = [
  { name: 'Negro mate', texture: null },
  { name: 'Rodeo', texture: '/textures/chasis/rodeo.webp' },
  { name: 'Trazo', texture: '/textures/chasis/trazo.webp' },
  { name: 'Tachón', texture: '/textures/chasis/tachon.webp', dark: true },
  { name: 'Pegatinas', texture: '/textures/chasis/pegatinas.webp' },
  { name: 'Cercos', texture: '/textures/chasis/cercos.webp', dark: true },
  { name: 'Registro', texture: '/textures/chasis/registro.webp', dark: true },
];
const FINISH_KEY = 'jp-chassis-finish';

/** `onProgress`: how much of what the page needs has arrived, 0..1. */
export async function createTurntableScene(host: HTMLElement, onProgress: (part: number) => void = () => {}): Promise<TurntableScene> {
  onProgress(0.2); // this code is in
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; // AgX lifted the blacks to grey
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.shadowMap.autoUpdate = false; // invalidate() asks for it: a spinning record casts the same shadow all the way round
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const room = () => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const texture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    return texture;
  };
  scene.environment = room();
  scene.environmentIntensity = 0.85;

  // One warm lamp up and to the left; the page's paper brightens on the same side (stage.css).
  const key = new THREE.DirectionalLight(0xfff4e8, 2.3);
  key.position.set(-1.3, 1.9, 1.1);
  key.target.position.set(0, 0, -0.2);
  key.castShadow = true;
  key.shadow.mapSize.set(768, 768);
  key.shadow.radius = 4.5;
  key.shadow.blurSamples = 8;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.004;
  Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, top: 1.2, bottom: -1.2, near: 0.5, far: 5 });
  // The table is the page itself: only the shadow is drawn, over the HTML paper.
  const table = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ color: 0x2a1a10, opacity: 0.26, depthWrite: false }));
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(key, key.target, table);

  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 20);
  const target = new THREE.Vector3(0, 0.11, -0.16);

  // Cover art loads beside the model, at full quality: the GLB's ETC1S copy smears type and fine lines.
  const covers = CODES.map(code => new THREE.TextureLoader().loadAsync(`/images/sleeves/${code}.webp`).catch(() => null)); // a failed cover keeps the GLB one
  const ktx2 = new KTX2Loader().setTranscoderPath('/vendor/basis/').detectSupport(renderer);
  const gltf = await new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder).loadAsync(MODEL,
    e => onProgress(0.2 + 0.5 * Math.min(1, e.loaded / (e.total || 2.2e6)))); // no total when the server compresses it
  ktx2.dispose();
  const root = gltf.scene;
  scene.add(root);
  const need = (name: string) => {
    const o = root.getObjectByName(name);
    if (!o) throw new Error(`${MODEL} is missing ${name}`);
    return o;
  };
  const platter = need('PLATTER');
  const arm = need('TONEARM_PIVOT');
  arm.rotation.reorder('YXZ'); // swing first, then lift: x raises the stylus wherever the arm points
  const firstRecord = need('VINYL') as THREE.Mesh;
  need('DUST_COVER_HINGE').visible = false; // the cover would sit inside the sleeve arc
  const shadow = need('CONTACT_SHADOW') as THREE.Mesh;
  (shadow.material as THREE.Material).depthWrite = false;

  const chassis = createChassisFinish(need('PLINTH') as THREE.Mesh,
    [need('SILKSCREEN_CONTROLS'), need('SILKSCREEN_POWER')] as THREE.Mesh[], renderer);

  // Vinyl: clearcoat plus circular anisotropy gives the moving groove highlight.
  const vinylSource = firstRecord.material as THREE.MeshStandardMaterial;
  const vinyl = new THREE.MeshPhysicalMaterial({
    map: vinylSource.map, normalMap: vinylSource.normalMap, roughnessMap: vinylSource.roughnessMap,
    roughness: 1, metalness: 0, clearcoat: 0.2, clearcoatRoughness: 0.35,
    anisotropy: 0.7, anisotropyMap: circularAnisotropy(256),
    envMap: scene.environment, envMapIntensity: 0.4, // the lamp draws the sheen; the room's six panels made it look like a CD
  });
  firstRecord.material = vinyl;

  // Every record is a group centred on the disc: mesh quantization gives the VINYL node its own
  // scale/offset, so animating and labelling a plain wrapper keeps the maths in metres.
  const discBox = new THREE.Box3().setFromObject(firstRecord);
  const discCentre = discBox.getCenter(new THREE.Vector3());
  const wrap = (disc: THREE.Object3D) => {
    const g = new THREE.Group();
    g.position.copy(discCentre);
    disc.position.sub(discCentre);
    g.add(disc);
    return g;
  };
  const restY = discCentre.y;
  const template = firstRecord.clone();
  const record0 = wrap(firstRecord);
  record0.visible = false; // the deck starts empty; JP-000 comes out only when About me is picked
  root.add(record0);
  // Records for JP-001..005: same disc, with the label that goes with its sleeve.
  const records = await Promise.all(CODES.map(async code => {
    const g = wrap(template.clone());
    g.visible = false;
    const map = await new THREE.TextureLoader().loadAsync(`/images/labels/${code}.webp`).catch(() => null);
    if (!map) return g; // a failed label must not take the scene down
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const label = new THREE.Mesh(new THREE.CircleGeometry(0.0505, 64), printed(map));
    label.rotation.x = -Math.PI / 2;
    label.position.y = discBox.max.y - discCentre.y + 0.00005;
    g.add(label);
    renderer.initTexture(map); // a first upload mid-flight would drop a frame
    return g;
  }));

  onProgress(0.8);
  const sleeves = CODES.map(code => need(`SLEEVE_${code}`));
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  await Promise.all(sleeves.map(async (s, i) => {
    const tex = await covers[i];
    if (!tex) return;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false; // glTF UV convention
    tex.anisotropy = maxAniso;
    const mesh = s as THREE.Mesh;
    const old = mesh.material as THREE.MeshStandardMaterial;
    old.map?.dispose();
    old.dispose();
    mesh.material = printed(tex);
  }));
  const crate = new THREE.Group();
  scene.add(crate);
  sleeves.forEach(s => crate.attach(s));
  records.forEach(r => crate.add(r));
  const paper = await createLivingPaper(renderer, scene, new THREE.Box3().setFromObject(chassis.mesh).getCenter(new THREE.Vector3()), reduced);
  // see-through parts (silkscreen, contact shadow, table) would cast solid rectangles
  scene.traverse(o => { if (o instanceof THREE.Mesh && !o.material.transparent) o.castShadow = o.receiveShadow = true; });

  // Layouts: a flat stack left of the deck, and a standing arc behind it.
  const stackAt = (i: number) => ({
    p: new THREE.Vector3(-0.42, 0.002 + i * 0.0036, 0.06), r: new THREE.Euler(0, 0.12 * Math.sin(i * 2.3), 0, 'YXZ'),
  });
  const arcAt = (i: number) => {
    const a = THREE.MathUtils.degToRad((i - (sleeves.length - 1) / 2) * 32); // 32° at r 0.6 leaves 0.32 m of chord for a 0.31 m sleeve
    const lean = THREE.MathUtils.degToRad(68); // leaning back like records propped in a crate
    return { p: new THREE.Vector3(Math.sin(a) * 0.6 - 0.05, Math.sin(lean) * 0.157, -Math.cos(a) * 0.6 - 0.02),
      r: new THREE.Euler(lean, -a, 0, 'YXZ') };
  };
  // While a record plays the collection slides out of frame, leaving the left half to the case.
  const awayAt = (i: number) => { const t = stackAt(i); t.p.x -= 1.1 * Math.max(1, camera.aspect / 1.5); return t; }; // wide windows see further left
  const OFF = new THREE.Vector3(1.5, 0.3, -0.25); // out of frame on the right, centred or docked
  const place = (o: THREE.Object3D, t: { p: THREE.Vector3; r: THREE.Euler }) => {
    o.position.copy(t.p); o.rotation.copy(t.r);
  };
  sleeves.forEach((s, i) => place(s, stackAt(i)));

  const spindle = platter.getWorldPosition(new THREE.Vector3());
  // Tonearm angle that puts the stylus on the lead-in groove, solved once.
  const restAngle = arm.rotation.y;
  const downAngle = arm.rotation.x;
  const upAngle = downAngle - 0.06; // ~13 mm at the stylus
  const playAngle = solveArm();

  // ---------- render loop: only while something moves ----------
  let dpr = Math.min(devicePixelRatio, 1.75);
  let dock = 0; // 0 centred, 1 docked right (via a frustum shift, so nothing in the scene moves)
  const corner = { v: 0, t: 0, on: false }; // phones: v 0 large under the title, 1 small in the corner; t the same before easing
  let cut = 0; // px left undrawn at the top of the canvas, so the ink around the small deck never tints the pieces
  const motor = { v: 0 }; // 0 stopped .. 1 at 33⅓ rpm: the belt takes a moment to pull the platter up, and to let it go
  let push = 0; // extra rad/s from scrolling
  let spin = 0;
  let nudge = 0; // decorative half turns from the hover
  let awake = false;
  let dirty = true;
  let visible = true;
  let slowFrames = 0;
  // Light mode, for browsers drawing without a graphics card: the record rests, scrolling leaves the canvas alone,
  // and whatever does move is drawn at half resolution, then once more sharp when it stops.
  const gl = renderer.getContext();
  const gpu = gl.getExtension('WEBGL_debug_renderer_info');
  let light = /swiftshader|basic render|llvmpipe|software/i.test(gl.getParameter(gpu ? gpu.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  let moving = false;
  let still = 0; // ms since the last movement
  let compiled = false;
  const redraw = () => { dirty = true; };
  const invalidate = () => { redraw(); renderer.shadowMap.needsUpdate = true; };

  function resize() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    if (light) dpr = Math.min(devicePixelRatio, 1) * (moving ? 0.5 : 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    aim();
    invalidate();
    if (compiled) draw(); // resizing wipes the canvas, and the observer runs after this frame's tick: waiting for the next one shows a blank
  }
  /** Camera framing alone: docking runs it every frame, and setSize would rebuild the canvas buffer each time. */
  function aim() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    const small = Math.min(h, parseFloat(getComputedStyle(document.body).minHeight) || h); // 100svh: framed for the window with the browser bar showing
    camera.aspect = w / small;
    // keep ~0.95 m of table in frame on wide screens, more distance when narrow
    const dist = 1.95 / Math.min(1, camera.aspect / 1.3);
    camera.position.set(0.18, 0.62, 0.95).normalize().multiplyScalar(dist).add(target);
    camera.lookAt(target);
    // centred: dropped below the header logo; docked on desktop: lifted to mid-height, clear of the bottom fade
    const lift = w > 860 ? 0.245 : 0;
    cut = 0;
    let zoom = 1, x = -w * 0.24 * dock, y = small * (lift * dock - 0.07);
    if (w <= 860 && w < small) { // phones upright (same rule as stage.css): large under the title, then small in the corner while the text is read
      const mix = THREE.MathUtils.lerp;
      const size = mix(Math.min(1.7, (small - 450) / (0.282 * w)), Math.min(0.8, 312 / w), corner.v); // 450 = title above, fade below; the deck is 0.282 w tall
      const deckX = mix(w / 2, w - 88, corner.v), deckY = mix(small / 2 + 65, innerHeight - 60, corner.v);
      zoom = mix(1, size, dock);
      cut = (small - 128) * corner.v ** 3 * dock; // 128 = the contact ring and the fade over it; cubed, it stays well above the deck on the way
      // zoom scales about the middle of the frame, where the deck sits a little left and low
      x = mix(0, w * (0.5 - 0.02 * size) - deckX, dock);
      y = mix(-0.07 * small, small / 2 + w * 0.146 * size - deckY, dock);
    }
    camera.zoom = zoom;
    sleeves.forEach(o => { o.visible = !corner.v || dock < 1; }); // the small deck shows more table, and the sleeves put away on it
    camera.setViewOffset(w, small, x, y, w, h);
    camera.updateProjectionMatrix();
    paper.frame(w, h, Math.max(0, h - innerHeight), dpr, dock);
    redraw();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; invalidate(); });
  io.observe(host);
  addEventListener('resize', aim); // the browser bar moves the bottom of the page, not the canvas
  resize();
  // Phones drop the GPU context of a page left in the background. three.js uploads its images again by itself, but not what was drawn on the GPU.
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    scene.environment?.dispose();
    scene.environment = vinyl.envMap = room();
    paper.redraw();
    invalidate();
  });

  function draw() {
    platter.rotation.y = -(spin + nudge);
    // Cut here and not with clip-path: a clip animated by the browser ran on its own clock, and the deck went missing behind it on phones.
    renderer.setScissorTest(false);
    if (cut) {
      const { clientWidth: w, clientHeight: h } = renderer.domElement;
      renderer.clear();
      renderer.setScissor(0, 0, w, h - cut);
      renderer.setScissorTest(true);
    }
    renderer.render(scene, camera);
    dirty = false;
  }

  const shrink = gsap.parseEase('power2.inOut');
  function tick(_t: number, deltaMs: number) {
    if (!visible || document.hidden) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    if (motor.v > 0 && !light) { spin += motor.v * (RPM33 + push) * dt; dirty = true; }
    push *= Math.exp(-dt / PUSH_FADE);
    if (paper.step(dt)) dirty = true;
    if (corner.t !== +corner.on) { // stepped here and not tweened: after a stalled frame it goes on from where it was instead of jumping ahead
      corner.t = reduced ? +corner.on : THREE.MathUtils.clamp(corner.t + (corner.on ? dt : -dt) / 0.8, 0, 1);
      corner.v = shrink(corner.t);
      aim();
    }
    if (light) {
      still = dirty ? 0 : still + deltaMs;
      if (dirty !== moving && (dirty || still > 200)) { moving = dirty; return resize(); } // it draws too
    }
    if (!dirty) return;
    draw();
    // drop to DPR 1 if frames stay slow (≈ <45 fps for 1 s)
    // and to light mode if DPR 1 is not enough (<22 fps; phones saving battery run at 30 and keep the full scene)
    if (!light && deltaMs > (dpr > 1 ? 22 : 45)) {
      if (++slowFrames > 60) { slowFrames = 0; if (dpr > 1) dpr = 1; else light = true; resize(); }
    } else slowFrames = 0;
  }
  await renderer.compileAsync(scene, camera); // hidden records too, so the first pick does not stall on shaders
  compiled = true;
  gsap.ticker.add(tick);
  chassis.ready.then(redraw);
  // Every tween calls invalidate on update; this list is only for killing them on dispose.
  const tweened: object[] = [...sleeves.flatMap(s => [s.position, s.rotation]), ...records.flatMap(r => [r.position, r.rotation]),
    motor, record0.position, record0.rotation, arm.rotation];
  const dockProxy = { v: 0 };
  tweened.push(dockProxy);

  const D = (s: number) => (reduced ? 0 : s);
  const MOVE = 'power3.inOut'; // everything that crosses the scene

  let running: gsap.core.Timeline | null = null;
  /** Plays one transition to its end; with reduced motion it lands there at once. */
  async function play(t: gsap.core.Timeline) {
    busy = true;
    running = t;
    if (reduced) t.progress(1);
    await t;
    running = null;
    busy = false;
  }
  const tl = () => gsap.timeline({ onUpdate: invalidate });

  function toLayout(layout: (i: number) => { p: THREE.Vector3; r: THREE.Euler }, stagger: number, duration: number, only = sleeves) {
    const t = gsap.timeline();
    only.forEach((s, n) => {
      const to = layout(sleeves.indexOf(s));
      t.to(s.position, { x: to.p.x, y: to.p.y, z: to.p.z, duration, ease: MOVE }, n * stagger);
      t.to(s.rotation, { x: to.r.x, y: to.r.y, z: to.r.z, duration, ease: MOVE }, n * stagger);
    });
    return t;
  }

  let current: THREE.Object3D | null = null; // nothing on the platter yet
  let currentIndex: number | null | undefined; // undefined = empty, null = JP-000 (no sleeve)
  let hovered: number | null = null;
  let busy = true; // until the arc is out

  const setDock = (to: number) => gsap.to(dockProxy, { v: to, duration: 0.9, ease: MOVE, onUpdate: () => { dock = dockProxy.v; aim(); } });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const proxyNudge = { v: 0 };
  tweened.push(proxyNudge);

  function hitAt(x: number, y: number) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    // test the deck too, so a sleeve hidden behind it is not picked through it
    // Raycaster ignores `visible`: the hidden dust cover and the shadow plane would swallow the sleeves behind them
    const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
    return raycaster.intersectObjects([...sleeves, root], true).find(h => h.object.name !== 'CONTACT_SHADOW' && shown(h.object));
  }

  return {
    intro(instant) {
      if (instant) { sleeves.forEach((s, i) => place(s, arcAt(i))); invalidate(); busy = false; return Promise.resolve(); }
      return play(tl().add(toLayout(arcAt, 0.07, 1.1), 0.5));
    },

    onDeck(x, y) {
      const h = hitAt(x, y);
      return !!h && sleeves.indexOf(h.object) < 0;
    },

    wake(on) {
      if (on === awake) return;
      if (on && (busy || dock > 0 || motor.v > 0)) return;
      awake = on;
      const to = restAngle + (playAngle - restAngle) * 0.14;
      gsap.killTweensOf(arm.rotation);
      gsap.to(arm.rotation, { y: on ? to : restAngle, duration: D(0.6), ease: 'power2.out', onUpdate: invalidate });
      gsap.to(renderer, { toneMappingExposure: on ? 1.08 : 1, duration: D(0.6), onUpdate: invalidate });
      if (on) gsap.to(proxyNudge, { v: proxyNudge.v + Math.PI, duration: D(1.4), ease: 'power2.out', onUpdate: () => { nudge = proxyNudge.v; invalidate(); } });
    },

    pick(x, y) {
      const h = hitAt(x, y);
      const i = h ? sleeves.indexOf(h.object) : -1;
      return i < 0 ? null : i;
    },

    hover(index) {
      if (index === hovered || busy || dock > 0) return;
      const prev = hovered;
      hovered = index;
      if (prev !== null) gsap.to(sleeves[prev].position, { y: arcAt(prev).p.y, duration: D(0.35), ease: 'power2.out', onUpdate: invalidate });
      if (index !== null) gsap.to(sleeves[index].position, { y: arcAt(index).p.y + 0.07, duration: D(0.35), ease: 'power2.out', onUpdate: invalidate });
    },

    select(index, page) {
      const slot = index < 0 ? null : index; // null = JP-000
      const home = dock === 0;
      const same = slot === currentIndex; // already on the platter: only the deck and the text move
      hovered = null;
      awake = false;
      this.corner(false); // the next record opens large
      gsap.killTweensOf([arm.rotation, ...sleeves.map(s => s.position)]); // a hover still settling
      gsap.to(renderer, { toneMappingExposure: 1, duration: D(0.3) });

      const t = tl();
      t.add(page.out, 0);
      const picked = home && !same && slot !== null ? sleeves[slot] : null;
      if (home) {
        t.add(toLayout(awayAt, 0.04, 0.7, sleeves.filter(s => s !== picked)), 0.1);
        t.add(setDock(1), 0.3);
      }
      if (same) {
        t.add(() => paper.pour(slot, redraw), home ? 0.75 : 0.3);
        t.add(page.in, home ? 0.75 : 0.3);
        return play(t);
      }
      // the arm lifts, swings back and settles on its rest while the platter runs down
      if (current) {
        const old = current;
        t.add(() => paper.dry(redraw), 0);
        t.to(arm.rotation, { x: upAngle, duration: 0.15, ease: 'power2.out' }, 0);
        t.to(arm.rotation, { y: restAngle, duration: 0.45, ease: 'power2.inOut' }, 0.08);
        t.to(motor, { v: 0, duration: 0.4, ease: 'power2.out' }, 0);
        // the old record lifts off and leaves on the right, away from the text
        t.add(() => { crate.attach(old); }, 0.25);
        t.add(gsap.timeline()
          .to(old.position, { y: '+=0.16', duration: 0.6, ease: 'power2.out' }, 0)
          .to(old.position, { x: OFF.x, z: 0.1, duration: 0.65, ease: 'power2.in' }, 0.05), 0.26);
        t.add(() => { old.visible = false; }, 0.97);
      }
      // the new one slides up out of its sleeve, or comes in from the right over the one leaving
      const next = slot === null ? record0 : records[slot];
      const from = picked ? 0.1 : 0.35;
      t.add(() => {
        next.position.copy(picked ? picked.position : OFF);
        if (picked) next.rotation.copy(picked.rotation); else next.rotation.set(0.5, 0, -0.35);
        next.visible = true;
      }, from);
      if (picked) {
        const rise = arcAt(slot!);
        const up = new THREE.Vector3(0, 0, -1).applyEuler(rise.r).multiplyScalar(0.33).add(rise.p); // along the sleeve, out of its mouth
        t.to(next.position, { x: up.x, y: up.y, z: up.z, duration: 0.35, ease: 'power2.out' }, from + 0.01);
        t.add(toLayout(awayAt, 0, 0.6, [picked]), 0.4);
      }
      const fly = picked ? 0.42 : from + 0.01;
      const land = 0.95;
      t.to(next.rotation, { x: 0, y: 0, z: 0, duration: land - fly, ease: 'power2.inOut' }, fly);
      t.to(next.position, { x: spindle.x, z: spindle.z, duration: land - fly, ease: picked ? 'power2.inOut' : 'power2.out' }, fly);
      t.to(next.position, { y: restY + 0.05, duration: land - fly, ease: 'power2.inOut' }, fly);
      t.to(next.position, { y: restY, duration: 0.14, ease: 'power2.in' }, land);
      const down = land + 0.15;
      t.add(() => { platter.attach(next); current = next; currentIndex = slot; paper.pour(slot, redraw); }, down);
      t.to(motor, { v: reduced ? 0 : 1, duration: 0.9, ease: 'power2.inOut' }, down);
      // the arm swings over and drops; the stylus hops once, barely
      const touch = down + 0.35;
      t.to(arm.rotation, { x: upAngle, duration: 0.15, ease: 'power2.out' }, down - 0.15);
      t.to(arm.rotation, { y: playAngle, duration: 0.36, ease: 'power2.inOut' }, down - 0.1);
      t.to(arm.rotation, { x: downAngle, duration: 0.12, ease: 'power2.in' }, touch - 0.12);
      t.to(arm.rotation, { x: downAngle - 0.006, duration: 0.06, ease: 'power2.out', yoyo: true, repeat: 1 }, touch);
      t.add(page.in, touch - NEEDLE);
      return play(t);
    },

    close(page) {
      // the sleeves are on their way before the last of the text is gone
      return play(tl().add(page.out, 0).add(() => paper.dry(redraw), 0).add(setDock(0), 0.1).add(toLayout(arcAt, 0.05, 0.8), 0.1));
    },

    corner(on) { corner.on = on; },

    hurry() { running?.timeScale(3); },

    pickChassis(x, y) {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObject(root, true)[0];
      return hit?.object === chassis.mesh ? hit.point : null;
    },

    nextFinish: at => chassis.next(at, D(3), redraw),

    scroll(delta) {
      if (light) return;
      paper.scroll(delta);
      if (!reduced) push = THREE.MathUtils.clamp(push + (delta * Math.PI * 4) / PUSH_FADE, -14, 14);
    },

    dispose() {
      gsap.ticker.remove(tick);
      ro.disconnect();
      io.disconnect();
      removeEventListener('resize', aim);
      gsap.killTweensOf(tweened);
      chassis.dispose();
      paper.dispose();
      scene.traverse(o => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        for (const m of [o.material].flat()) {
          for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
          m.dispose();
        }
      });
      scene.environment?.dispose();
      key.dispose(); // its shadow map
      renderer.dispose();
      renderer.domElement.remove();
    },
  };

  function solveArm() {
    // Stylus sits under the headshell, 0.216 m from the pivot along local +Z (Blender -Y).
    const stylus = new THREE.Vector3(-0.004, 0, 0.216);
    let best = restAngle;
    let err = Infinity;
    for (let a = restAngle - 0.8; a <= restAngle + 0.8; a += 0.002) {
      arm.rotation.y = a;
      arm.updateMatrixWorld(true);
      const p = arm.localToWorld(stylus.clone());
      const e = Math.abs(Math.hypot(p.x - spindle.x, p.z - spindle.z) - LEAD_IN);
      if (p.x < arm.getWorldPosition(new THREE.Vector3()).x && e < err) { err = e; best = a; }
    }
    arm.rotation.y = restAngle;
    return best;
  }
}

/**
 * Ink on uncoated paper (sleeves, record labels): no glare greying the blacks, untoned so the inks print true,
 * and mostly self-lit so the same bone paper matches from sleeve to sleeve. The lamp only adds shading and shadows.
 */
function printed(map: THREE.Texture) {
  return new THREE.MeshLambertMaterial({ map, color: 0x898989, emissiveMap: map, emissive: 0xf3f3f3, toneMapped: false });
}

/** Tangential direction everywhere: the highlight runs round the grooves, not across them. */
function circularAnisotropy(size: number) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = x + 0.5 - size / 2;
    const dy = y + 0.5 - size / 2;
    const r = Math.hypot(dx, dy) || 1;
    const i = (y * size + x) * 4;
    data[i] = ((-dy / r) * 0.5 + 0.5) * 255;
    data[i + 1] = ((dx / r) * 0.5 + 0.5) * 255;
    data[i + 2] = 255;
    data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Plinth finishes as one unfolded sheet each, wrapped over the edges in world metres (the deck never
 * moves; docking is a camera view offset). A change soaks in like ink dropped on paper: it blooms from the clicked
 * point with an irregular, fibrous edge, fast at first and slowing as it spreads.
 */
function createChassisFinish(mesh: THREE.Mesh, legends: THREE.Mesh[], renderer: THREE.WebGLRenderer) {
  const loader = new THREE.TextureLoader();
  const black = new THREE.DataTexture(new Uint8Array([20, 20, 20, 255]), 1, 1);
  black.colorSpace = THREE.SRGBColorSpace;
  black.needsUpdate = true;
  const cache = new Map<number, Promise<THREE.Texture>>();
  const texture = (i: number) => {
    if (!cache.has(i)) {
      const url = FINISHES[i].texture;
      cache.set(i, url ? loader.loadAsync(url).then(t => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        renderer.initTexture(t);
        return t;
      }).catch(err => { cache.delete(i); throw err; }) : Promise.resolve(black));
    }
    return cache.get(i)!;
  };
  const box = new THREE.Box3().setFromObject(mesh);
  const uniforms = {
    uFrom: { value: black as THREE.Texture }, uTo: { value: black as THREE.Texture },
    uProgress: { value: 1 }, uOrigin: { value: new THREE.Vector3() },
    uMin: { value: box.min }, uMax: { value: box.max },
    uDarkFrom: { value: 0 }, uDarkTo: { value: 0 },
  };
  const material = (mesh.material as THREE.MeshStandardMaterial).clone();
  material.map = null; // the baked albedo is the black finish; the finish texture replaces it
  // plinth and printed legends run the same bloom, so the ink front crosses both as one
  const soak = (map: string) => (shader: THREE.WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld; varying vec3 vWorldN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWorldN = normalize(mat3(modelMatrix) * objectNormal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uFrom; uniform sampler2D uTo; uniform float uProgress; uniform vec3 uOrigin;
uniform vec3 uMin; uniform vec3 uMax; uniform float uDarkFrom; uniform float uDarkTo;
varying vec3 vWorld; varying vec3 vWorldN;
float h31(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return 0.5 * vnoise(p) + 0.25 * vnoise(p * 2.03) + 0.125 * vnoise(p * 4.1) + 0.0625 * vnoise(p * 8.3); }
// the sheet is 504 x 434 mm, centred on the plinth: s in metres, x right, y toward the front
vec4 sheet(sampler2D t, vec2 s) { return texture2D(t, vec2(0.5 + s.x / 0.504, 0.5 - s.y / 0.434)); }
vec4 wrapSample(sampler2D t, vec3 p, vec3 n) {
  vec3 w = pow(abs(n), vec3(8.0)); w /= w.x + w.y + w.z;
  vec3 q = p - 0.5 * (uMin + uMax), h = 0.5 * (uMax - uMin);
  float drop = uMax.y - p.y; // side faces carry the top art on, down past the edge
  return sheet(t, vec2(sign(n.x) * (h.x + drop), q.z)) * w.x + sheet(t, q.xz) * w.y + sheet(t, vec2(q.x, sign(n.z) * (h.z + drop))) * w.z;
}`)
      .replace('#include <map_fragment>', `
// ink bloom: distance from the click, pushed around by lumpy blots and paper fibres
float reach = uProgress * 0.72, front = 0.0, printed = 1.0;
if (uProgress < 1.0) { // dry: skip the noise, it is most of the plinth's cost
  float d = distance(vWorld, uOrigin);
  float blot = fbm(vWorld * 28.0) - 0.5;
  float fibre = vnoise(vWorld * vec3(900.0, 900.0, 140.0)) - 0.5; // fibres run along the grain (z)
  front = d + blot * 0.06 * smoothstep(0.0, 0.15, reach) + fibre * 0.004;
  printed = 1.0 - smoothstep(reach - 0.003, reach + 0.001, front);
}
${map}`)
      // the baked ORM keeps its AO in red: use it so the finishes sit in the same light
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
#ifdef USE_METALNESSMAP
reflectedLight.indirectDiffuse *= 0.35 + 0.65 * texture2D(metalnessMap, vMetalnessMapUv).r;
#endif`);
  };
  material.onBeforeCompile = soak(`
vec4 toC = wrapSample(uTo, vWorld, vWorldN);
vec4 fromC = toC;
if (uProgress < 1.0) fromC = wrapSample(uFrom, vWorld, vWorldN);
// ink pools darker just behind the front and dries back to its own colour
float wet = printed * (1.0 - smoothstep(0.0, 0.025, reach - front)) * (1.0 - smoothstep(0.85, 1.0, uProgress));
diffuseColor.rgb *= mix(fromC.rgb, toC.rgb * (1.0 - 0.3 * wet), printed);
`);
  material.customProgramCacheKey = () => 'chassis-finish';
  material.color.set('#d4d4d4'); // full white under the lamp blew the colour finishes out to neon
  mesh.material = material;
  const legend = (legends[0].material as THREE.MeshStandardMaterial).clone();
  legend.onBeforeCompile = soak(`
#include <map_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.007), mix(uDarkFrom, uDarkTo, printed));
`);
  legend.customProgramCacheKey = () => 'chassis-legend';
  legends.forEach(l => { l.material = legend; });

  let saved = 0;
  try { saved = Number(localStorage.getItem(FINISH_KEY)); } catch { /* storage blocked: the factory black */ }
  let current = Number.isInteger(saved) && saved > 0 && saved < FINISHES.length ? saved : 0;
  let running: Promise<number> | null = null;
  const dark = (i: number) => Number(!!FINISHES[i].dark);
  const ready = texture(current).then(t => {
    uniforms.uFrom.value = uniforms.uTo.value = t;
    uniforms.uDarkFrom.value = uniforms.uDarkTo.value = dark(current);
  }).catch(() => { current = 0; }); // the saved finish did not load: stay on the factory black

  return {
    mesh,
    /** The finish kept from the last visit is on the chassis; it needs one redraw. */
    ready,
    next(at: THREE.Vector3, duration: number, invalidate: () => void) {
      if (running) return running;
      running = (async () => {
        const nextIndex = (current + 1) % FINISHES.length;
        const [from, to] = await Promise.all([texture(current), texture(nextIndex)]);
        uniforms.uFrom.value = from;
        uniforms.uTo.value = to;
        uniforms.uDarkFrom.value = dark(current);
        uniforms.uDarkTo.value = dark(nextIndex);
        uniforms.uOrigin.value.copy(at);
        uniforms.uProgress.value = 0;
        // fast at first, then creeping: how ink wicks through paper
        await gsap.to(uniforms.uProgress, { value: 1, duration, ease: 'power2.out', onUpdate: invalidate });
        invalidate();
        current = nextIndex;
        try { localStorage.setItem(FINISH_KEY, String(current)); } catch { /* storage blocked: not remembered */ }
        return current;
      })().catch(() => current).finally(() => { running = null; }); // artwork that failed to load: the next click tries again
      return running;
    },
    dispose() {
      material.dispose();
      legend.dispose();
      black.dispose();
      cache.forEach(p => p.then(t => t.dispose(), () => {}));
    },
  };
}
