// How a case's pieces come in: each one shows faintly on the paper and ink soaks through it until it is dry.
// Every row soaks in its own way, chosen by what it holds (wide, tall, pair, video), never the way the row above just did.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

type Media = HTMLImageElement | HTMLVideoElement;
type Paint = (ctx: CanvasRenderingContext2D, src: CanvasImageSource, w: number, h: number, t: number) => void;
const clamp = gsap.utils.clamp(0, 1);
const smooth = (x: number) => { const v = clamp(x); return v * v * (3 - 2 * v); };

// Smooth noise read from a table: a whole field has to be ready within a frame.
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
  // a broad brush going down the sheet, a little sideways; the bristles leave streaks
  brush: (W, H) => (x, y, n) => y / H + (x / W) * 0.4 + (n(x * 1.2, y * 16) - 0.5) * 0.35,
};

const GRID = 110; // points across the shorter side; the edges are soft, so a coarse grid does not show
const WET = 0.8; // how gradually the picture comes up behind the edge
const FAINT = 0.4; // how much of it already shows before the ink arrives
const ink = (kind: string, seed: number): Paint => {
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
    const soak = gsap.parseEase('sine.inOut')(t) * (1 + WET);
    for (let i = 0; i < at.length; i++) img.data[i * 4 + 3] = 255 * smooth((soak - at[i]) / WET);
    mctx.putImageData(img, 0, 0); ctx.drawImage(mask, 0, 0, w, h);
    ctx.globalCompositeOperation = 'source-in'; ctx.drawImage(src, 0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = FAINT * smooth(t / 0.6); ctx.drawImage(src, 0, 0, w, h); ctx.globalAlpha = 1;
  };
};

const SUITS: Record<string, string> = { video: 'wick', pair: 'drops', tall: 'brush', wide: 'blot' };
// The way that suits the row; when it was just used, the one that has gone longest without a turn.
const picker = () => {
  const used: string[] = [];
  let before = '';
  return (kind: string) => {
    const rested = Object.keys(SOAK).sort((a, b) => used.lastIndexOf(a) - used.lastIndexOf(b))[0];
    const name = kind === before || SUITS[kind] === used.at(-1) ? rested : SUITS[kind];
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

/** Sets the entries of `article` going as it scrolls; kill() stops them and clears up. */
export function inkReveal(article: HTMLElement) {
  const stops = new Set<() => void>();
  let dead = false;

  const play = async (fig: HTMLElement, paint: Paint, delay: number) => {
    const m = fig.querySelector<Media>('img, video')!, done = () => fig.classList.add('in');
    if (fig.getBoundingClientRect().bottom < 0) return done(); // already scrolled past
    let src: CanvasImageSource;
    try { src = await ready(m); } catch { return done(); }
    if (dead) return;
    const w = Math.min(900, Math.round(m.clientWidth * Math.min(devicePixelRatio, 2))), h = Math.round(w * m.clientHeight / m.clientWidth);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h, className: 'wet' }), ctx = c.getContext('2d')!;
    m.after(c);
    const at = { t: 0 };
    const stop = () => { tw.kill(); c.remove(); stops.delete(stop); };
    const tw = gsap.to(at, { t: 1, duration: 2.2, delay, ease: 'none',
      onUpdate: () => { ctx.clearRect(0, 0, w, h); paint(ctx, src, w, h, at.t); },
      onComplete: () => { done(); stop(); } });
    stops.add(stop);
  };

  const context = gsap.context(() => {
    article.querySelectorAll<HTMLElement>('.reveal:not(.piece)').forEach(el => ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => el.classList.add('in') }));
    const pick = picker();
    article.querySelectorAll<HTMLElement>('.row').forEach((row, i) => {
      const figs = [...row.querySelectorAll<HTMLElement>('.piece')], name = pick(shape(row));
      ScrollTrigger.create({ trigger: row, start: 'top 82%', once: true, onEnter: () => figs.forEach((fig, k) =>
        play(fig, ink(name, i * 2 + k + 1), k * 0.25)) });
    });
  }, article);
  return { kill() { dead = true; [...stops].forEach(s => s()); context.revert(); } };
}
