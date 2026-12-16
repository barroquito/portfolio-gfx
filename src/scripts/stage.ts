// Home controller: turntable scene + case panel revealed by scroll. One page, no navigation.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createTurntableScene, type TurntableScene } from './turntable-scene';
import { lenis } from './smooth-scroll';

gsap.registerPlugin(ScrollTrigger);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const body = document.body;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const cases = [...document.querySelectorAll<HTMLElement>('.case')]; // 0 = JP-000
const shelf = [...document.querySelectorAll<HTMLButtonElement>('.shelf [data-open]')];
const back = $<HTMLButtonElement>('.back');
const tag = $('.tag');
const stage = $('#stage');
const lag = reduced ? 0 : 0.35;
const tagX = gsap.quickTo(tag, 'x', { duration: lag, ease: 'power3' });
const tagY = gsap.quickTo(tag, 'y', { duration: lag, ease: 'power3' });
// nothing behind the loading screen should take focus
document.querySelectorAll('.bar, .sig, .shelf, .contact-cta').forEach(el => el.setAttribute('inert', ''));

let scene: TurntableScene | null = null;
let triggers: ScrollTrigger[] = [];
let glitchAt = 0;
let introDone: Promise<unknown> = Promise.resolve();

// Rare, short printing fault on the heading: red plate slips for 140 ms.
function glitch(el: Element, force = false) {
  const now = performance.now();
  if (reduced || (!force && now - glitchAt < 2500)) return;
  glitchAt = now;
  el.classList.add('glitch');
  setTimeout(() => el.classList.remove('glitch'), 140);
}

function mountCase(article: HTMLElement) {
  triggers.forEach(t => t.kill());
  triggers = [];
  article.querySelectorAll<HTMLElement>('.reveal').forEach(el => {
    if (reduced) return el.classList.add('in');
    triggers.push(ScrollTrigger.create({
      trigger: el, start: 'top 88%', once: true,
      onEnter: () => { el.classList.add('in'); if (el.matches('.chapter-title, .piece')) glitch(el); },
    }));
  });
  // pieces drift inside their frame while scrolling (individual translate/scale props, so it never fights the reveal transform);
  // a short drift that trails the scroll by a second reads as weight, not as a jolt
  if (!reduced) article.querySelectorAll<HTMLElement>('.piece').forEach(fig => {
    const m = fig.querySelector('img, video');
    if (!m) return;
    const tw = gsap.fromTo(m, { '--py': '-3.5%' }, { '--py': '3.5%', ease: 'none',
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

// Navigation: the DOM follows the latest request at once; the scene catches up one step at a time,
// so a fast double click or Escape mid-animation can never leave panel and platter out of step.
let want = -2; // what the page shows: -2 collection, -1 About me, 0..4 sleeves
let synced = -2; // what the scene last finished showing
let pumping = false;

async function pump() {
  if (pumping) return;
  pumping = true;
  try {
    await introDone; // select() and close() ignore calls while the arc is still unfolding
    while (scene && synced !== want) {
      const goal = want;
      if (goal === -2) await scene.close(); else {
        await scene.select(goal);
        if (goal === want) glitch(cases[goal + 1].querySelector('h2')!, true); // the needle lands: the title flickers
      }
      synced = goal;
    }
  } finally { pumping = false; }
}

const hashOf = (i: number) => (i === -2 ? location.pathname + location.search : `#JP-00${i + 1}`);
// null = a hash that is not ours (#main from the skip link, anything typed by hand)
const fromHash = (): number | null => (location.hash ? (location.hash.match(/^#JP-00([0-5])$/) ? Number(location.hash[6]) - 1 : null) : -2);

function go(target: number, push = true) {
  if (target === want) return;
  const from = want;
  want = target;
  if (push) history.pushState(null, '', hashOf(target));
  tag.classList.remove('on');
  triggers.forEach(t => t.kill());
  triggers = [];
  shelf.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.open) === target)));
  cases.forEach((c, i) => (c.hidden = i !== target + 1));
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true }); else scrollTo(0, 0);
  if (target === -2) {
    body.dataset.state = 'home';
    back.hidden = true;
    shelf[from + 1]?.focus({ preventScroll: true }); // back to the button that opened it
  } else {
    const article = cases[target + 1];
    article.querySelectorAll('.reveal.in').forEach(el => el.classList.remove('in'));
    body.dataset.state = 'case';
    back.hidden = false;
    ScrollTrigger.refresh();
    mountCase(article);
    article.focus({ preventScroll: true });
  }
  pump();
}

shelf.forEach(b => b.addEventListener('click', () => go(Number(b.dataset.open))));
back.addEventListener('click', () => go(-2));
addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector(':popover-open')) go(-2); }); // Escape first closes the contact menu
addEventListener('popstate', () => { const t = fromHash(); if (t !== null) go(t, false); });
cases.forEach(c => (c.tabIndex = -1));

try {
  const minLoad = new Promise(r => setTimeout(r, reduced ? 0 : 1400)); // let the mark finish inking
  const [made] = await Promise.all([createTurntableScene(stage), minLoad]);
  scene = made;
  const sc = scene;
  body.classList.add('loaded', 'ready');
  document.querySelectorAll('[inert]').forEach(el => el.removeAttribute('inert'));
  introDone = new Promise(r => setTimeout(r, reduced ? 0 : 500)).then(() => sc.intro());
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
  addEventListener('scroll', () => sc.scroll(scrollY / innerHeight), { passive: true });
} catch (err) {
  console.warn('WebGL unavailable, using the record list instead', err);
  body.classList.add('no-gl', 'ready', 'loaded');
  document.querySelectorAll('[inert]').forEach(el => el.removeAttribute('inert'));
}

const first = fromHash();
if (first !== null && first !== -2) go(first, false);
