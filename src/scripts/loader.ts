// Loading screen: the signature comes up in ink along the pen's path, as far as the download has got. Once everything is in,
// it dries into the exact logo and flies up to its place. Runs before the 3D code arrives, so it imports nothing.

const W = 914, H = 612; // the 795 x 493 drawing plus room for the ink to swell; loader-ink.webp is half this size
const FILL = 1.9, DRY = 0.65; // s, the shortest the writing may take, and the drying
const FLIGHT = 1200, SHOW = 250; // ms, and when in the flight the page starts to show
const INK = '/images/loader-ink.webp'; // R: distance to the edge (128 = edge, 4 steps a unit), G: distance to the centre line, B: when the pen passes

const VS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D ink;
uniform vec2 res;
uniform float time, fill, dry;
out vec4 o;
const vec2 size = vec2(${W}, ${H});
float hash(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
void main() {
  vec2 m = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res * size;
  vec2 q = m / 493.;
  float t = time * .06, wetness = 1. - dry;
  // the liquid bend of the sleeves; it relaxes as the ink dries, until the drawing is the logo to the pixel
  vec2 bend = vec2(noise(q * 3.1 + vec2(3.1, t)), noise(q * 2.9 + vec2(9.7, -t))) - .5;
  vec2 ripple = vec2(noise(q * 9. + vec2(t, 17.)), noise(q * 8. + vec2(-t, 41.))) - .5;
  m += (bend * 34. + ripple * 13.) * wetness;
  vec3 d = texture(ink, m / size).rgb * 255.;
  float edge = (d.r - 128.) / 4., core = d.g / 4., pen = d.b / 255.;

  float grain = noise(q * 9. + 5.) * .65 + noise(q * 27.) * .35;
  float front = .34, rough = .1;
  float g = clamp((fill * (1. + front + rough) - pen - grain * rough) / front, 0., 1.);
  float s = smoothstep(0., 1., g) * .5 + g * .5;
  // while wet it holds more ink than the dry stroke, unevenly; less in the small e's, or they close up
  float swell = mix(1.2 + (noise(q * 11. + 61.) - .42) * 9., -2.6, smoothstep(.68, .78, pen));
  float v = s * (edge + swell * s * wetness + core) - core + (smoothstep(0., .14, s) * 2.6 - 1.6) * (1. - s * dry);
  float aa = size.x / res.x * .6 + (1. - smoothstep(.55, 1., s)) * 1.1;
  float a = smoothstep(-aa, aa, v) * smoothstep(0., .03, s);
  a *= 1. - (.05 * noise(q * 60.) + .04 * noise(q * 9. + 80.)) * wetness;
  o = vec4(vec3(224, 57, 31) / 255. * a, a); // --red
}`;

const loader = document.querySelector<HTMLElement>('.loader')!;
const box = loader.querySelector<HTMLElement>('.hand')!;
const canvas = loader.querySelector('canvas')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

let goal = 0.08; // how much has arrived, 0..1
let fill = 0, dry = 0, time = 0, last = 0;
let paint: (() => void) | null = null;
let dried = () => {};
const ready = new Promise<void>(r => (dried = r));

/** `part` of the page (0..1) has arrived. */
export function progress(part: number) { goal = Math.max(goal, part); }

let finished: Promise<void> | undefined;
/** Everything is in: finishes the writing and resolves when the page may show, with the signature on its way to the logo. */
export const finish = () => (finished ??= (async () => {
  goal = 1;
  if (!paint) plain(); // the page beat its own ink: do not wait for it
  await ready;
  if (!reduced) await fly();
})());

async function start() {
  const gl = reduced ? null : canvas.getContext('webgl2', { antialias: false });
  if (!gl) return plain();
  const image = new Image();
  image.src = INK;
  await image.decode();
  if (loader.classList.contains('dry')) return; // too late
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return plain();
  gl.useProgram(program);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); // distances, not colours
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const res = at('res'), uTime = at('time'), uFill = at('fill'), uDry = at('dry');
  paint = () => {
    const k = Math.min(devicePixelRatio, 2), w = Math.round(canvas.offsetWidth * k), h = Math.round(canvas.offsetHeight * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(res, w, h);
    gl.uniform1f(uTime, time); gl.uniform1f(uFill, fill); gl.uniform1f(uDry, dry * dry * (3 - 2 * dry));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  last = performance.now();
  requestAnimationFrame(tick);
}

/** No ink (reduced motion, no WebGL): the finished signature waits. */
function plain() { loader.classList.add('dry'); dried(); }

function tick(now: number) {
  const dt = Math.min((now - last) / 1000, 0.1); // after a blocked stretch the pen goes on from where it was
  last = now;
  time += dt;
  if (fill < 1) {
    const reach = Math.max(goal, 0.45 * (1 - Math.exp(-time / 4))); // on a slow line nothing can be counted until the 3D code is in: the pen creeps on
    fill += Math.min(dt / FILL, (reach - fill) * (1 - Math.exp(-dt * 5)) + (goal === 1 ? dt * 0.05 : 0));
    if (fill > 1) fill = 1;
  } else dry = Math.min(1, dry + dt / DRY);
  paint!();
  if (dry < 1) { requestAnimationFrame(tick); return; }
  loader.classList.add('dry'); // same shape by now: the vector drawing takes over from the canvas
  dried();
}

/** Resolves once the page may show; lands on the logo by itself after that. */
function fly() {
  const from = box.getBoundingClientRect(), to = document.querySelector('.sig .hand')!.getBoundingClientRect();
  const bow = Math.min(48, from.width * 0.06);
  // sampled into keyframes, so the browser can run it apart from the page's own work
  const frames = Array.from({ length: 31 }, (_, i) => {
    const x = i / 30, t = x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2;
    return { transform: `translate(${(to.left - from.left) * t - Math.sin(Math.PI * t) * bow}px, ${(to.top - from.top) * t}px) scale(${1 + (to.width / from.width - 1) * t})` };
  });
  document.body.classList.add('signing'); // the real logo waits for the landing
  const land = () => { document.body.classList.remove('signing'); loader.remove(); };
  box.animate(frames, { duration: FLIGHT, fill: 'forwards' }).finished.then(land, land);
  return new Promise<void>(r => setTimeout(r, SHOW));
}

start().catch(plain);
