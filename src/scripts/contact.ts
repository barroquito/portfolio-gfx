// Contact: the ring at the bottom left is the label of a record. Opening grows the record out of it while it turns its lines
// of text into place, closing turns it on and back under the label. Springs without overshoot, so either way can interrupt the other.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cta = document.querySelector<HTMLButtonElement>('.contact-cta')!;
const dialog = document.querySelector<HTMLDialogElement>('.contact')!;
const $ = <T extends Element = HTMLElement>(s: string) => dialog.querySelector<T>(s)!;
const label = $('.contact-label'), fill = $('.contact-label i'), turning = $('.contact-lines'), vinyl = $<HTMLCanvasElement>('.contact-vinyl');
const marks = dialog.querySelectorAll<SVGElement>('.contact-label svg');
const lines = [...dialog.querySelectorAll<HTMLElement>('.contact-line')]; // outermost first

const css = (n: string) => getComputedStyle(document.body).getPropertyValue(n).trim();
const set = (t: string) => (css('--case') === 'none' ? t : t.toUpperCase());
let CAP = 0.87; // capitals, in em
const TRACKING = 0.01;
const START = -86 * Math.PI / 180; // where every line begins, just right of the top of the record
const STEP = 1 / 120;
const SHADOW = 70; // px around the vinyl

class Spring {
  v = 0; to: number;
  constructor(public x: number, readonly unit: number) { this.to = x; }
  /** Critically damped: as fast as it can go without passing its mark. */
  step(k: number) { this.v += ((this.to - this.x) * k - this.v * 2 * Math.sqrt(k)) * STEP; this.x += this.v * STEP; }
  get still() { return Math.abs(this.to - this.x) < this.unit && Math.abs(this.v) < this.unit * 10; }
}
const TURN = { from: -100, to: 45 }; // degrees before opening and after closing: never so far that the text leaves the screen
const size = new Spring(0, .002), angle = new Spring(TURN.from, .05), red = new Spring(0, .003);
let opening = false, last = 0, frame = 0, spare = 0;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// Letters are set one by one as plain HTML and measured on a canvas. Text on an SVG path was lost in Safari:
// it sizes its glyphs for the scale it finds, and here that starts at 0.
const ruler = document.createElement('canvas').getContext('2d')!;
function measure(text: string) {
  ruler.font = `${css('--dw') || 400} 100px ${css('--display')}`;
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ruler.measureText(text);
  const ends = [...text].map((_, i, all) => ruler.measureText(all.slice(0, i + 1).join('')).width / 100 + i * TRACKING); // running widths keep the kerning
  return { ends, width: ends[ends.length - 1], baseline: (1 + (up - down) / 100) / 2 };
}
function setLine(el: HTMLElement, px: number, r: number) {
  const text = set(el.ariaLabel!), { ends, baseline } = measure(text);
  el.style.fontSize = `${px}px`;
  el.replaceChildren(...[...text].map((letter, i) => {
    const span = document.createElement('span'), from = i ? ends[i - 1] : 0;
    span.textContent = letter;
    const turn = START + Math.PI / 2 + (from + ends[i]) / 2 * px / r;
    span.style.transform = `rotate(${turn}rad) translate(-50%, ${-r - baseline * px}px)`;
    return span;
  }));
}

function layout() {
  CAP = Number(css('--cap'));
  const ring = cta.getBoundingClientRect(), x = ring.left + ring.width / 2, y = ring.top + ring.height / 2;
  const phone = innerWidth < 700;
  const inner = ring.width / 2 * 1.25;
  const R = Math.min(innerWidth * (phone ? .89 : .34), innerHeight * (phone ? .75 : .5), y - 66); // clear of the back button
  const place = (el: HTMLElement, cx: number, cy: number, r: number) => Object.assign(el.style, { left: `${cx - r}px`, top: `${cy - r}px`, width: `${2 * r}px`, height: `${2 * r}px` });
  place(turning, x, y, R);
  place(vinyl, x, y, R + SHADOW);
  Object.assign(label.style, { left: `${ring.left}px`, top: `${ring.top}px` });
  const gap = clamp((R - inner) * .055, 11, 30);
  const gaps: number[] = []; // the smooth rings between one line and the next
  let outer = R, first = 0;
  lines.forEach((el, i) => {
    place(el, R, R, outer);
    const top = outer - gap; // where the capitals reach
    const arc = (px: number) => (top - CAP * px) * (Math.asin(clamp((innerHeight - 8 - y) / top, -1, 1)) - START) * .98;
    const { width } = measure(set(el.ariaLabel!));
    const max = i === 0 ? R * .1 : i === 1 ? first * .92 : clamp(first * .5, phone ? 19 : 22, 44);
    let px = max;
    for (let k = 0; k < 12; k++) px = Math.min(max, (px + arc(px) / width) / 2); // a bigger letter sits on a shorter arc
    if (i === 0) first = px;
    const r = top - CAP * px;
    el.dataset.px = String(px); el.dataset.r = String(r);
    setLine(el, px, r);
    outer = Math.max(inner + 4, r - gap);
    gaps.push(outer);
  });
  show(R, inner, gaps);
}

/** Shows the vinyl, drawn once per size and kept apart: WebKit drops the visible canvas while the dialog is closed. */
const kept = document.createElement('canvas');
let pressed = '';
function show(R: number, inner: number, gaps: number[]) {
  const key = [R, inner, devicePixelRatio, ...gaps].join();
  if (key !== pressed) { press(R, inner, gaps); pressed = key; }
  vinyl.width = vinyl.height = kept.width;
  vinyl.getContext('2d')!.drawImage(kept, 0, 0);
}

/** Draws the vinyl: black, cut groove by groove, with the light combed across the grooves as on the record on the deck. */
function press(R: number, inner: number, gaps: number[]) {
  const dpr = Math.min(devicePixelRatio, 2);
  const c = R + SHADOW, g = kept.getContext('2d', { willReadFrequently: true })!; // in memory, so it is drawn now and not on the first frame
  kept.width = kept.height = Math.round(2 * c * dpr);
  g.scale(dpr, dpr);
  // the sheet is lit from the upper left, so the shadow falls to the lower right
  const shade = g.createRadialGradient(c + 14, c + 18, R - 26, c + 14, c + 18, R + 44);
  [[0, .5], [.35, .3], [.65, .11], [1, 0]].forEach(([at, a]) => shade.addColorStop(at, `rgb(40 28 18 / ${a})`));
  g.fillStyle = shade; g.fillRect(0, 0, 2 * c, 2 * c);
  g.fillStyle = '#0e0d0c';
  g.beginPath(); g.arc(c, c, R, 0, 7); g.fill();
  const light = g.createConicGradient?.(-Math.PI / 2, c, c);
  if (!light) return; // an old browser: plain black vinyl
  const lobe = (deg: number, at: number, wide: number) => Math.exp(-((((deg - at + 540) % 360 - 180) / wide) ** 2));
  for (let deg = 0; deg <= 360; deg += 3) {
    const a = lobe(deg, 33, 15) + lobe(deg, 213, 15) + .45 * lobe(deg, 74, 8) + .45 * lobe(deg, 254, 8) + .12;
    light.addColorStop(deg / 360, `rgb(255 246 232 / ${(a * .34).toFixed(3)})`);
  }
  g.strokeStyle = light;
  const ringAt = (r: number, alpha: number, w: number) => { g.globalAlpha = alpha; g.lineWidth = w; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); };
  const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const soft = (v: number) => { const i = Math.floor(v), f = v - i; return hash(i) + (hash(i + 1) - hash(i)) * f * f * (3 - 2 * f); };
  const lead = gaps[gaps.length - 1]; // inside it, the run-out is smooth
  for (let r = R - 5; r > inner; r -= .75) {
    const smooth = r < lead || gaps.some(at => Math.abs(r - at) < 2);
    ringAt(r, smooth ? .3 : .25 + .45 * soft(r / 9) + .3 * hash(r), .8); // loud and quiet passages, then each groove
  }
  for (let r = lead - 9, step = 13; r > inner + 6; r -= step, step += 4) ringAt(r, .9, .7); // the last groove, wide apart
  ringAt(R - 2.5, .45, 5); // the lip
  ringAt(R - .6, 1, 1.2);
  g.globalAlpha = 1;
}

function draw() {
  vinyl.style.transform = `scale(${size.x})`;
  turning.style.transform = `rotate(${angle.x}deg) scale(${size.x})`;
  const f = clamp(red.x, 0, 1);
  label.style.transform = `scale(${1 + .25 * f})`; // at 0 exactly the page's ring
  fill.style.transform = `scale(${f})`;
  marks.forEach(m => (m.style.opacity = String(clamp((f - .65) / .3, 0, 1))));
}

function step() {
  size.step(opening ? 44 : 75);
  angle.step(opening ? 20 : 26);
  if (opening || size.x < .3) { red.to = +opening; red.step(opening ? 240 : 150); } // the label goes last
}

function tick(now: number) {
  spare += Math.min((now - last) / 1000, .05); last = now;
  for (; spare >= STEP; spare -= STEP) step();
  draw();
  if (opening ? size.still && angle.still && red.still : size.x < .004 && red.still) {
    frame = 0;
    vinyl.style.willChange = turning.style.willChange = ''; // drawn sharp again at rest
    if (!opening) dialog.close();
  } else frame = requestAnimationFrame(tick);
}

function go(open: boolean) {
  opening = open;
  size.to = +open;
  angle.to = open ? 0 : TURN.to;
  dialog.classList.toggle('closing', !open);
  if (reduced) {
    size.x = red.x = +open; angle.x = 0;
    draw();
    if (!open) dialog.close();
  } else if (!frame) {
    vinyl.style.willChange = turning.style.willChange = 'transform';
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

export function openContact() {
  if (!dialog.open) { dialog.showModal(); layout(); draw(); }
  go(true);
}
cta.addEventListener('click', openContact);
label.addEventListener('click', () => go(!opening));
dialog.addEventListener('click', e => { if (e.target === dialog && opening) go(false); });
dialog.addEventListener('cancel', e => { e.preventDefault(); if (opening) go(false); });
// also when the browser closes it by itself (a second Escape): ready for the next time
dialog.addEventListener('close', () => {
  cancelAnimationFrame(frame); frame = 0; opening = false;
  for (const s of [size, red]) s.x = s.to = s.v = 0;
  angle.x = angle.to = TURN.from; angle.v = 0;
});
addEventListener('resize', () => { if (dialog.open) layout(); });
addEventListener('retype', () => layout());
// ready before the first tap: the grooves take a moment to draw
document.fonts.load('100px Anton').catch(() => {}).then(() => (window.requestIdleCallback ?? setTimeout)(layout));

const copy = $<HTMLButtonElement>('button.contact-line'), asked = copy.ariaLabel;
const say = (text: string | null) => { copy.ariaLabel = text; setLine(copy, Number(copy.dataset.px), Number(copy.dataset.r)); };
copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(lines[0].ariaLabel!); } catch { return; } // refused: the address is still in sight
  say(copy.dataset.done!);
  setTimeout(say, 1800, asked);
});
