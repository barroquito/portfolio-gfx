// PROTOTYPE, not for main: three ways for a project's pieces to come in, picked with the switcher at the top of the page.
// Every row gets its technique from what it holds (wide, tall, pair, video), and never the one the row above just used.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

type Media = HTMLImageElement | HTMLVideoElement;
type Paint = (ctx: CanvasRenderingContext2D, src: CanvasImageSource, w: number, h: number, t: number) => void;
const RED = '#e0391f';
const clamp = gsap.utils.clamp(0, 1);
const smooth = (x: number) => { const v = clamp(x); return v * v * (3 - 2 * v); };
const settle = gsap.parseEase('power3.out');

// Smooth noise read from a table: a field of 80,000 points has to be ready within a frame.
const TABLE = Float32Array.from({ length: 4096 }, (_, i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); });
const noise = (seed: number) => {
  const at = (i: number, j: number) => TABLE[((i & 63) + (j & 63) * 64 + seed * 577) & 4095];
  const v = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * u + (c - a + (a - b - c + d) * u) * w;
  };
  return (x: number, y: number) => 0.55 * v(x, y) + 0.3 * v(x * 2.1 + 7, y * 2.1) + 0.15 * v(x * 4.3, y * 4.3 + 3); // 0..1
};

/* ---- A · Imprenta ---- (its squeegee pull is the `pull` field below) */

// The picture comes up whole and faint, its red and black plates a hair out of register, and they settle as the colour fills in.
const plates = (seed: number): Paint => {
  let red: HTMLCanvasElement, black: HTMLCanvasElement;
  const side = seed % 2 ? 1 : -1;
  const plate = (src: CanvasImageSource, w: number, h: number, tint?: string) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d')!;
    x.drawImage(src, 0, 0, w, h);
    x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; x.fillRect(0, 0, w, h);
    if (tint) { x.globalCompositeOperation = 'screen'; x.fillStyle = tint; x.fillRect(0, 0, w, h); }
    return c;
  };
  return (ctx, src, w, h, t) => {
    red ??= plate(src, w, h, RED); black ??= plate(src, w, h);
    const off = (1 - settle(t)) * w * 0.014 * side;
    ctx.globalAlpha = smooth(t / 0.5) * 0.45; ctx.drawImage(red, off, off * 0.4, w, h);
    ctx.globalAlpha = smooth((t - 0.1) / 0.5) * 0.5; ctx.drawImage(black, -off, -off * 0.4, w, h);
    ctx.globalAlpha = smooth((t - 0.2) / 0.8); ctx.drawImage(src, 0, 0, w, h);
    ctx.globalAlpha = 1;
  };
};

// A fine halftone, half inked, swells across the sheet while the full picture comes up through it.
const halftone = (seed: number): Paint => (ctx, src, w, h, t) => {
  const cell = Math.max(w, h) / 46, a = 0.38, reach = Math.hypot(w, h) / 2, sweep = (seed * 2.4) % 6.28, p = gsap.parseEase('sine.out')(t);
  ctx.fillStyle = 'rgb(0 0 0 / .5)';
  ctx.beginPath();
  for (let i = -Math.ceil(reach / cell); i <= reach / cell; i++) for (let j = -Math.ceil(reach / cell); j <= reach / cell; j++) {
    const x = w / 2 + (i * Math.cos(a) - j * Math.sin(a)) * cell, y = h / 2 + (i * Math.sin(a) + j * Math.cos(a)) * cell;
    if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue;
    const far = (((x - w / 2) * Math.cos(sweep) + (y - h / 2) * Math.sin(sweep)) / reach + 1) / 2;
    const r = clamp((p * 2.2 - far) / 1.2) * cell * 0.74;
    if (r > 0.3) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832); }
  }
  ctx.fill();
  ctx.globalCompositeOperation = 'source-in'; ctx.drawImage(src, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = smooth((t - 0.15) / 0.85); ctx.drawImage(src, 0, 0, w, h); ctx.globalAlpha = 1;
};

/* ---- B · Tinta ---- */

type Field = (x: number, y: number, n: (x: number, y: number) => number, r: (k: number) => number) => number;
// When the ink reaches each point of the piece. x and y in units of its shorter side.
const SOAK: Record<string, (W: number, H: number) => Field> = {
  blot: (W, H) => (x, y, n, r) => Math.hypot(x - W * (0.25 + 0.5 * r(1)), y - H * (0.25 + 0.5 * r(2))) + (n(x * 2.6, y * 2.6) - 0.5) * 0.7,
  drops: (W, H) => (x, y, n, r) => {
    let d = 9;
    for (let k = 0; k < 6; k++) d = Math.min(d, Math.hypot(x - W * (((k % 2) + 0.2 + 0.6 * r(k)) / 2), y - H * ((Math.floor(k / 2) + 0.2 + 0.6 * r(k + 9)) / 3)) + r(k + 20) * 0.4);
    return d + (n(x * 3.4, y * 3.4) - 0.5) * 0.3;
  },
  // drinks from the bottom edge, in fingers, like a sheet stood in ink
  wick: (W, H) => (x, y, n) => (H - y) / H + (n(x * 2.4, y * 1.3) - 0.5) * 0.55,
  // one wide pull of the squeegee, leaning a little
  pull: W => (x, y, n) => x / W + y * 0.18 + (n(1, y * 2) - 0.5) * 0.12,
  // a broad brush going down the sheet, a little sideways; the bristles leave streaks
  brush: (W, H) => (x, y, n) => y / H + (x / W) * 0.4 + (n(x * 1.2, y * 16) - 0.5) * 0.35,
};

const GRID = 220; // points across the shorter side
/** `wet` 0..1: how gradually the picture comes up behind the edge. `faint`: how much of it already shows before the ink arrives. */
const ink = (kind: string, seed: number, wet: number, faint = 0): Paint => {
  let at: Float32Array, mask: HTMLCanvasElement, mctx: CanvasRenderingContext2D, img: ImageData;
  const prepare = (w: number, h: number) => {
    const s = GRID / Math.min(w, h), gw = Math.round(w * s), gh = Math.round(h * s), n = noise(seed);
    const field = SOAK[kind](gw / GRID, gh / GRID), r = (k: number) => { const v = Math.sin(seed * 91.7 + k * 17.3) * 9999; return v - Math.floor(v); };
    at = new Float32Array(gw * gh);
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < at.length; i++) {
      const x = (i % gw) / GRID, y = Math.floor(i / gw) / GRID;
      const v = at[i] = field(x, y, n, r) + (n(x * 12, y * 12) - 0.5) * 0.07; // the edge frays
      lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
    for (let i = 0; i < at.length; i++) at[i] = (at[i] - lo) / (hi - lo);
    mask = Object.assign(document.createElement('canvas'), { width: gw, height: gh });
    mctx = mask.getContext('2d')!; img = mctx.createImageData(gw, gh);
  };
  return (ctx, src, w, h, t) => {
    if (!mask) prepare(w, h);
    const soak = gsap.parseEase('sine.inOut')(t) * (1 + wet);
    for (let i = 0; i < at.length; i++) img.data[i * 4 + 3] = 255 * smooth((soak - at[i]) / wet);
    mctx.putImageData(img, 0, 0); ctx.drawImage(mask, 0, 0, w, h);
    ctx.globalCompositeOperation = 'source-in'; ctx.drawImage(src, 0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    if (faint) { ctx.globalAlpha = faint * smooth(t / 0.6); ctx.drawImage(src, 0, 0, w, h); ctx.globalAlpha = 1; }
  };
};

/* ---- picking and playing ---- */

const PRINT: Record<string, (seed: number) => Paint> = { squeegee: seed => ink('pull', seed, 0.7), plates, halftone };
// The technique that suits the row; when that one was just used, the one that has gone longest without a turn.
const picker = (list: string[], wanted: Record<string, string>) => {
  const used: string[] = [];
  let before = '';
  return (kind: string) => {
    const rested = [...list].sort((a, b) => used.lastIndexOf(a) - used.lastIndexOf(b))[0];
    const name = kind === before || wanted[kind] === used.at(-1) ? rested : wanted[kind];
    before = kind;
    used.push(name);
    return name;
  };
};
const shape = (row: HTMLElement) => row.querySelector('video') ? 'video' : row.matches('.pair') ? 'pair' : row.matches('.solo-tall') ? 'tall' : 'wide';

const ready = async (m: Media): Promise<CanvasImageSource> => {
  if (m instanceof HTMLVideoElement && m.readyState >= 2) return m;
  const img = m instanceof HTMLVideoElement ? Object.assign(new Image(), { src: m.poster }) : m;
  img.loading = 'eager';
  await img.decode();
  return img;
};

const TECHNIQUES: Record<string, [string[], Record<string, string>]> = {
  imprenta: [['squeegee', 'plates', 'halftone'], { video: 'halftone', pair: 'plates', tall: 'plates', wide: 'squeegee' }],
  tinta: [['blot', 'drops', 'brush', 'wick'], { video: 'wick', pair: 'drops', tall: 'brush', wide: 'blot' }],
  giro: [['arc', 'sleeve', 'disc'], { video: 'fan', pair: 'fan', tall: 'sleeve', wide: 'arc' }],
};

export function enter(article: HTMLElement, mode: string) {
  const stops = new Set<() => void>();
  let dead = false;

  const play = async (fig: HTMLElement, paint: Paint, delay: number, seconds: number) => {
    const m = fig.querySelector<Media>('img, video')!, done = () => fig.classList.add('in');
    if (fig.getBoundingClientRect().bottom < 0) return done(); // already scrolled past
    let src: CanvasImageSource;
    try { src = await ready(m); } catch { return done(); }
    if (dead) return;
    const w = Math.min(900, Math.round(m.clientWidth * Math.min(devicePixelRatio, 2))), h = Math.round(w * m.clientHeight / m.clientWidth);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h, className: 'press' }), ctx = c.getContext('2d')!;
    m.after(c);
    const at = { t: 0 };
    const stop = () => { tw.kill(); c.remove(); stops.delete(stop); };
    const tw = gsap.to(at, { t: 1, duration: seconds, delay, ease: 'none',
      onUpdate: () => { ctx.clearRect(0, 0, w, h); paint(ctx, src, w, h, at.t); },
      onComplete: () => { done(); stop(); } });
    stops.add(stop);
  };

  const context = gsap.context(() => {
    article.querySelectorAll<HTMLElement>('.reveal:not(.piece)').forEach(el => ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => el.classList.add('in') }));
    const imprenta = mode === 'imprenta';
    const pick = picker(...TECHNIQUES[mode]);
    article.querySelectorAll<HTMLElement>('.row').forEach((row, i) => {
      const figs = [...row.querySelectorAll<HTMLElement>('.piece')], name = pick(shape(row));
      if (mode === 'giro') return turn(row, figs, name);
      ScrollTrigger.create({ trigger: row, start: 'top 82%', once: true, onEnter: () => figs.forEach((fig, k) =>
        play(fig, imprenta ? PRINT[name](i + k) : ink(name, i * 2 + k + 1, 0.8, 0.4), k * 0.25, imprenta ? 1.6 : 2.2)) });
    });
  }, article);
  return { kill() { dead = true; [...stops].forEach(s => s()); context.revert(); } };
}

/* ---- C · Giro ---- tied to the scroll: it moves at the reader's pace and plays backwards on the way up. */
const REST = { xPercent: 0, yPercent: 0, rotation: 0 };
function turn(row: HTMLElement, figs: HTMLElement[], name: string) {
  const tl = gsap.timeline({ defaults: { ease: 'sine.out', duration: 1 }, scrollTrigger: { trigger: row, start: 'top 92%', end: 'top 35%', scrub: 1.2 } });
  const frames = figs.map(f => f.querySelector('.frame')!), media = figs.map(f => f.querySelector('img, video')!), captions = figs.map(f => f.querySelector('figcaption')!);
  figs.forEach(f => f.classList.add('in'));
  if (name === 'fan' && figs.length > 1) { // two sleeves leave the same pile
    tl.fromTo(figs[0], { xPercent: 9, yPercent: 3, rotation: 2 }, REST, 0).fromTo(figs[1], { xPercent: -9, yPercent: 6, rotation: -2.5 }, REST, 0);
  } else if (name === 'arc') { // swings round the platter, off to the right of the column
    tl.fromTo(figs, { rotation: -4, transformOrigin: '165% 30%' }, { ...REST, transformOrigin: '165% 30%' }, 0);
  } else if (name === 'sleeve') { // slides out of its sleeve
    tl.fromTo(frames, { xPercent: 7, rotation: 1 }, REST, 0).fromTo(media, { '--mx': '-14%', '--mr': '0deg' }, { '--mx': '0%', '--mr': '0deg' }, 0);
  } else { // a record that opens into the picture; the media turns through --mr: a GSAP transform would swallow the drift in stage.css
    tl.fromTo(frames, { clipPath: 'inset(5% 5% 5% 5% round 45%)' }, { clipPath: 'inset(0% 0% 0% 0% round 0%)' }, 0)
      .fromTo(media, { '--mr': '-4deg' }, { '--mr': '0deg' }, 0);
  }
  tl.fromTo(frames, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0).fromTo(captions, { opacity: 0 }, { opacity: 0.7, duration: 0.25 }, 0.75);
}

/* ---- the switcher ---- */
export function switcher(remount: () => void) {
  const bar = document.querySelector<HTMLElement>('.probador')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) document.body.dataset.entradas = 'actual';
  const buttons = [...bar.querySelectorAll<HTMLButtonElement>('[data-modo]')];
  bar.addEventListener('click', e => {
    const b = (e.target as Element).closest('button');
    if (!b) return;
    if (b.dataset.modo && !still) { document.body.dataset.entradas = b.dataset.modo; buttons.forEach(x => x.setAttribute('aria-pressed', String(x === b))); }
    remount();
  });
}
