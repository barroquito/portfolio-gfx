// PROTOTYPE, not for main: three ways for a project's pieces to come in, picked with the switcher at the top of the page.
// Every row gets its technique from what it holds (wide, tall, pair, video), and never the one the row above just used.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

type Media = HTMLImageElement | HTMLVideoElement;
type Paint = (ctx: CanvasRenderingContext2D, src: CanvasImageSource, w: number, h: number, t: number) => void;
const RED = '#e0391f';
const clamp = gsap.utils.clamp(0, 1);
const smooth = (x: number) => { const v = clamp(x); return v * v * (3 - 2 * v); };
const pull = gsap.parseEase('power2.inOut');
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

/* ---- A · Imprenta ---- */

// The squeegee drags red ink across and leaves the picture behind it. The edge leans and wavers like a hand pull.
const squeegee = (seed: number): Paint => {
  const n = noise(seed), flip = seed % 2;
  return (ctx, src, w, h, t) => {
    const edge = (p: number) => {
      ctx.beginPath(); ctx.moveTo(-w, 0);
      for (let i = 0; i <= 40; i++) {
        const y = i / 40;
        ctx.lineTo(p * w * 1.5 - w * 0.25 + (y - 0.5) * w * 0.2 + (n(y * 3, 1) - 0.5) * w * 0.08, y * h);
      }
      ctx.lineTo(-w, h); ctx.closePath();
    };
    ctx.save();
    if (flip) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    edge(pull(clamp(t * 1.07))); ctx.fillStyle = RED; ctx.fill();
    edge(pull(clamp(t * 1.07 - 0.07))); ctx.clip();
    if (flip) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(src, 0, 0, w, h);
    ctx.restore();
  };
};

// Two plates, red then black, come in from opposite ends out of register, and slide into place as the colour arrives.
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
    const off = (1 - settle(clamp((t - 0.35) / 0.6))) * w * 0.045 * side;
    const pass = (c: CanvasImageSource, p: number, dx: number, fromTop: boolean) => {
      const y = pull(clamp(p)) * h;
      ctx.save(); ctx.beginPath(); ctx.rect(0, fromTop ? 0 : h - y, w, y); ctx.clip(); ctx.drawImage(c, dx, dx * 0.4, w, h); ctx.restore();
    };
    pass(red, t / 0.42, off, true);
    ctx.globalCompositeOperation = 'multiply';
    pass(black, (t - 0.22) / 0.42, -off, false);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = smooth((t - 0.5) / 0.45); ctx.drawImage(src, 0, 0, w, h); ctx.globalAlpha = 1;
  };
};

// Halftone: dots swell until they touch. Red dots run a little ahead.
const halftone = (seed: number): Paint => (ctx, src, w, h, t) => {
  const cell = Math.max(w, h) / 30, a = 0.38, reach = Math.hypot(w, h) / 2, sweep = (seed * 2.4) % 6.28;
  const dots = (p: number) => {
    ctx.beginPath();
    for (let i = -Math.ceil(reach / cell); i <= reach / cell; i++) for (let j = -Math.ceil(reach / cell); j <= reach / cell; j++) {
      const x = w / 2 + (i * Math.cos(a) - j * Math.sin(a)) * cell, y = h / 2 + (i * Math.sin(a) + j * Math.cos(a)) * cell;
      if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue;
      const far = (((x - w / 2) * Math.cos(sweep) + (y - h / 2) * Math.sin(sweep)) / reach + 1) / 2;
      const r = clamp((p * 1.7 - far) / 0.7) * cell * 0.74;
      if (r > 0.3) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832); }
    }
    ctx.fill();
  };
  ctx.fillStyle = RED; dots(clamp(t * 1.12 - 0.12));
  ctx.globalCompositeOperation = 'source-in'; ctx.drawImage(src, 0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-over'; dots(clamp(t * 1.12));
  ctx.globalCompositeOperation = 'source-over';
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
  // one loaded brush, back and forth
  brush: (W, H) => (x, y, n) => {
    const at = clamp((y + (n(x * 1.5, y) - 0.5) * 0.12) / H) * 3.999, k = Math.floor(at), along = k % 2 ? 1 - x / W : x / W;
    return (k + along) / 4 + (n(x * 1.5, y * 26) - 0.5) * 0.14;
  },
};

const GRID = 220; // points across the shorter side
const ink = (kind: string, seed: number): Paint => {
  let at: Float32Array, mask: HTMLCanvasElement, mctx: CanvasRenderingContext2D, img: ImageData;
  const prepare = (w: number, h: number) => {
    const s = GRID / Math.min(w, h), gw = Math.round(w * s), gh = Math.round(h * s), n = noise(seed);
    const field = SOAK[kind](gw / GRID, gh / GRID), r = (k: number) => { const v = Math.sin(seed * 91.7 + k * 17.3) * 9999; return v - Math.floor(v); };
    at = new Float32Array(gw * gh);
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < at.length; i++) {
      const x = (i % gw) / GRID, y = Math.floor(i / gw) / GRID;
      const v = at[i] = field(x, y, n, r) + (n(x * 15, y * 15) - 0.5) * 0.12; // the edge frays
      lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
    for (let i = 0; i < at.length; i++) at[i] = (at[i] - lo) / (hi - lo);
    mask = Object.assign(document.createElement('canvas'), { width: gw, height: gh });
    mctx = mask.getContext('2d')!; img = mctx.createImageData(gw, gh);
    img.data.fill(0); for (let i = 0; i < at.length; i++) { img.data[i * 4] = 224; img.data[i * 4 + 1] = 57; img.data[i * 4 + 2] = 31; }
  };
  return (ctx, src, w, h, t) => {
    if (!mask) prepare(w, h);
    const lay = (p: number, soft: number) => {
      const soak = p * (1 + soft);
      for (let i = 0; i < at.length; i++) img.data[i * 4 + 3] = 255 * clamp((soak - at[i]) / soft);
      mctx.putImageData(img, 0, 0); ctx.drawImage(mask, 0, 0, w, h);
    };
    const p = gsap.parseEase('sine.inOut')(t);
    lay(clamp(p * 1.05 - 0.05), 0.03);
    ctx.globalCompositeOperation = 'source-in'; ctx.drawImage(src, 0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-over'; lay(clamp(p * 1.05), 0.045);
    ctx.globalCompositeOperation = 'source-over';
  };
};

/* ---- picking and playing ---- */

const PRINT = { squeegee, plates, halftone } as const;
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
        play(fig, imprenta ? PRINT[name as keyof typeof PRINT](i + k) : ink(name, i * 2 + k + 1), k * 0.16, imprenta ? 1.25 : 1.7)) });
    });
  }, article);
  return { kill() { dead = true; [...stops].forEach(s => s()); context.revert(); } };
}

/* ---- C · Giro ---- tied to the scroll: it moves at the reader's pace and plays backwards on the way up. */
const REST = { xPercent: 0, yPercent: 0, rotation: 0 };
function turn(row: HTMLElement, figs: HTMLElement[], name: string) {
  const tl = gsap.timeline({ defaults: { ease: 'sine.out', duration: 1 }, scrollTrigger: { trigger: row, start: 'top 88%', end: 'top 28%', scrub: 0.7 } });
  const frames = figs.map(f => f.querySelector('.frame')!), media = figs.map(f => f.querySelector('img, video')!), captions = figs.map(f => f.querySelector('figcaption')!);
  figs.forEach(f => f.classList.add('in'));
  if (name === 'fan' && figs.length > 1) { // two sleeves leave the same pile
    tl.fromTo(figs[0], { xPercent: 52, yPercent: 14, rotation: 9 }, REST, 0).fromTo(figs[1], { xPercent: -52, yPercent: 26, rotation: -13 }, REST, 0);
  } else if (name === 'arc') { // swings round the platter, off to the right of the column
    tl.fromTo(figs, { rotation: -20, transformOrigin: '165% 30%' }, { ...REST, transformOrigin: '165% 30%' }, 0);
  } else if (name === 'sleeve') { // slides out of its sleeve
    tl.fromTo(frames, { xPercent: 70, rotation: 7 }, REST, 0).fromTo(media, { '--mx': '-88%', '--mr': '-10deg' }, { '--mx': '0%', '--mr': '0deg' }, 0);
  } else { // a record that opens into the picture
    frames.forEach((f, i) => {
      const { clientWidth: w, clientHeight: h } = f as HTMLElement, r = Math.min(w, h) / 2; // the media turns through --mr: a GSAP transform would swallow the drift in stage.css
      tl.fromTo(f, { clipPath: `circle(${r * 0.35}px at 50% 50%)` }, { clipPath: `circle(${r * 0.96}px at 50% 50%)`, duration: 0.55 }, 0)
        .to(f, { clipPath: `circle(${Math.hypot(w, h) / 2 + 2}px at 50% 50%)`, duration: 0.45, ease: 'power1.in' }, 0.55)
        .fromTo(media[i], { '--mr': '-150deg' }, { '--mr': '0deg', duration: 0.6 }, 0)
        .set(f, { clipPath: 'none' }, 1);
    });
  }
  tl.fromTo(captions, { opacity: 0 }, { opacity: 0.7, duration: 0.25 }, 0.75);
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
