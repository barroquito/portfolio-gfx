// The light table: a piece grows from its place on the page onto black. Tap or pinch to get closer, drag to move,
// arrows or swipe for the record's other pieces. Markup in Stage.astro (.big), styles in stage.css.
import { gsap } from 'gsap';
import { lenis } from './smooth-scroll';

const T = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1; // every duration is multiplied by it
const NEAR = 2.4, NEAREST = 4;
const big = document.querySelector<HTMLDialogElement>('.big')!;
const $ = <E extends HTMLElement>(s: string) => big.querySelector<E>(s)!;
const table = $('.big-table'), view = $('.big-view'), img = $<HTMLImageElement>('.big-view img');
const caption = $('.big-cap span'), count = $('.big-cap b'), around = [...big.querySelectorAll<HTMLElement>('.big-cap, button')];

let set: HTMLElement[] = []; // the pieces of the open record
let at = 0;
let busy = false;
let box = { x: 0, y: 0, w: 0, h: 0 }; // the piece on the table before getting closer
let pos = { x: 0, y: 0, scale: 1 };

const thumb = () => set[at].querySelector('img')!;

function move(to: typeof pos, duration: number) {
  const scale = gsap.utils.clamp(1, NEAREST, to.scale);
  pos = { scale, x: gsap.utils.clamp(box.w * (1 - scale), 0, to.x), y: gsap.utils.clamp(box.h * (1 - scale), 0, to.y) };
  big.classList.toggle('near', scale > 1.02);
  gsap.to(img, { ...pos, duration: duration * T, ease: 'power3.out', overwrite: true });
}
/** Changes the scale and keeps what is under (x, y) in place. */
function approach(x: number, y: number, scale: number, duration: number, from = pos) {
  const k = gsap.utils.clamp(1, NEAREST, scale) / from.scale;
  move({ scale, x: x - box.x - (x - box.x - from.x) * k, y: y - box.y - (y - box.y - from.y) * k }, duration);
}

function lay() {
  const t = thumb(), upright = innerWidth < 861 && innerWidth < innerHeight; // arrows below the piece, not beside it
  const ratio = t.naturalWidth / t.naturalHeight || t.offsetWidth / t.offsetHeight;
  const w = Math.min(innerWidth - (upright ? 24 : 200), (innerHeight - (upright ? 170 : innerHeight < 500 ? 84 : 130)) * ratio, Math.max(t.naturalWidth * 1.4, t.offsetWidth)); // a small file is not blown up past 1.4
  box = { w, h: w / ratio, x: (innerWidth - w) / 2, y: (innerHeight - w / ratio) / 2 - 12 };
  Object.assign(img.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
  pos = { x: 0, y: 0, scale: 1 };
  gsap.set(img, { ...pos, clipPath: 'none' });
  big.classList.remove('near');
}
function show() {
  img.src = thumb().currentSrc || thumb().src;
  img.alt = thumb().alt;
  caption.textContent = set[at].querySelector('figcaption')!.textContent;
  count.textContent = `${at + 1} / ${set.length}`;
  lay();
}
/** The piece where it sits on the page, cut to its frame, as a transform of the one on the table. */
function onPage() {
  const a = thumb().getBoundingClientRect(), f = thumb().parentElement!.getBoundingClientRect(), scale = a.width / box.w;
  const cut = (n: number) => `${Math.max(0, n / scale)}px`;
  return { x: a.left - box.x, y: a.top - box.y, scale, clipPath: `inset(${cut(f.top - a.top)} ${cut(a.right - f.right)} ${cut(a.bottom - f.bottom)} ${cut(f.left - a.left)})` };
}

function open(piece: HTMLElement) {
  if (busy) return;
  set = [...piece.closest('.case')!.querySelectorAll<HTMLElement>('.piece:has(img)')];
  at = set.indexOf(piece);
  busy = true;
  lenis?.stop();
  big.showModal();
  show();
  thumb().style.visibility = 'hidden';
  gsap.fromTo(table, { opacity: 0 }, { opacity: 1, duration: 0.45 * T, ease: 'power2.out', overwrite: true });
  gsap.fromTo(around, { opacity: 0 }, { opacity: 1, duration: 0.3 * T, delay: 0.35 * T, overwrite: true });
  gsap.fromTo(img, onPage(), { ...pos, clipPath: 'inset(0px 0px 0px 0px)', duration: 0.7 * T, ease: 'power3.inOut', onComplete: () => { busy = false; } });
}
function close() {
  if (busy) return;
  busy = true;
  const r = thumb().getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) { // another piece by now: the page goes to it, so it has somewhere to return to
    const y = scrollY + r.top - (innerHeight - r.height) / 2;
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y);
    set[at].classList.add('in');
  }
  thumb().style.visibility = 'hidden';
  gsap.to(around, { opacity: 0, duration: 0.2 * T, overwrite: true });
  gsap.to(table, { opacity: 0, duration: 0.5 * T, delay: 0.15 * T });
  gsap.fromTo(img, { clipPath: 'inset(0px 0px 0px 0px)' }, { ...onPage(), duration: 0.6 * T, ease: 'power3.inOut', overwrite: true, onComplete: () => big.close() });
}
// also reached without close(): a second Escape in a row, or Back
big.addEventListener('close', () => {
  gsap.killTweensOf([img, table, ...around]);
  thumb().style.visibility = '';
  busy = false;
  touches.clear();
  lenis?.start();
  set[at].querySelector<HTMLElement>('.frame')!.focus({ preventScroll: true });
});
addEventListener('popstate', () => big.open && big.close());

function step(d: number) {
  if (busy) return;
  busy = true;
  gsap.to(img, { opacity: 0, x: `-=${24 * d}`, duration: 0.22 * T, ease: 'power2.in', overwrite: true, onComplete: () => {
    thumb().style.visibility = '';
    at = (at + d + set.length) % set.length;
    thumb().loading = 'eager';
    const enter = () => {
      if (!big.open) return;
      show();
      gsap.fromTo(img, { opacity: 0, x: 24 * d }, { opacity: 1, x: 0, duration: 0.35 * T, ease: 'power2.out', onComplete: () => { busy = false; } });
    };
    thumb().decode().then(enter, enter);
  } });
}

const touches = new Map<number, { x: number; y: number }>();
let start = { x: 0, y: 0, gap: 0, pos };
let travel = 0; // px since the first finger went down; Infinity once there were two
const middle = () => { const p = [...touches.values()]; return { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length, gap: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 }; };
const grab = () => { start = { ...middle(), pos: { ...pos } }; };
view.addEventListener('pointerdown', e => {
  if (e.button || busy) return;
  travel = touches.size ? Infinity : 0;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  view.setPointerCapture(e.pointerId);
  grab();
});
view.addEventListener('pointermove', e => {
  if (!touches.has(e.pointerId) || busy) return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const now = middle();
  travel = Math.max(travel, Math.hypot(now.x - start.x, now.y - start.y));
  const moved = { ...start.pos, x: start.pos.x + now.x - start.x, y: start.pos.y + now.y - start.y };
  if (start.gap) approach(now.x, now.y, start.pos.scale * now.gap / start.gap, 0.15, moved);
  else if (pos.scale > 1 && travel > 6) move(moved, 0.25);
});
const release = (e: PointerEvent) => {
  if (!touches.delete(e.pointerId)) return;
  if (touches.size) return grab(); // one finger stays down after a pinch
  if (busy || e.type === 'pointercancel') return;
  const dx = e.clientX - start.x, r = img.getBoundingClientRect();
  if (travel > 6) { if (travel < Infinity && pos.scale === 1 && Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); }
  else if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  else approach(e.clientX, e.clientY, pos.scale > 1 ? 1 : NEAR, 0.5);
};
view.addEventListener('pointerup', release);
view.addEventListener('pointercancel', release);

$('.big-x').addEventListener('click', close);
$('.big-prev').addEventListener('click', () => step(-1));
$('.big-nxt').addEventListener('click', () => step(1));
big.addEventListener('cancel', e => { e.preventDefault(); close(); });
big.addEventListener('keydown', e => {
  const [dx, dy] = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key] ?? [0, 0];
  if (busy) return;
  if (dx || dy) {
    e.preventDefault();
    if (pos.scale > 1) move({ ...pos, x: pos.x - dx * 90, y: pos.y - dy * 90 }, 0.3); else if (dx) step(dx);
  } else if (e.key === '+' || e.key === '-') approach(innerWidth / 2, innerHeight / 2, e.key === '+' ? NEAR : 1, 0.5);
});
addEventListener('resize', () => { if (big.open && !busy) lay(); });

document.querySelectorAll<HTMLElement>('.piece:has(img)').forEach(piece => {
  const frame = piece.querySelector<HTMLElement>('.frame')!;
  frame.addEventListener('click', () => open(piece));
  frame.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(piece); } });
});
