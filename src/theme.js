// Light and dark mode. The choice is kept in this browser, so both pages open in the mode last picked.
// A tiny script in each page's <head> sets data-theme before the first paint, so there is no flash.
import iconSun from '@phosphor-icons/core/assets/regular/sun.svg';
import iconMoon from '@phosphor-icons/core/assets/regular/moon.svg';
import { icon } from './chat.js';

const KEY = 'go-brain-theme';
const listeners = new Set();

export const isLight = () => document.documentElement.dataset.theme === 'light';
export const onThemeChange = (fn) => listeners.add(fn);

function apply(light) {
  if (light) document.documentElement.dataset.theme = 'light';
  else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', light ? 'light' : 'dark');
  try { localStorage.setItem(KEY, light ? 'light' : 'dark'); } catch (e) { /* private mode: just not kept */ }
  listeners.forEach((fn) => fn(light));
}

// The button names the mode it switches to: "Light mode" while dark, "Dark mode" while light.
export function initThemeButton(btn) {
  const label = document.createElement('span');
  label.className = 'theme-label';
  const render = () => {
    const light = isLight();
    btn.replaceChildren(icon(light ? iconMoon : iconSun), label);
    label.textContent = light ? 'Dark mode' : 'Light mode';
  };
  btn.addEventListener('click', () => { apply(!isLight()); render(); });
  render();
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', isLight() ? 'light' : 'dark');
}
