// The paper behind everything reacts: leftovers of old print jobs slide under the page as it scrolls, and the
// playing record's ink soaks into the sheet around the deck. Both are drawn in the turntable's canvas.
import * as THREE from 'three';
import { gsap } from 'gsap';

const INK = 0x141312;
const RED = 0xe0391f;
/** Ink of each record, read off its label: JP-000 first. `strength` = opacity where it has dried flat. */
const STAINS = [
  { color: INK, strength: 0.055 }, { color: RED, strength: 0.075 }, { color: RED, strength: 0.075 },
  { color: 0x8f8c80, strength: 0.16 }, { color: INK, strength: 0.055 }, { color: RED, strength: 0.075 },
];
const DRIFT = 0.35; // the leftovers travel at a third of the text's speed
const TILE = 1.5; // height / width of the proof sheets
const LAG = { black: 0.16, red: 0.34 }; // seconds; the red plate trails, so a scroll pulls it out of register and stopping lets it settle back
const SLIP = 0.008; // sheets; the furthest the two plates come apart, about 16 px on a laptop
const REACH = 0.86; // metres from the deck to the furthest edge of a stain

const sRGB = (hex: number) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace); // written to the canvas as is

const NOISE = `
float h21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p) { return 0.5 * vnoise(p) + 0.25 * vnoise(p * 2.03 + 7.0) + 0.125 * vnoise(p * 4.1 + 3.0) + 0.0625 * vnoise(p * 8.3); }`;

// The page fades its text into clean paper at the top and bottom of the column (body::before in stage.css). Ink has to
// keep out of those two strips, or that clean copy would show as a patch over it. 1 inside them, easing out over uSoft px.
const KEEP_OUT = `
uniform vec4 uStrips; uniform float uSoft; uniform float uDpr;
float inColumn(float x) { return uStrips.w * (1.0 - smoothstep(uStrips.x, uStrips.x + uSoft, x)); }
float keepOut() {
  vec2 px = gl_FragCoord.xy / uDpr;
  float ends = max(1.0 - smoothstep(uStrips.y, uStrips.y + uSoft, px.y), smoothstep(uStrips.z - uSoft, uStrips.z, px.y));
  return inColumn(px.x) * ends;
}`;

export async function createLivingPaper(renderer: THREE.WebGLRenderer, scene: THREE.Scene, centre: THREE.Vector3, reduced: boolean) {
  const load = (name: string) => new THREE.TextureLoader().loadAsync(`/images/proof-${name}.webp`).then(t => {
    t.format = THREE.RedFormat;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    renderer.initTexture(t);
    return t;
  });
  const plates = await Promise.all([load('black'), load('red')]).catch(() => null); // decoration: a failed plate leaves plain paper

  const strips = { uStrips: { value: new THREE.Vector4() }, uDpr: { value: 1 } }; // right edge, bottom, top (px from the bottom left), on/off
  const proof = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      ...strips, uSoft: { value: 120 },
      uBlack: { value: plates?.[0] }, uRed: { value: plates?.[1] },
      uBelow: { value: 0 }, uScale: { value: new THREE.Vector2(1, 1) }, uY: { value: new THREE.Vector2() },
      uInk: { value: sRGB(INK) }, uRedInk: { value: sRGB(RED) },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.99999, 1.0); }', // behind everything
    fragmentShader: `${KEEP_OUT}
varying vec2 vUv;
uniform sampler2D uBlack; uniform sampler2D uRed; uniform float uBelow; uniform vec2 uScale; uniform vec2 uY; uniform vec3 uInk; uniform vec3 uRedInk;
void main() {
  // v counts sheets down from the top of the window; textures are stored bottom up
  vec2 p = vec2((vUv.x - 0.5) * uScale.x + 0.5, (vUv.y - 1.0) * uScale.y);
  float k = texture2D(uBlack, p - vec2(0.0, uY.x)).r * 0.15;
  float r = texture2D(uRed, p - vec2(0.0, uY.y)).r * 0.24;
  float a = k + r * (1.0 - k);
  gl_FragColor = vec4((uInk * k + uRedInk * r * (1.0 - k)) / max(a, 1e-4), a * (1.0 - keepOut())
    * (1.0 - 0.5 * inColumn(gl_FragCoord.x / uDpr)) // the text inverts what is under it: a dark mark would grey the titles
    * smoothstep(50.0, 130.0, gl_FragCoord.y / uDpr - uBelow)); // clear of the record list
}`,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), proof);
  sheet.frustumCulled = false;
  sheet.renderOrder = -3;
  sheet.visible = !!plates;

  let arrival = soakMap(renderer);
  const stain = new THREE.Mesh(new THREE.PlaneGeometry(REACH * 2, REACH * 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...strips, uSoft: { value: 220 }, uArrival: { value: arrival.texture }, uColor: { value: new THREE.Color() }, uSoak: { value: 0 }, uAlpha: { value: 0 }, uTurn: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${KEEP_OUT}
varying vec2 vUv;
uniform sampler2D uArrival; uniform vec3 uColor; uniform float uSoak; uniform float uAlpha; uniform float uTurn;
void main() {
  vec2 q = vUv - 0.5;
  q = mat2(cos(uTurn), sin(uTurn), -sin(uTurn), cos(uTurn)) * q; // every record lands on another part of the sheet
  vec2 m = texture2D(uArrival, q + 0.5).rg;
  float behind = uSoak - m.r - keepOut() * 1.5; // how long ago the ink got here
  float body = smoothstep(0.0, 0.035, behind);
  float tide = body * (1.0 - smoothstep(0.02, 0.11, behind)); // pigment piles up at the edge
  float a = uAlpha * (body * (0.7 + 0.6 * m.g) + tide * 0.55);
  gl_FragColor = vec4(uColor, a);
}`,
  }));
  stain.rotation.x = -Math.PI / 2;
  stain.position.set(centre.x, -0.0005, centre.z);
  stain.renderOrder = -2;
  stain.visible = false;
  scene.add(sheet, stain);

  const s = stain.material.uniforms;
  const bloom = { v: 0 }; // 0..1, the first spread when the record lands
  let read = 0; // viewport heights scrolled down since then: reading on keeps the ink creeping
  let soak = 0;
  let y = 0; // sheets scrolled
  const at = { black: 0, red: 0 };
  const settle = (from: number, to: number, dt: number, lag: number) => (Math.abs(to - from) < 5e-5 ? to : from + (to - from) * (1 - Math.exp(-dt / lag)));

  return {
    /** `below`: px of the canvas hidden under a phone's browser bar. `dock` 0..1: how far the page is into a case, the only state with a text column. */
    frame(w: number, h: number, below: number, dpr: number, dock: number) {
      const rem = 16;
      const cta = w > 860 ? Math.min(112, Math.max(84, w * 0.07)) : 72; // --cta
      strips.uStrips.value.set(w > 860 ? Math.min(w * 0.44, 680) + 5 * rem : w, below + cta + 3.5 * rem, h - 6.5 * rem, dock);
      strips.uDpr.value = dpr;
      proof.uniforms.uBelow.value = below;
      const width = Math.max(w, 900); // phones see the middle of the sheet, not all of it shrunk
      proof.uniforms.uScale.value.set(w / width, h / (width * TILE));
    },
    scroll(delta: number) {
      if (reduced) return;
      y += delta * DRIFT * proof.uniforms.uScale.value.y;
      read += Math.max(0, delta);
    },
    /** Ink of record `slot` (null = JP-000) starts soaking in. */
    pour(slot: number | null, redraw: () => void) {
      const i = slot === null ? 0 : slot + 1;
      gsap.killTweensOf([bloom, s.uAlpha]);
      s.uColor.value.copy(sRGB(STAINS[i].color));
      s.uAlpha.value = STAINS[i].strength;
      s.uTurn.value = i * 1.9;
      bloom.v = read = soak = 0;
      stain.visible = true;
      gsap.to(bloom, { v: 1, duration: reduced ? 0 : 3.2, ease: 'power2.out', onUpdate: redraw }); // same creep as the chassis finishes
    },
    dry(redraw: () => void) {
      gsap.killTweensOf(s.uAlpha);
      gsap.to(s.uAlpha, { value: 0, duration: reduced ? 0 : 0.8, ease: 'power2.out', onUpdate: redraw, onComplete: () => { stain.visible = false; } });
    },
    /** Moves everything on by `dt` seconds; true when the picture changed. */
    step(dt: number) {
      const before = at.black + at.red + soak;
      at.black = settle(at.black, y, dt, LAG.black);
      at.red = at.black + THREE.MathUtils.clamp(settle(at.red, y, dt, LAG.red) - at.black, -SLIP, SLIP);
      proof.uniforms.uY.value.set(at.black % 1, at.red % 1);
      soak = settle(soak, bloom.v * (0.62 + 0.38 * (1 - Math.exp(-read / 5))), dt, reduced ? 1e-3 : 0.25);
      s.uSoak.value = soak;
      return at.black + at.red + soak !== before;
    },
    /** The GPU lost its memory: draw the soak map again. */
    redraw() {
      arrival.dispose();
      arrival = soakMap(renderer);
      s.uArrival.value = arrival.texture;
    },
    dispose() {
      gsap.killTweensOf([bloom, s.uAlpha]);
      arrival.dispose();
      plates?.forEach(t => t.dispose());
    },
  };
}

/** Red: when the ink reaches each point (0 = under the deck, 1 = as far as it gets). Green: how unevenly it dries. Drawn once. */
function soakMap(renderer: THREE.WebGLRenderer) {
  const map = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, depthBuffer: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 vUv;${NOISE}
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  vec2 warp = vec2(fbm(p * 2.2 + 11.0), fbm(p * 2.2 + 31.0)) - 0.47;
  float d = length(p + warp * 0.55);
  float blot = fbm(p * 5.0 + warp * 2.0) - 0.47;
  float fibre = vnoise(p * vec2(420.0, 60.0)) + vnoise(p * vec2(60.0, 420.0)) - 1.0;
  float edge = max(0.0, length(p) - 0.8) * 5.0; // never reaches the border of the plane
  gl_FragColor = vec4(d + blot * 0.42 * smoothstep(0.05, 0.5, d) + fibre * 0.012 + edge, fbm(p * 3.0 + 50.0), 0.0, 1.0);
}`,
  }));
  quad.frustumCulled = false;
  renderer.setRenderTarget(map);
  renderer.render(quad, new THREE.Camera());
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  quad.material.dispose();
  return map;
}
