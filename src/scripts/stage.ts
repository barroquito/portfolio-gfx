// Home controller: turntable scene + case panel revealed by scroll. One page, no navigation.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createTurntableScene, type TurntableScene } from './turntable-scene';

gsap.registerPlugin(ScrollTrigger);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const body = document.body;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const cases = [...document.querySelectorAll<HTMLElement>('.case')]; // 0 = JP-000
const shelf = [...document.querySelectorAll<HTMLButtonElement>('.shelf [data-open]')];
const back = $<HTMLButtonElement>('.back');
const tag = $('.tag');
const stage = $('#stage');

let scene: TurntableScene | null = null;
let open = -2; // -2 = collection, -1 = About me (JP-000), 0..4 = sleeves
let triggers: ScrollTrigger[] = [];
let glitchAt = 0;

// JP-006: the visitor's own mp3. The file never leaves the browser (object URL), nothing is uploaded or stored.
const audio = new Audio();
const own = $('[data-own]');
const ownInput = own.querySelector<HTMLInputElement>('input[type=file]')!;
const ownDeck = own.querySelector<HTMLElement>('.deck')!;
const ownPlay = own.querySelector<HTMLButtonElement>('.play')!;
const ownName = own.querySelector<HTMLElement>('.name')!;
const ownSeek = own.querySelector<HTMLInputElement>('.seek')!;
const ownErr = own.querySelector<HTMLElement>('.err')!;
let ownUrl = '';
const sync = () => { ownPlay.textContent = audio.paused ? '▶' : '❚❚'; scene?.setSpinning(!audio.paused); };
audio.addEventListener('play', sync);
audio.addEventListener('pause', sync);
audio.addEventListener('ended', sync);
audio.addEventListener('timeupdate', () => { if (audio.duration) ownSeek.value = String(Math.round((audio.currentTime / audio.duration) * 1000)); });
ownSeek.addEventListener('input', () => { if (audio.duration) audio.currentTime = (Number(ownSeek.value) / 1000) * audio.duration; });
ownPlay.addEventListener('click', () => (audio.paused ? audio.play() : audio.pause()));
audio.addEventListener('error', () => { ownErr.hidden = false; ownDeck.hidden = true; });
async function loadOwn(file: File | undefined) {
  if (!file || !file.type.startsWith('audio/')) { ownErr.hidden = !file ? true : false; return; }
  ownErr.hidden = true;
  if (ownUrl) URL.revokeObjectURL(ownUrl);
  ownUrl = URL.createObjectURL(file);
  audio.src = ownUrl;
  ownName.textContent = file.name.replace(/\.[^.]+$/, '');
  ownDeck.hidden = false;
  await openCase(5);
  audio.play().catch(() => {}); // a drop or a file pick counts as the user gesture
}
ownInput.addEventListener('change', () => loadOwn(ownInput.files?.[0]));
addEventListener('dragover', e => { e.preventDefault(); body.classList.add('dragging'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) body.classList.remove('dragging'); });
addEventListener('drop', e => { e.preventDefault(); body.classList.remove('dragging'); loadOwn(e.dataTransfer?.files[0]); });
let introDone: Promise<unknown> = Promise.resolve();

// Rare, short printing fault on the heading: red plate slips for 140 ms.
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
  article.querySelectorAll<HTMLElement>('.reveal').forEach(el => {
    if (reduced) return el.classList.add('in');
    triggers.push(ScrollTrigger.create({
      trigger: el, start: 'top 88%', once: true,
      onEnter: () => { el.classList.add('in'); if (el.matches('.chapter-title, .piece')) glitch(el); },
    }));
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

async function openCase(index: number) {
  await introDone; // select() ignores calls while the arc is still unfolding
  if (open === index) return;
  const first = open === -2;
  if (index !== 5) audio.pause(); // another record replaces the visitor's song
  open = index;
  history.replaceState(null, '', index < 0 ? '#JP-000' : `#JP-00${index + 1}`);
  shelf.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.open) === index)));
  cases.forEach((c, i) => (c.hidden = i !== index + 1));
  const article = cases[index + 1];
  article.querySelectorAll('.reveal.in').forEach(el => el.classList.remove('in'));
  body.dataset.state = 'case';
  back.hidden = false;
  scrollTo(0, 0);
  ScrollTrigger.refresh();
  mountCase(article);
  article.focus({ preventScroll: true });
  if (first) back.focus({ preventScroll: true });
  if (scene) await scene.select(index);
}

async function closeCase() {
  if (open === -2) return;
  open = -2;
  history.replaceState(null, '', location.pathname);
  triggers.forEach(t => t.kill());
  triggers = [];
  shelf.forEach(b => b.setAttribute('aria-pressed', 'false'));
  body.dataset.state = 'home';
  back.hidden = true;
  cases.forEach(c => (c.hidden = true));
  scrollTo(0, 0);
  await scene?.close();
}

shelf.forEach(b => b.addEventListener('click', () => openCase(Number(b.dataset.open))));
back.addEventListener('click', closeCase);
addEventListener('keydown', e => { if (e.key === 'Escape') closeCase(); });
cases.forEach(c => (c.tabIndex = -1));

try {
  const minLoad = new Promise(r => setTimeout(r, reduced ? 0 : 1400)); // let the mark finish inking
  const [made] = await Promise.all([createTurntableScene(stage), minLoad]);
  scene = made;
  const sc = scene;
  body.classList.add('loaded', 'ready');
  introDone = new Promise(r => setTimeout(r, reduced ? 0 : 500)).then(() => sc.intro());
  stage.addEventListener('pointermove', e => {
    if (body.dataset.state !== 'home') return;
    const i = sc.pick(e.clientX, e.clientY);
    sc.hover(i);
    stage.style.cursor = i === null ? '' : 'pointer';
    tag.textContent = i === null ? '' : shelf[i + 1].textContent;
    tag.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`;
    tag.classList.toggle('on', i !== null);
  });
  stage.addEventListener('pointerleave', () => tag.classList.remove('on'));
  stage.addEventListener('click', e => { const i = sc.pick(e.clientX, e.clientY); if (i !== null && body.dataset.state === 'home') openCase(i); });
  addEventListener('scroll', () => sc.scroll(scrollY / innerHeight), { passive: true });
} catch (err) {
  console.warn('WebGL unavailable, using the record list instead', err);
  body.classList.add('no-gl', 'ready', 'loaded');
}

const hash = location.hash.match(/^#JP-00([0-6])$/);
if (hash) openCase(Number(hash[1]) - 1);
