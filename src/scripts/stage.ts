// Home controller: turntable scene + case panel revealed by scroll. One page, no navigation.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createTurntableScene, NEEDLE, type PageMotion, type TurntableScene } from './turntable-scene';
import { lenis } from './smooth-scroll';
import { inkReveal } from './ink-reveal';
import { finish, progress } from './loader';
import { openContact } from './contact';
import { groove } from './groove';
import './enlarge';

gsap.registerPlugin(ScrollTrigger);
history.scrollRestoration = 'manual'; // Back and Forward open a record from the top too
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const body = document.body;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const cases = [...document.querySelectorAll<HTMLElement>('.case')]; // 0 = JP-000
const shelf = [...document.querySelectorAll<HTMLButtonElement>('.shelf [data-open]')];
const back = $<HTMLButtonElement>('.back');
const tag = $('.tag');
const stage = $('#stage');
const lang = $<HTMLAnchorElement>('.lang');
const lag = reduced ? 0 : 0.35;
const tagX = gsap.quickTo(tag, 'x', { duration: lag, ease: 'power3' });
const tagY = gsap.quickTo(tag, 'y', { duration: lag, ease: 'power3' });
// nothing behind the loading screen should take focus
document.querySelectorAll('.bar, .sig, .shelf, .contact-cta').forEach(el => el.setAttribute('inert', ''));

let scene: TurntableScene | null = null;
let triggers: { kill(): void }[] = [];
let glitchAt = 0;
let introDone: Promise<unknown> = Promise.resolve();

// Rare, short printing fault: the red plate slips, then settles back into register.
function glitch(el: Element) {
  const now = performance.now();
  if (reduced || now - glitchAt < 2500) return;
  glitchAt = now;
  el.classList.add('glitch');
  setTimeout(() => el.classList.remove('glitch'), 140);
}

function mountCase(article: HTMLElement) {
  triggers.forEach(t => t.kill());
  triggers = [];
  if (reduced) article.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
  else triggers.push(inkReveal(article));
  // pieces drift inside their frame while scrolling (--py sits on the figure, so the canvas of ink-reveal.ts drifts with the media);
  // a short drift that trails the scroll by a second reads as weight, not as a jolt
  if (!reduced) article.querySelectorAll<HTMLElement>('.piece').forEach(fig => {
    const tw = gsap.fromTo(fig, { '--py': '-3.5%' }, { '--py': '3.5%', ease: 'none',
      scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: 1 } });
    triggers.push(tw.scrollTrigger!);
  });
  // video plays only on screen
  article.querySelectorAll('video').forEach(v => triggers.push(ScrollTrigger.create({
    trigger: v, start: 'top bottom', end: 'bottom top',
    onToggle: s => (s.isActive && !reduced ? v.play().catch(() => {}) : v.pause()),
  })));
  // fast scrolling can trip a print-fault glitch on the heading
  triggers.push(ScrollTrigger.create({
    trigger: article, start: 'top top', end: 'bottom bottom',
    onUpdate: s => {
      if (Math.abs(s.getVelocity()) > 2200) glitch(article.querySelector('h2')!);
    },
  }));
}

// Navigation: buttons and URL follow the latest request at once; text and scene move together on one timeline,
// one step at a time, so a fast double click or Escape mid-animation can never leave panel and platter out of step.
let want = -2; // latest request: -2 collection, -1 About me, 0..4 sleeves
let synced = -2; // what page and scene last finished showing
let pumping = false;
let failed = false; // no WebGL: the text moves on its own
let entering: gsap.core.Timeline | null = null;
let lastY = 0;

async function pump() {
  if (pumping || !(scene || failed)) return;
  pumping = true;
  try {
    await introDone;
    while (synced !== want) {
      const goal = want;
      const page = pageMotion(goal);
      entering = page.in;
      if (!scene) {
        const t = gsap.timeline().add(page.out).add(page.in);
        if (reduced) t.progress(1);
        await t;
      } else if (goal === -2) await scene.close(page); else await scene.select(goal, page);
      synced = entering ? goal : NaN; // cancelled on the way: its text never came in
    }
  } finally { pumping = false; letScroll(); }
}

// The squeegee: ink is pulled off, and laid on, from left to right. Percentages leave room for accents and overhang.
const WIPE = { hidden: 'inset(-10% 105% -10% 0%)', shown: 'inset(-10% -5% -10% 0%)', gone: 'inset(-10% -5% -10% 105%)' };

function pageMotion(goal: number): PageMotion {
  const next = cases[goal + 1] as HTMLElement | undefined;
  const leaving = cases.find(c => !c.hidden);
  const out = gsap.timeline();
  const enter = gsap.timeline();
  // block by block: a clip on the whole article would isolate it and break the difference blending
  const blocks = leaving ? [...leaving.querySelectorAll('.case-head, .copy, .chapter-title, .chapter-text, .frame, figcaption, .end, .next-text')]
    .filter(el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }) : [];
  if (blocks.length) out.fromTo(blocks, { clipPath: WIPE.shown }, { clipPath: WIPE.gone, duration: 0.3, ease: 'power2.inOut' });
  const sleeve = leaving?.querySelector('.next-disc');
  if (sleeve) out.to(sleeve, { opacity: 0, duration: 0.3, ease: 'power2.inOut', clearProps: 'opacity' }, 0);
  out.add(() => { swap(goal); blocks.forEach(el => ((el as HTMLElement).style.clipPath = '')); });
  if (next) {
    const h2 = next.querySelector('h2')!;
    const head = [next.querySelector('.code'), h2, next.querySelector('.meta')];
    out.add(() => { gsap.set(head, { clipPath: WIPE.hidden }); h2.classList.add('glitch'); });
    enter.add(toTop, 0); // whatever was still scrolling while the records changed
    enter.to(head, { clipPath: WIPE.shown, duration: 0.5, stagger: 0.06, ease: 'power3.inOut', clearProps: 'clipPath' }, 0);
    enter.add(letScroll, 0.5);
    enter.add(() => h2.classList.remove('glitch'), NEEDLE); // the needle lands: the title settles into register
    enter.add(() => mountCase(next), NEEDLE - 0.2);
  }
  return { out, in: enter };
}

function toTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true }); else scrollTo(0, 0);
  lastY = 0; // the jump is not a push on the platter
}

/** Shows the DOM of `target` (-2 = the collection). */
function swap(target: number) {
  const from = cases.findIndex(c => !c.hidden);
  triggers.forEach(t => t.kill());
  triggers = [];
  cases.forEach((c, i) => (c.hidden = i !== target + 1));
  toTop();
  body.dataset.state = target === -2 ? 'home' : 'case';
  if (target === -2) return shelf[from]?.focus({ preventScroll: true }); // back to the button that opened it
  const article = cases[target + 1];
  article.querySelectorAll('.reveal.in').forEach(el => el.classList.remove('in'));
  article.querySelector('.next')?.classList.remove('pulled');
  article.querySelector<HTMLElement>('.next')?.style.removeProperty('--out');
  article.focus({ preventScroll: true });
}

const hashOf = (i: number) => (i === -2 ? location.pathname + location.search : `#JP-00${i + 1}`);
// null = a hash that is not ours (#main from the skip link, anything typed by hand)
const fromHash = (): number | null => (location.hash ? (location.hash.match(/^#JP-00([0-5])$/) ? Number(location.hash[6]) - 1 : null) : -2);

// A wheel or trackpad still turning when the record changes must not scroll the new one: the page holds until it goes quiet.
let wheelAt = 0, wheelGap = 0, holding = 0;
addEventListener('wheel', () => { const now = performance.now(); wheelGap = now - wheelAt; wheelAt = now; }, { passive: true, capture: true });
function holdScroll() { clearTimeout(holding); holding = 0; lenis?.stop(); }
function letScroll() {
  clearTimeout(holding);
  if (performance.now() - wheelAt < 150) holding = window.setTimeout(letScroll, 60); else lenis?.start();
}

function go(target: number, push = true) {
  if (target === want) return;
  want = target;
  holdScroll();
  if (push) history.pushState(null, '', hashOf(target));
  tag.classList.remove('on');
  shelf.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.open) === target)));
  back.hidden = target === -2;
  groove(target === -2 ? -1 : target + 1);
  lang.hash = target === -2 ? '' : hashOf(target); // the other language opens the same record
  if (pumping) { entering?.pause(); entering = null; scene?.hurry(); } // paused, not killed: removing it could leave its parent past the end, never completing
  pump();
}

shelf.forEach(b => b.addEventListener('click', () => go(Number(b.dataset.open))));
document.querySelectorAll<HTMLButtonElement>('.next').forEach(b => {
  b.addEventListener('click', () => go(Number(b.dataset.next)));
  new IntersectionObserver(([e]) => b.classList.toggle('seen', e.isIntersecting), { threshold: 0.6 }).observe(b.querySelector('.next-disc')!); // the vinyl peeks out
});
// Past the last piece the next sleeve stays put and the scroll pulls its vinyl out; once it is out, that record goes on.
// Without motion there is only the button.
if (!reduced) {
  body.classList.add('pull');
  const vinyl = { out: 0 };
  let at: HTMLButtonElement | null = null; // the sleeve being pulled
  let since = 0;
  let owed = false; // the page flew here in one flick: it takes one more push to go on
  const turn = () => {
    if (!at) return;
    at.style.setProperty('--out', String(vinyl.out));
    if (vinyl.out < 0.995 || owed || synced !== want || document.querySelector('dialog[open]')) return;
    const b = at;
    at = null;
    go(Number(b.dataset.next));
  };
  addEventListener('scroll', () => {
    const b = document.querySelector<HTMLButtonElement>('.case:not([hidden]) .next');
    if (!b || synced !== want) return;
    const r = b.getBoundingClientRect(), top = parseFloat(getComputedStyle(b.firstElementChild!).top);
    const p = gsap.utils.clamp(0, 1, (top - r.top) / (r.height - innerHeight + top));
    if (!p && !vinyl.out) { at = null; return; }
    if (at !== b) { at = b; since = performance.now(); vinyl.out = 0; owed = false; }
    if (p > 0.98 && performance.now() - since < 700) owed = true;
    else if (p < 0.9) owed = false;
    b.classList.toggle('pulled', p > 0);
    gsap.to(vinyl, { out: p > 0.98 ? 1 : p, duration: 0.45, ease: 'power2.out', overwrite: true, onUpdate: turn });
  }, { passive: true });
  const push = () => { if (owed && performance.now() - since > 900) { owed = false; turn(); } };
  let finger = 0;
  addEventListener('wheel', e => { if (e.deltaY > 0 && wheelGap > 200) push(); }, { passive: true });
  addEventListener('touchstart', e => { finger = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', e => { if (finger - e.touches[0].clientY > 12) push(); }, { passive: true });
  addEventListener('keydown', e => { if (['ArrowDown', 'PageDown', 'End', ' '].includes(e.key)) push(); });
}
back.addEventListener('click', () => go(-2));
addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) go(-2); }); // Escape first closes the contact
addEventListener('popstate', () => { const t = fromHash(); if (t !== null) go(t, false); });
cases.forEach(c => (c.tabIndex = -1));

const making = createTurntableScene(stage, progress);
try {
  const stalled = new Promise<never>((_, reject) => setTimeout(reject, 25000, new Error('the 3D scene took too long')));
  const made = await Promise.race([making, stalled]);
  await finish();
  scene = made;
  const sc = scene;
  body.classList.add('loaded', 'ready');
  document.querySelectorAll('[inert]').forEach(el => el.removeAttribute('inert'));
  introDone = sc.intro((fromHash() ?? -2) !== -2);
  stage.addEventListener('pointermove', e => {
    if (body.dataset.state !== 'home') return;
    const i = sc.pick(e.clientX, e.clientY);
    sc.hover(i);
    stage.style.cursor = i === null ? '' : 'pointer';
    tag.textContent = i === null ? '' : shelf[i + 1].textContent;
    if (i !== null && !tag.classList.contains('on')) gsap.set(tag, { x: e.clientX + 14, y: e.clientY + 14 }); // appear at the cursor, then trail it
    tagX(e.clientX + 14); tagY(e.clientY + 14);
    tag.classList.toggle('on', i !== null);
    sc.wake(i === null && sc.onDeck(e.clientX, e.clientY));
  });
  stage.addEventListener('pointerleave', () => { tag.classList.remove('on'); sc.wake(false); });
  // the shelf buttons pull their sleeve out, same as hovering it in the scene
  shelf.forEach(b => {
    const i = Number(b.dataset.open);
    if (i < 0) return;
    b.addEventListener('pointerenter', () => body.dataset.state === 'home' && sc.hover(i));
    b.addEventListener('pointerleave', () => sc.hover(null));
    b.addEventListener('focus', () => body.dataset.state === 'home' && sc.hover(i));
    b.addEventListener('blur', () => sc.hover(null));
  });
  stage.addEventListener('click', e => {
    const i = sc.pick(e.clientX, e.clientY);
    if (i !== null) { if (body.dataset.state === 'home') go(i); return; }
    const at = sc.pickChassis(e.clientX, e.clientY); // easter egg: a new print soaks into the chassis, nothing on the page points to it
    if (at) sc.nextFinish(at);
  });
  addEventListener('scroll', () => {
    sc.scroll((scrollY - lastY) / innerHeight); lastY = scrollY;
    const reading = scrollY > 8;
    if (reading !== body.classList.contains('reading')) { body.classList.toggle('reading', reading); sc.corner(reading); }
  }, { passive: true });
} catch (err) {
  console.warn('WebGL unavailable, using the record list instead', err);
  failed = true;
  making.then(late => late.dispose(), () => {}); // still loading: not wanted any more
  await finish();
  body.classList.add('no-gl', 'ready', 'loaded');
  document.querySelectorAll('[inert]').forEach(el => el.removeAttribute('inert'));
}

const first = fromHash();
if (first !== null && first !== -2) go(first, false);
pump(); // anything asked for while the scene was loading
if (location.hash === '#contacto') openContact(); // "Let's talk" on the project pages

// PROTOTIPO: selector de propuestas tipográficas
const TYPES = ['Actual', 'Cartel', 'Hi-fi', 'Setentera', 'Silencio', 'Fotocopia'];
document.body.insertAdjacentHTML('beforeend', `<div class="pv" role="group" aria-label="Propuestas tipográficas"><p aria-live="polite"></p><div>${TYPES.map((n, i) => `<button aria-label="${n}">${i || 'Actual'}</button>`).join('')}</div></div>`);
const pick = async (v: number) => {
  body.dataset.v = String(v);
  document.querySelectorAll('.pv button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === v)));
  document.querySelector('.pv p')!.textContent = v ? `${v}. ${TYPES[v]}` : 'Como está ahora';
  await document.fonts.load(`100px ${getComputedStyle(body).getPropertyValue('--display')}`).catch(() => {});
  await document.fonts.ready;
  dispatchEvent(new Event('retype')); dispatchEvent(new Event('resize'));
};
document.querySelectorAll<HTMLButtonElement>('.pv button').forEach((b, i) => (b.onclick = () => pick(i)));
pick(1);
