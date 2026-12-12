// The landing page: the particle brain hero, then the Ask GO chat.
import { createBrainScene } from './brain.js';
import { initChat, reduced } from './chat.js';
import { initThemeButton, onThemeChange, isLight } from './theme.js';

const MARK = document.querySelector('.brand img').src;
const hero = document.getElementById('top');
const canvas = document.getElementById('brain');

const brain = createBrainScene(canvas, {
  reducedMotion: reduced,
  // 0 while the hero fills the screen, 1 once the chat section is in place
  getProgress: () => {
    const h = hero.offsetHeight || window.innerHeight;
    return window.scrollY / (h * 0.85);
  },
});
if (!brain) {
  canvas.hidden = true;
  document.querySelector('.brain-fallback').hidden = false;
} else {
  window.addEventListener('pointermove', (e) => brain.setPointer(e.clientX, e.clientY, e.pointerType === 'mouse'), { passive: true });
  document.documentElement.addEventListener('pointerleave', () => brain.setPointer(0, 0, false));
  brain.setTheme(isLight());
  onThemeChange((light) => brain.setTheme(light));
}
initThemeButton(document.getElementById('theme'));

initChat(document.getElementById('ask'), {
  brain,
  mark: MARK,
  beforeAsk: () => {
    if (window.scrollY < hero.offsetHeight * 0.6) {
      document.getElementById('ask').scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' });
    }
  },
});

// the sidebar marks Home while the big words fill the screen, and Ask GO once the chat is in view
const homeLink = document.querySelector('[data-nav="top"]');
const askLink = document.querySelector('[data-nav="ask"]');
function markSection() {
  const atAsk = window.scrollY > hero.offsetHeight * 0.5;
  (atAsk ? askLink : homeLink).setAttribute('aria-current', 'page');
  (atAsk ? homeLink : askLink).removeAttribute('aria-current');
}
window.addEventListener('scroll', markSection, { passive: true });
markSection();
