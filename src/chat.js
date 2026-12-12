// The Ask GO chat: renders questions and the sample answers. Used by the landing page and the app preview.
import { STARTERS, findAnswer } from './answers.js';
import iconLease from '@phosphor-icons/core/assets/regular/file-text.svg';
import iconNad from '@phosphor-icons/core/assets/regular/calendar-check.svg';
import iconAuto from '@phosphor-icons/core/assets/regular/pulse.svg';
import iconPeople from '@phosphor-icons/core/assets/regular/address-book.svg';
const STARTER_ICONS = { lease: iconLease, nad: iconNad, auto: iconAuto, people: iconPeople };
import iconDatabase from '@phosphor-icons/core/assets/regular/database.svg';
import iconReply from '@phosphor-icons/core/assets/regular/arrow-elbow-down-right.svg';

export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
export const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
export const icon = (svg) => {
  const t = document.createElement('template');
  t.innerHTML = svg.trim(); // svg text comes from the icon package at build time, never from a user
  const s = t.content.firstElementChild;
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  return s;
};

// Screen readers get the whole sentence once (sr-only); the word-by-word typing is hidden from them.
export async function typeInto(node, text, onStep) {
  const shown = el('span');
  shown.setAttribute('aria-hidden', 'true');
  node.replaceChildren(el('span', 'sr-only', text), shown);
  if (reduced) { shown.textContent = text; return; }
  const words = text.split(' ');
  for (let i = 0; i < words.length; i++) {
    shown.textContent = words.slice(0, i + 1).join(' ');
    if (onStep && i % 3 === 0) onStep();
    await wait(22 + Math.random() * 26);
  }
}

export function typingDots(label) {
  const typing = el('span', 'typing');
  typing.append(el('span', 'sr-only', label), el('i'), el('i'), el('i'));
  return typing;
}

function renderTable(b) {
  const t = el('table', 'answer-table reveal');
  const thead = el('thead');
  const hr = el('tr');
  b.head.forEach((h, i) => {
    const th = el('th', b.num.includes(i) ? 'num' : '', h);
    th.scope = 'col';
    hr.append(th);
  });
  thead.append(hr);
  const tbody = el('tbody');
  b.rows.forEach((r) => {
    const tr = el('tr');
    r.forEach((c, i) => tr.append(el('td', b.num.includes(i) ? 'num' : '', c)));
    tbody.append(tr);
  });
  t.append(thead, tbody);
  return t;
}

function renderStatus(b) {
  const list = el('div', 'status-list reveal');
  b.items.forEach((it) => {
    const row = el('div', 'status-row');
    row.append(
      el('span', 'state ' + (it.state === 'on' ? 'state-on' : 'state-off'), it.state === 'on' ? 'On' : 'Off'),
      el('span', 'status-name', it.name),
      el('span', 'status-note', it.note),
    );
    list.append(row);
  });
  return list;
}

// root holds .thread, .composer (form), textarea, .send, .welcome and .starter-chips
export function initChat(root, { brain, mark, beforeAsk } = {}) {
  const thread = root.querySelector('.thread');
  const form = root.querySelector('.composer');
  const input = form.querySelector('textarea');
  const send = form.querySelector('.send');
  const welcome = root.querySelector('.welcome');
  let busy = false;

  const scrollThread = () => thread.scrollTo({ top: thread.scrollHeight, behavior: reduced ? 'instant' : 'smooth' });

  function chip(text, withIcon) {
    const b = el('button', 'chip');
    b.type = 'button';
    if (withIcon) b.append(icon(iconReply));
    b.append(text);
    b.addEventListener('click', () => ask(text));
    return b;
  }
  // starting questions: one card each, with the GO data it reads
  root.querySelector('.starters').append(...STARTERS.map((s) => {
    const b = el('button', 'starter');
    b.type = 'button';
    b.append(icon(STARTER_ICONS[s.icon]), el('span', 'starter-q', s.q), el('span', 'starter-src', s.src));
    b.addEventListener('click', () => ask(s.q));
    return b;
  }));

  function botShell() {
    const wrap = el('div', 'msg msg-bot reveal');
    const avatar = el('img');
    avatar.src = mark; avatar.alt = ''; avatar.width = 28; avatar.height = 28;
    const body = el('div', 'bot-body');
    wrap.append(avatar, body);
    thread.append(wrap);
    return body;
  }

  async function answer(question) {
    const a = findAnswer(question);
    const body = botShell();
    const typing = typingDots('GO Brain is looking this up');
    body.append(typing);
    scrollThread();
    brain && brain.setThinking(true);
    await wait(900 + Math.random() * 500);
    typing.remove();

    for (const b of a.blocks) {
      if (b.type === 'p') {
        const p = el('p');
        body.append(p);
        await typeInto(p, b.text, scrollThread);
      } else if (b.type === 'list') {
        const ul = el('ul');
        body.append(ul);
        for (const item of b.items) {
          const li = el('li', 'reveal');
          ul.append(li);
          await typeInto(li, item, scrollThread);
        }
      } else if (b.type === 'table') {
        body.append(renderTable(b));
        await wait(260);
      } else if (b.type === 'status') {
        body.append(renderStatus(b));
        await wait(260);
      }
      scrollThread();
    }

    if (a.sources.length) {
      const src = el('div', 'sources reveal');
      a.sources.forEach((s) => {
        const span = el('span');
        span.append(icon(iconDatabase), `${s.label}, ${s.meta}`);
        src.append(span);
      });
      body.append(src);
    }
    if (a.follow.length) {
      const chips = el('div', 'chips reveal');
      chips.append(...a.follow.map((f) => chip(f, true)));
      body.append(chips);
    }
    brain && brain.setThinking(false);
    scrollThread();
  }

  async function ask(text) {
    const q = text.trim();
    if (!q || busy) return;
    busy = true;
    send.disabled = true;
    if (text === input.value) input.value = ''; // a chip click keeps a half-typed question
    if (welcome.contains(document.activeElement)) input.focus({ preventScroll: true });
    welcome.hidden = true;
    if (beforeAsk) beforeAsk();
    thread.append(el('div', 'msg msg-user reveal', q));
    scrollThread();
    try {
      await answer(q);
    } finally {
      busy = false;
      send.disabled = !input.value.trim();
      input.focus({ preventScroll: true });
    }
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
  input.addEventListener('input', () => { send.disabled = busy || !input.value.trim(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); }
  });
  return { ask };
}
