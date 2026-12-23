// Contact: the ring at the bottom left is the label of a record. Opening telescopes the record out of it, one disc per line
// of text, spinning each line into place; closing spins them on and back under the label. Springs, so either way can interrupt the other.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cta = document.querySelector<HTMLButtonElement>('.contact-cta')!;
const dialog = document.querySelector<HTMLDialogElement>('.contact')!;
const $ = <T extends Element = HTMLElement>(s: string) => dialog.querySelector<T>(s)!;
const label = $('.contact-label'), fill = $('.contact-label i'), shadow = $('.contact-shadow'), shine = $('.contact-shine');
const marks = dialog.querySelectorAll<SVGElement>('.contact-label svg');

const CAP = 0.87; // Anton capitals, in em
const START = -86 * Math.PI / 180; // where every line begins, just right of the top of the record
const STEP = 1 / 120;

class Spring {
  v = 0; to: number; k = 0; c = 0;
  constructor(public x: number, readonly unit: number) { this.to = x; }
  pull(to: number, k: number, c: number) { this.to = to; this.k = k; this.c = c; }
  step() { this.v += ((this.to - this.x) * this.k - this.v * this.c) * STEP; this.x += this.v * STEP; }
  get still() { return Math.abs(this.to - this.x) < this.unit && Math.abs(this.v) < this.unit * 10; }
  snap() { this.x = this.to; this.v = 0; }
}

// outermost first. from / to: degrees before opening and after closing; opens / closes: seconds of stagger. The last one is the run-out, no text
const TURNS = [
  { from: -160, to: 110, opens: .26, closes: 0 },
  { from: -220, to: 150, opens: .21, closes: .05 },
  { from: -280, to: 190, opens: .16, closes: .1 },
  { from: -130, to: 230, opens: .11, closes: .15 },
  { from: -90, to: 90, opens: .08, closes: .19 },
];
const discs = [...dialog.querySelectorAll<HTMLElement>('.contact-disc')].map((el, i) => ({
  el, ...TURNS[i], text: el.querySelector('text'), scale: new Spring(0, .003), angle: new Spring(TURNS[i].from, .05),
}));
const grow = new Spring(0, .003), red = new Spring(0, .003);
let opening = false, t = 0, last = 0, frame = 0;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Width of a line at 1px. */
const widthOf = (text: SVGTextElement) => { text.style.fontSize = '100px'; return text.getComputedTextLength() / 100; };

function layout() {
  const ring = cta.getBoundingClientRect(), x = ring.left + ring.width / 2, y = ring.top + ring.height / 2;
  const place = (el: HTMLElement, r: number) => Object.assign(el.style, { left: `${x - r}px`, top: `${y - r}px`, width: `${2 * r}px`, height: `${2 * r}px` });
  const phone = innerWidth < 700;
  const inner = ring.width / 2 * 1.25;
  const R = Math.min(innerWidth * (phone ? .89 : .62), innerHeight * (phone ? .75 : .82), y - 66); // clear of the back button
  const gap = clamp((R - inner) * .055, 11, 30);
  let outer = R, first = 0;
  discs.forEach(({ el, text }, i) => {
    place(el, outer);
    if (!text) return;
    const top = outer - gap; // where the capitals reach
    const spare = i === 1 ? 0 : .06; // room for the nudge
    const arc = (size: number) => (top - CAP * size) * (Math.asin(clamp((innerHeight - 8 - y) / top, -1, 1)) - spare - START) * .98;
    const width = widthOf(text);
    const max = i === 0 ? R * .1 : i === 1 ? first * .92 : clamp(first * .5, phone ? 19 : 22, 44);
    let size = max;
    for (let k = 0; k < 12; k++) size = Math.min(max, (size + arc(size) / width) / 2); // a bigger letter sits on a shorter arc
    if (i === 0) first = size;
    const r = top - CAP * size, end = START + 5.2;
    text.ownerSVGElement!.setAttribute('viewBox', `${-outer} ${-outer} ${2 * outer} ${2 * outer}`);
    el.querySelector('path')!.setAttribute('d', `M${r * Math.cos(START)} ${r * Math.sin(START)}A${r} ${r} 0 1 1 ${r * Math.cos(end)} ${r * Math.sin(end)}`);
    text.style.fontSize = `${size}px`;
    outer = Math.max(inner + 4, r - gap);
  });
  place(shadow, R + 34);
  place(shine, R);
  Object.assign(label.style, { left: `${ring.left}px`, top: `${ring.top}px` });
}

function draw() {
  for (const d of discs) d.el.style.transform = `rotate(${d.angle.x}deg) scale(${Math.max(0, d.scale.x)})`;
  const s = Math.max(0, discs[0].scale.x);
  shadow.style.transform = `translate(${16 * s}px, ${18 * s}px) scale(${s})`;
  shine.style.transform = `scale(${s})`;
  label.style.transform = `scale(${1 + .25 * grow.x})`; // at 0 exactly the page's ring
  const f = clamp(red.x, 0, 1);
  fill.style.transform = `scale(${f})`;
  marks.forEach(m => (m.style.opacity = String(clamp((f - .65) / .3, 0, 1))));
}

function step() {
  t += STEP;
  for (const d of discs) {
    if (opening && t >= d.opens) {
      d.scale.pull(1, 100, 15);
      d.angle.pull(d.el.matches('h2, div') || !d.el.matches(':hover, :focus-visible') ? 0 : 3, 46, 10.5); // a finger on the record
    } else if (!opening && t >= d.closes) {
      d.scale.pull(0, 130, 22);
      d.angle.pull(d.to, 90, 13);
    }
    d.scale.step(); d.angle.step();
  }
  if (opening) { grow.pull(1, 260, 20); red.pull(1, 420, 40); } else if (t >= .3) { grow.pull(0, 200, 27); red.pull(0, 160, 25); }
  grow.step(); red.step();
}

function tick(now: number) {
  let dt = Math.min((now - last) / 1000, .05);
  last = now;
  for (; dt > 0; dt -= STEP) step();
  draw();
  const moving = [grow, red, ...discs.flatMap(d => (opening ? [d.scale, d.angle] : [d.scale]))];
  if (t < .4 || !moving.every(s => s.still)) { frame = requestAnimationFrame(tick); return; }
  frame = 0;
  for (const d of discs) d.el.style.willChange = ''; // drawn sharp again at rest
  if (!opening) dialog.close();
}
function run() {
  for (const d of discs) d.el.style.willChange = 'transform';
  if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
}

function go(open: boolean) {
  opening = open;
  t = 0;
  dialog.classList.toggle('closing', !open);
  if (!reduced) return run();
  for (const d of discs) { d.scale.x = +open; d.angle.x = 0; }
  grow.x = red.x = +open;
  draw();
  if (!open) dialog.close();
}

export function openContact() {
  if (!dialog.open) { dialog.showModal(); layout(); }
  go(true);
}
cta.addEventListener('click', openContact);
label.addEventListener('click', () => go(!opening));
dialog.addEventListener('click', e => { if (e.target === dialog && opening) go(false); });
dialog.addEventListener('cancel', e => { e.preventDefault(); if (opening) go(false); });
// also when the browser closes it by itself (a second Escape): ready for the next time
dialog.addEventListener('close', () => {
  cancelAnimationFrame(frame); frame = 0; opening = false;
  for (const s of [grow, red, ...discs.map(d => d.scale)]) { s.x = s.to = s.v = 0; }
  for (const d of discs) { d.angle.x = d.angle.to = d.from; d.angle.v = 0; }
});
addEventListener('resize', () => { if (dialog.open) layout(); });
document.fonts.load('100px Anton').then(() => { if (dialog.open) layout(); }, () => {});
if (!reduced) for (const { el } of discs) for (const e of ['pointerenter', 'pointerleave', 'focus', 'blur'])
  el.addEventListener(e, () => { if (opening && !frame) run(); });

const copy = $<HTMLButtonElement>('button.contact-disc'), words = copy.querySelector('textPath')!, asked = words.textContent;
copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('a').textContent!.trim()); words.textContent = copy.dataset.done!; } catch { return; } // refused: the address is still in sight
  setTimeout(() => (words.textContent = asked), 1800);
});
