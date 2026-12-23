// The record names ride one groove that sounds under the pointer and under the open record; "back" is the run-out spiral.

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const shelf = document.querySelector<HTMLElement>('.shelf')!;
const buttons = [...shelf.querySelectorAll<HTMLButtonElement>('[data-open]')];
const svg = shelf.querySelector<SVGSVGElement>('.surco-line')!, defs = svg.querySelector('defs')!;
const back = document.querySelector<HTMLButtonElement>('.back')!;
const pen = back.querySelector('path')!, word = back.querySelector<HTMLElement>('.surco-word')!;

// [wavelength px, weight, phase speed rad/s] per record; weights add up to 1
const WAVES = [
  [[27, .62, .7], [15, .26, -1.1], [47, .12, .4]],
  [[19, .55, .8], [33, .32, -.5], [12, .13, 1.2]],
  [[13, .46, 1], [17, .36, -.8], [39, .18, .5]],
  [[35, .58, .5], [21, .28, -.9], [13, .14, 1.1]],
  [[43, .5, .45], [25, .38, -.7], [14, .12, 1]],
  [[23, .5, .9], [16, .2, -1.2], [31, .3, .6]],
];
const AMP = 8; // px, at the crest
const wave = (i: number, x: number, at: number) => WAVES[i].reduce((sum, [l, w, f], k) => sum + w * Math.sin(2 * Math.PI * x / l + k * 1.9 + i + f * at), 0);
const envelope = (u: number) => (Math.abs(u) < 1 ? Math.cos(Math.PI * u / 2) ** 2 : 0);

const STEP = 1 / 120;
class Spring {
  v = 0; to: number;
  constructor(public x: number, readonly k: number, readonly c: number, readonly unit: number) { this.to = x; }
  step(h: number) { this.v += ((this.to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
  get still() { return Math.abs(this.to - this.x) < this.unit && Math.abs(this.v) < this.unit * 10; }
  snap() { this.x = this.to; this.v = 0; }
}
const spring = (x: number, k: number, c: number, unit = .001) => new Spring(x, k, c, unit);
const cx = spring(0, 80, 18, .05), hw = spring(40, 80, 18, .05); // centre and half width of the travelling packet
const mix = buttons.map(() => spring(0, 80, 18)); // and its shape, blended between records
const over = buttons.map(() => spring(0, 110, 21)); // packets under the pointer
const drawn = spring(0, 38, 12.4), wound = spring(0, 60, 15.5); // the way back: drawn on, wound in

const make = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number>, parent: Element) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return parent.appendChild(el);
};
const makeRow = (_: number, n: number) => {
  const grad = make('linearGradient', { id: `surco-g${n}`, gradientUnits: 'userSpaceOnUse' }, defs);
  const stops = [0, .34, .66, 1].map(offset => make('stop', { offset }, grad));
  return { grad, stops, path: make('path', { stroke: `url(#surco-g${n})` }, svg), amp: spring(0, 90, 19), x0: 0, x1: 0, y: 0 };
};

let rows: ReturnType<typeof makeRow>[] = [];
let spot: { row: number; x: number; hw: number }[] = [];
let active = -1, hover = -1, time = 0, frame = 0, last = 0;
let wordX = 36, wordW = 80, end = 118;

function layout() {
  wordX = word.offsetLeft; wordW = word.offsetWidth; end = back.offsetWidth;
  // no lines on the plain list without WebGL; the shelf is not there inside a record on phones
  const b = !shelf.offsetWidth || document.body.classList.contains('no-gl') ? [] : buttons.map(el => ({
    x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, t: el.querySelector<HTMLElement>('.surco-n')!.offsetWidth,
  }));
  const tops = [...new Set(b.map(r => r.y))], width = shelf.offsetWidth;
  const x0 = tops.length > 1 ? 0 : Math.max(0, Math.min(...b.map(r => r.x)) - 40);
  if (rows.length !== tops.length) {
    rows.forEach(r => { r.grad.remove(); r.path.remove(); });
    rows = tops.map(makeRow);
  }
  // a packet must die out before the line ends
  spot = b.map(r => { const x = r.x + r.w / 2; return { row: tops.indexOf(r.y), x, hw: Math.min(r.t / 2 + 18, width - x, x - x0) }; });
  rows.forEach((row, i) => { const r = b.find(r => r.y === tops[i])!; row.x0 = x0; row.x1 = width; row.y = r.y + r.h - 11; });
  if (active >= 0) { aim(); [cx, hw, ...mix, ...rows.map(r => r.amp)].forEach(s => s.snap()); }
  render();
}

function aim() {
  if (active >= 0 && spot[active]) { cx.to = spot[active].x; hw.to = spot[active].hw; }
  rows.forEach((r, i) => (r.amp.to = active >= 0 && spot[active]?.row === i ? 1 : 0));
  if (active >= 0) mix.forEach((m, i) => (m.to = +(i === active)));
}

function renderShelf() {
  rows.forEach((row, n) => {
    const a = row.amp.x, x = cx.x, h = hw.x;
    const near = a > .001 ? mix.flatMap((m, i) => (Math.abs(m.x) > .001 ? [[i, m.x]] : [])) : [];
    const hovered = over.flatMap((o, i) => (o.x > .001 && spot[i].row === n ? [[i, o.x]] : []));
    let d = `M${row.x0} ${row.y}`;
    for (let px = row.x0 + 2; px < row.x1; px += 2) {
      let y = 0;
      const e = near.length ? envelope((px - x) / h) : 0;
      if (e) for (const [i, m] of near) y += a * m * e * wave(i, px - x, time);
      for (const [i, o] of hovered) {
        const under = envelope((px - spot[i].x) / spot[i].hw);
        if (under) y += o * under * wave(i, px - spot[i].x, 0) * (1 - a * envelope((px - x) / h));
      }
      d += `L${px} ${(row.y + y * AMP).toFixed(2)}`;
    }
    row.path.setAttribute('d', `${d}L${row.x1} ${row.y}`);
    // the red fades in and out along the line itself, so there is no seam
    row.grad.setAttribute('x1', String(x - h * 1.15));
    row.grad.setAttribute('x2', String(x + h * 1.15));
    const red = `color-mix(in srgb, var(--red-x) ${Math.round(Math.min(1, Math.max(0, a)) * 100)}%, currentColor)`;
    row.stops.forEach((s, i) => (s.style.stopColor = i === 1 || i === 2 ? red : 'currentColor'));
  });
}

/** The run-out: from the far end of the line, along the bottom and three turns in to the centre. */
function renderBack() {
  const C = 15, Y = 36, R = 14, p = drawn.x, right = end - 9 * wound.x;
  let d = `M${right} ${Y}L${C} ${Y}`;
  for (let k = 1; k <= 150; k++) {
    const t = k / 150, r = R - (R - 2) * t, s = Math.min(1, t * 3);
    const angle = Math.PI / 2 + t * 6 * Math.PI - wound.x * (2 * Math.PI / 3) * s * s * (3 - 2 * s); // the outer end stays joined to the line
    d += `L${(C + r * Math.cos(angle)).toFixed(2)} ${(Y - R + r * Math.sin(angle)).toFixed(2)}`;
  }
  pen.setAttribute('d', d);
  pen.style.strokeDashoffset = String(1 - Math.min(1, Math.max(0, p)));
  pen.style.visibility = p > .002 ? '' : 'hidden';
  // the word is uncovered behind the pen, right to left, with a soft edge
  const q = Math.min(1, Math.max(0, p * pen.getTotalLength() / (right - wordX))), edge = q * (wordW + 14);
  word.style.maskImage = q > .999 ? '' : `linear-gradient(to left, #000 ${edge - 14}px, transparent ${edge}px)`;
}

function render() { renderShelf(); renderBack(); }

const springs = () => [cx, hw, ...mix, ...over, ...rows.map(r => r.amp), drawn, wound];
/** The open record keeps sounding, slowly: the only loop at rest. */
const sounding = () => !reduced && active >= 0 && rows.length > 0;

function draw(now: number) {
  const dt = Math.min((now - last) / 1000, 1 / 20);
  last = now;
  const all = springs();
  const backMoves = !drawn.still || !wound.still; // the shelf may sound for minutes, the spiral is drawn only when it moves
  for (const s of all) {
    for (let t = dt; t > 1e-6 && !s.still; t -= STEP) s.step(Math.min(t, STEP));
    if (s.still) s.snap();
  }
  if (sounding()) time += dt;
  renderShelf();
  if (backMoves) renderBack();
  frame = sounding() || !all.every(s => s.still) ? requestAnimationFrame(draw) : 0;
}

function run() {
  if (reduced) { springs().forEach(s => s.snap()); render(); }
  else if (!frame && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(draw); }
}

function retarget() {
  aim();
  over.forEach((o, i) => (o.to = +(i === hover && i !== active)));
  run();
}

/** `target`: index on the shelf of the open record, -1 for the collection. */
export function groove(target: number) {
  const from = active;
  active = target;
  shelf.classList.toggle('surco-dim', active >= 0);
  // the hidden attribute only fades it out here (stage.css), so take it out of reach at once
  back.inert = active < 0;
  drawn.to = +(active >= 0);
  if (active < 0) wound.to = 0;
  // from silence the packet grows where it is, without travelling
  if (from < 0 && active >= 0 && spot[active] && rows.every(r => r.amp.x < .05)) {
    cx.to = spot[active].x; hw.to = spot[active].hw;
    mix.forEach((m, i) => (m.to = +(i === active)));
    [cx, hw, ...mix].forEach(s => s.snap());
  }
  retarget();
}

const point = (i: number) => { hover = i; retarget(); };
const wind = (to: number) => { wound.to = to; run(); };
buttons.forEach((b, i) => {
  b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') point(i); });
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) point(i); });
  for (const e of ['pointerleave', 'blur']) b.addEventListener(e, () => point(-1));
});
back.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') wind(1); });
back.addEventListener('focus', () => { if (back.matches(':focus-visible')) wind(1); });
for (const e of ['pointerleave', 'blur', 'click']) back.addEventListener(e, () => wind(0));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return run();
  cancelAnimationFrame(frame);
  frame = 0;
});
// follows window resizes and breakpoints, and the shelf coming back from display:none on phones
const observer = new ResizeObserver(() => { layout(); run(); });
observer.observe(shelf);
observer.observe(back);
document.fonts.ready.then(() => { layout(); run(); });
addEventListener('retype', () => { layout(); run(); });
