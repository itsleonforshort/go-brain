// Full app preview: how GO Brain could look when every feature is built. All data here is sample data.
import { createBrainScene } from './brain.js';
import { initChat, reduced, el, icon, wait, typeInto, typingDots } from './chat.js';
import { initThemeButton, onThemeChange, isLight } from './theme.js';
import iconWarning from '@phosphor-icons/core/assets/regular/warning-circle.svg';
import iconCheck from '@phosphor-icons/core/assets/regular/check-circle.svg';
import iconClock from '@phosphor-icons/core/assets/regular/clock.svg';

const MARK = document.querySelector('.brand img').src;
const $ = (s, r = document) => r.querySelector(s);
const SVG = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

// ---------- Ask GO ----------
const askView = $('[data-view="ask"]');
const askCanvas = $('.ask-canvas', askView);
const brain = createBrainScene(askCanvas, { reducedMotion: reduced, getProgress: () => 0 });
if (!brain) { askCanvas.hidden = true; $('.brain-fallback', askView).hidden = false; }
else {
  askView.addEventListener('pointermove', (e) => {
    const r = askCanvas.getBoundingClientRect();
    brain.setPointer(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'mouse' && e.clientX < r.right);
  }, { passive: true });
  askView.addEventListener('pointerleave', () => brain.setPointer(0, 0, false));
  brain.setTheme(isLight());
  onThemeChange((light) => brain.setTheme(light));
}
initThemeButton($('#theme'));
const hour = new Date().getHours();
$('.welcome h3', askView).textContent = `${hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}, Leon. What do you want to know?`;
initChat(askView, { brain, mark: MARK });

// ---------- routing ----------
const views = [...document.querySelectorAll('.view')];
const navLinks = [...document.querySelectorAll('[data-nav]')];
const drawn = new Set();
function show(name) {
  if (!views.some((v) => v.dataset.view === name)) name = 'ask';
  views.forEach((v) => { v.hidden = v.dataset.view !== name; });
  navLinks.forEach((a) => (a.dataset.nav === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  brain && brain.setActive(name === 'ask');
  hq.setActive(name === 'hq');
  if (!drawn.has(name)) { drawn.add(name); (builders[name] || (() => {}))(); }
  document.querySelector('.views').scrollTop = 0;
}
window.addEventListener('hashchange', () => show(location.hash.slice(1)));

// ---------- tooltip shared by the charts ----------
function makeTip(host) {
  const tip = el('div', 'tip');
  tip.hidden = true;
  host.append(tip);
  return {
    show(x, y, title, value) {
      tip.replaceChildren(el('strong', '', title), el('span', '', value));
      tip.hidden = false;
      const w = host.clientWidth;
      tip.style.left = `${Math.min(Math.max(x, 70), w - 70)}px`;
      tip.style.top = `${y}px`;
    },
    hide() { tip.hidden = true; },
  };
}

// ---------- Dashboards ----------
const LEASES = [
  { m: 'Jun', v: 22 }, { m: 'Jul', v: 27 }, { m: 'Aug', v: 30 },
  { m: 'Sep', v: 35 }, { m: 'Oct', v: 33 }, { m: 'Nov', v: 41 },
];
const NAD = [112, 108, 115, 103, 99, 101, 96, 94, 97, 90, 92, 88, 85, 89, 84, 86, 81, 79, 83, 87];
const NAD_DAYS = (() => { // the last 20 weekdays up to 11 Dec 2026
  const out = []; const d = new Date(2026, 11, 11);
  while (out.length < 20) { if (d.getDay() % 6) out.unshift(new Date(d)); d.setDate(d.getDate() - 1); }
  return out.map((x) => x.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
})();

function tile(label, value, note) {
  const t = el('div', 'tile');
  t.append(el('p', 'tile-label', label), el('p', 'tile-value', value), el('p', 'tile-note', note));
  return t;
}

function barChart(host, data) {
  host.replaceChildren();
  const W = 560, H = 240, L = 34, B = 26, T = 18;
  const max = Math.ceil(Math.max(...data.map((d) => d.v)) / 10) * 10;
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Leases reviewed per month: ' + data.map((d) => `${d.m} ${d.v}`).join(', ') });
  for (let g = 0; g <= max; g += 10) {
    const y = H - B - ((H - B - T) * g) / max;
    svg.append(svgEl('line', { x1: L, x2: W, y1: y, y2: y, class: 'grid' }));
    const tx = svgEl('text', { x: L - 8, y: y + 4, class: 'axis', 'text-anchor': 'end' }); tx.textContent = g; svg.append(tx);
  }
  const slot = (W - L) / data.length, bw = Math.min(46, slot * 0.56);
  const tip = makeTip(host);
  data.forEach((d, i) => {
    const h = ((H - B - T) * d.v) / max, x = L + slot * i + (slot - bw) / 2, y = H - B - h;
    const last = i === data.length - 1;
    // bar with a 4px rounded top, flat on the baseline
    const r = 4;
    svg.append(svgEl('path', {
      d: `M${x},${H - B} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${H - B} Z`,
      class: last ? 'bar bar-now' : 'bar',
    }));
    const lab = svgEl('text', { x: x + bw / 2, y: H - 8, class: 'axis', 'text-anchor': 'middle' }); lab.textContent = d.m; svg.append(lab);
    if (last) { const v = svgEl('text', { x: x + bw / 2, y: y - 7, class: 'value', 'text-anchor': 'middle' }); v.textContent = d.v; svg.append(v); }
    const hit = svgEl('rect', { x: L + slot * i, y: T, width: slot, height: H - B - T, class: 'hit' });
    hit.addEventListener('pointerenter', () => tip.show(((x + bw / 2) / W) * host.clientWidth, (y / H) * host.clientHeight - 10, `${d.m} 2026`, `${d.v} leases reviewed`));
    hit.addEventListener('pointerleave', tip.hide);
    svg.append(hit);
  });
  host.prepend(svg);
}

function lineChart(host, values, labels) {
  host.replaceChildren();
  const W = 560, H = 240, L = 34, B = 26, T = 18, R = 10;
  const lo = 60, hi = 120;
  const sx = (i) => L + ((W - L - R) * i) / (values.length - 1);
  const sy = (v) => H - B - ((H - B - T) * (v - lo)) / (hi - lo);
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Missed Next Action Dates per weekday, from ${values[0]} on ${labels[0]} to ${values.at(-1)} on ${labels.at(-1)}` });
  for (let g = lo; g <= hi; g += 20) {
    svg.append(svgEl('line', { x1: L, x2: W - R, y1: sy(g), y2: sy(g), class: 'grid' }));
    const tx = svgEl('text', { x: L - 8, y: sy(g) + 4, class: 'axis', 'text-anchor': 'end' }); tx.textContent = g; svg.append(tx);
  }
  [0, 5, 10, 15, 19].forEach((i) => { const t = svgEl('text', { x: sx(i), y: H - 8, class: 'axis', 'text-anchor': 'middle' }); t.textContent = labels[i]; svg.append(t); });
  svg.append(svgEl('path', { d: values.map((v, i) => `${i ? 'L' : 'M'}${sx(i)},${sy(v)}`).join(' '), class: 'line' }));
  const n = values.length - 1;
  svg.append(svgEl('circle', { cx: sx(n), cy: sy(values[n]), r: 4.5, class: 'dot-now' }));
  const v = svgEl('text', { x: sx(n) - 8, y: sy(values[n]) - 10, class: 'value', 'text-anchor': 'end' }); v.textContent = values[n]; svg.append(v);
  const cross = svgEl('line', { x1: 0, x2: 0, y1: T, y2: H - B, class: 'cross' }); cross.style.opacity = 0; svg.append(cross);
  const hover = svgEl('circle', { r: 4, class: 'dot-hover' }); hover.style.opacity = 0; svg.append(hover);
  const hit = svgEl('rect', { x: L, y: T, width: W - L - R, height: H - B - T, class: 'hit' });
  const tip = makeTip(host);
  hit.addEventListener('pointermove', (e) => {
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(n, Math.round(((px - L) / (W - L - R)) * n)));
    cross.setAttribute('x1', sx(i)); cross.setAttribute('x2', sx(i)); cross.style.opacity = 1;
    hover.setAttribute('cx', sx(i)); hover.setAttribute('cy', sy(values[i])); hover.style.opacity = 1;
    tip.show((sx(i) / W) * host.clientWidth, (sy(values[i]) / H) * host.clientHeight - 12, labels[i], `${values[i]} missed`);
  });
  hit.addEventListener('pointerleave', () => { cross.style.opacity = 0; hover.style.opacity = 0; tip.hide(); });
  svg.append(hit);
  host.prepend(svg);
}

function buildDashboards() {
  $('#tiles').append(
    tile('Leases reviewed in November', '41', '8 more than October'),
    tile('Average review time', '1.6', 'working days from email to approval'),
    tile('Missed Next Action Dates today', '87', '25 fewer than 4 weeks ago'),
    tile('Hours saved in November', '62', 'lease review 38, NAD report 24'),
  );
  const range = { n: 6 };
  const draw = () => barChart($('#chart-leases'), LEASES.slice(-range.n));
  draw();
  lineChart($('#chart-nad'), NAD, NAD_DAYS);
  document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('[data-range]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    range.n = Number(b.dataset.range); draw();
  }));
}

// ---------- Automations ----------
const AUTOS = [
  { name: 'NAD Daily Report', who: 'Runs after the daily NorthStar export is uploaded', state: 'on', last: 'Today, 8:14 AM ET', runs: '11111110111111111111' },
  { name: 'Error alerts', who: 'Emails Leon when any automation fails', state: 'on', last: '3 Dec, 9:02 AM ET', runs: '1' },
  { name: 'Lease Review: email intake (new)', who: 'Reviewers send leases by email', state: 'test', last: 'Yesterday, 4:40 PM ET', runs: '1111101111111111' },
  { name: 'Lease Review: receive and read the lease', who: 'Replaced by the email intake', state: 'off', last: '26 Nov, 2:11 PM ET', runs: '11111111111111111111' },
  { name: 'Lease Review: daily stuck lease check', who: 'Reminds reviewers about waiting leases', state: 'off', last: '27 Nov, 8:00 AM ET', runs: '11111111111111111111' },
];
function buildAutomations() {
  const host = $('#auto-list');
  AUTOS.forEach((a) => {
    const row = el('article', 'auto');
    const fails = [...a.runs].filter((c) => c === '0').length;
    const label = { on: 'On', off: 'Off', test: 'Testing' }[a.state];
    const head = el('div', 'auto-head');
    head.append(el('span', `state state-${a.state}`, label), el('h2', '', a.name));
    const meta = el('p', 'auto-meta');
    meta.append(icon(iconClock), `Last run ${a.last}`);
    const runs = el('div', 'runs');
    runs.setAttribute('role', 'img');
    runs.setAttribute('aria-label', `${a.runs.length} recent runs, ${fails} failed`);
    [...a.runs].forEach((c) => runs.append(el('i', c === '1' ? 'ok' : 'fail')));
    const result = el('p', fails ? 'auto-result bad' : 'auto-result');
    result.append(icon(fails ? iconWarning : iconCheck), fails ? `${fails} of ${a.runs.length} runs failed` : a.runs.length === 1 ? 'The last run worked' : `All ${a.runs.length} runs worked`);
    row.append(head, el('p', 'auto-who', a.who), meta, runs, result);
    host.append(row);
  });
}

// ---------- AI HQ ----------
const PEOPLE = [
  { name: 'Danielle Okafor', role: 'Lease reviewer', team: 'Lease team', status: 'online' },
  { name: 'Marco Villanueva', role: 'Program manager', team: 'Program managers', status: 'online' },
  { name: 'Priya Raman', role: 'Program manager', team: 'Program managers', status: 'away' },
  { name: 'Teresa Lindqvist', role: 'Lease reviewer', team: 'Lease team', status: 'online' },
  { name: 'Owen Castellano', role: 'Program manager', team: 'Program managers', status: 'offline' },
  { name: 'Hana Whitfield', role: 'Lease reviewer', team: 'Lease team', status: 'away' },
  { name: 'Rafael Domingo', role: 'Sourcing', team: 'Sourcing', status: 'online' },
  { name: 'Corinne Adebayo', role: 'Client services', team: 'Client services', status: 'offline' },
  { name: 'Mateo Sandoval', role: 'Program manager', team: 'Program managers', status: 'online' },
  { name: 'Leila Haddad', role: 'Program assistant', team: 'Program managers', status: 'away' },
  { name: 'Gwen Talbot', role: 'IT', team: 'IT', status: 'online' },
  { name: 'Leon', role: 'Automation', team: 'IT', status: 'online' },
];
const HELPER = {
  'Lease reviewer': (p) => [
    { q: `How many leases are waiting for ${p.first}?`, a: `${p.first} has 2 leases waiting. The oldest came in 2 working days ago and got a reminder this morning.` },
    { q: `What did ${p.first} approve this week?`, a: `${p.first} approved 6 leases this week. All 6 are in the lease tracker.` },
  ],
  'Program manager': (p) => [
    { q: `How many missed NADs does ${p.first} have today?`, a: `${p.first} has 11 missed Next Action Dates today, 2 fewer than last week. The list went out in this morning's NAD report.` },
    { q: `Which of ${p.first}'s orders close this month?`, a: `4 of ${p.first}'s orders have a close date this month. This answer will use NorthStar once its data is connected.` },
  ],
};
const helperFor = (p) => (HELPER[p.role] || ((x) => [
  { q: `What does ${x.first} look after?`, a: `${x.first} works in ${x.team}. Ask about their area and the helper answers from GO's data for that area.` },
]))(p);

function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

// A dot portrait: a head and shoulders drawn from dots, different for each name.
function faceDots(name, size) {
  const h = hash(name);
  const head = 0.17 + ((h % 7) / 7) * 0.035;
  const hair = (h >> 3) % 3; // 0 short, 1 long, 2 none
  const shoulders = 0.36 + (((h >> 5) % 5) / 5) * 0.06;
  const step = size / 30, dots = [];
  for (let y = step / 2; y < size; y += step) {
    for (let x = step / 2; x < size; x += step) {
      const u = x / size - 0.5, v = y / size;
      const dh = Math.hypot(u / head, (v - 0.4) / (head * 1.18));
      const ds = Math.hypot(u / shoulders, (v - 1.02) / 0.36);
      const neck = Math.abs(u) < head * 0.45 && v > 0.52 && v < 0.68;
      const hairOn = (hair === 0 && dh < 1.1 && v < 0.36) || (hair === 1 && Math.hypot(u / (head * 1.12), (v - 0.44) / (head * 1.5)) < 1 && (v < 0.36 || Math.abs(u) > head * 0.72));
      if (dh < 1 || ds < 1 || neck || hairOn) {
        const light = 1 - Math.min(1, Math.hypot(u + 0.08, v - 0.34) * 1.7);
        dots.push({ x, y, b: hairOn ? 0.25 : 0.3 + 0.7 * light, r: hash(name + x + ',' + y) / 4294967296 });
      }
    }
  }
  return dots;
}
function drawFace(ctx, dots, size, status, t) {
  ctx.clearRect(0, 0, size, size);
  const on = status === 'online', away = status === 'away';
  for (const d of dots) {
    let a = d.b * (on ? 0.95 : away ? 0.55 : 0.3);
    if (on && !reduced) a *= 0.75 + 0.25 * Math.sin(t * 2.2 + d.r * 12);
    const spark = on && d.r > 0.965;
    const ink = isLight() ? (on ? '19,42,69' : '76,116,161') : (on ? '234,241,250' : '122,156,196');
    ctx.fillStyle = spark ? `rgba(237,143,43,${0.6 + 0.4 * Math.sin(t * 3 + d.r * 40)})` : `rgba(${ink},${a})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, size / 64, 0, Math.PI * 2);
    ctx.fill();
  }
}

const hq = (() => {
  const cards = [];
  let active = false, raf = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const t = now / 1000;
    for (const c of cards) if (c.p.status === 'online' && !c.card.hidden) drawFace(c.ctx, c.dots, c.size, c.p.status, t);
  }
  return {
    cards,
    setActive(on) {
      active = on;
      cancelAnimationFrame(raf);
      if (active && !reduced) raf = requestAnimationFrame(loop);
    },
  };
})();
onThemeChange(() => hq.cards.forEach((c) => drawFace(c.ctx, c.dots, c.size, c.p.status, 0)));

function buildHQ() {
  const grid = $('#hq-grid');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  PEOPLE.forEach((p) => {
    p.first = p.name.split(' ')[0];
    const card = el('button', 'hq-card');
    card.type = 'button';
    const size = 120;
    const cv = el('canvas', 'hq-face');
    cv.width = size * dpr; cv.height = size * dpr;
    cv.setAttribute('aria-hidden', 'true');
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const dots = faceDots(p.name, size);
    drawFace(ctx, dots, size, p.status, 0);
    const statusText = { online: 'Online in Teams', away: 'Away', offline: 'Offline' }[p.status];
    const st = el('span', `presence presence-${p.status}`, statusText);
    card.append(cv, el('strong', '', p.name), el('span', 'hq-role', p.role), st);
    card.setAttribute('aria-label', `${p.name}, ${p.role}, ${statusText}. Chat with their AI helper.`);
    card.addEventListener('click', () => openDrawer(p, dots));
    grid.append(card);
    hq.cards.push({ p, card, ctx, dots, size });
  });
  document.querySelectorAll('[data-team]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('[data-team]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const f = b.dataset.team;
    hq.cards.forEach((c) => { c.card.hidden = !(f === 'all' || (f === 'online' ? c.p.status === 'online' : c.p.team === f)); });
  }));
  hq.setActive(true);
}

// drawer
const drawer = $('#drawer'), scrim = $('#scrim'), dThread = $('#drawer-thread'), dChips = $('#drawer-chips');
let lastFocus = null, drawerBusy = false, faceRaf = 0, current = null;
function openDrawer(p, dots) {
  lastFocus = document.activeElement;
  current = p;
  $('#drawer-name').textContent = `${p.first}'s AI helper`;
  $('#drawer-role').textContent = `${p.role}. ${{ online: 'Online in Teams', away: 'Away', offline: 'Offline' }[p.status]}.`;
  $('#drawer-note').textContent = `It answers from ${p.first}'s area of work. It is an AI, not ${p.first}, and it never writes as ${p.first}.`;
  $('#drawer-teams').lastChild.textContent = ` Message ${p.first} in Teams`;
  dThread.replaceChildren();
  dChips.replaceChildren(...helperFor(p).map((h) => {
    const b = el('button', 'chip', h.q); b.type = 'button';
    b.addEventListener('click', () => helperAsk(p, h));
    return b;
  }));
  const fc = $('.drawer-face'); const ctx = fc.getContext('2d');
  cancelAnimationFrame(faceRaf);
  const tick = (now) => { drawFace(ctx, dots.map((d) => ({ ...d, x: d.x * 0.8, y: d.y * 0.8 })), 96, p.status, now / 1000); if (!reduced && p.status === 'online') faceRaf = requestAnimationFrame(tick); };
  tick(0);
  drawer.hidden = false; scrim.hidden = false;
  requestAnimationFrame(() => drawer.classList.add('open'));
  $('#drawer-close').focus();
}
function closeDrawer() {
  cancelAnimationFrame(faceRaf);
  drawer.classList.remove('open');
  setTimeout(() => { drawer.hidden = true; scrim.hidden = true; }, reduced ? 0 : 260);
  lastFocus && lastFocus.focus();
}
async function helperAsk(p, h) {
  if (drawerBusy) return;
  drawerBusy = true;
  dThread.append(el('div', 'msg msg-user reveal', h.q));
  const body = el('div', 'bot-body reveal');
  dThread.append(body);
  const dots = typingDots(`${p.first}'s helper is looking this up`);
  body.append(dots);
  await wait(800);
  dots.remove();
  const para = el('p'); body.append(para);
  await typeInto(para, h.a);
  dThread.scrollTop = dThread.scrollHeight;
  drawerBusy = false;
}
$('#drawer-close').addEventListener('click', closeDrawer);
scrim.addEventListener('click', closeDrawer);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !drawer.hidden) closeDrawer(); });
$('#drawer-teams').addEventListener('click', (e) => e.preventDefault());
$('#drawer-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const box = $('#drawer-q');
  const q = box.value.trim();
  if (!q || !current || drawerBusy) return;
  box.value = '';
  const words = q.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
  const known = helperFor(current).find((h) => words.filter((w) => h.q.toLowerCase().includes(w)).length >= 2);
  helperAsk(current, known ? { q, a: known.a } : { q, a: `In this preview I can only answer the questions below about ${current.first}'s work. The finished helper will answer from GO's data for ${current.first}'s area.` });
});
$('#drawer-q').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#drawer-form').requestSubmit(); }
});

// ---------- Requests ----------
const BOARD = [
  { col: 'Live', items: [{ t: 'NAD Daily Report', by: 'Operations', n: 'Each program manager gets their own list every weekday.' }] },
  { col: 'Building', items: [
    { t: 'Lease review by email', by: 'Lease team', n: 'The new email intake. Testing now.' },
    { t: 'GO Brain and Ask GO', by: 'Leon', n: 'This app.' },
  ] },
  { col: 'Waiting', items: [
    { t: 'Form and appointment alerts', by: 'Client services', n: 'Waiting for NorthStar data.' },
    { t: 'Missed date of service alert', by: 'Client services', n: 'Waiting for NorthStar data.' },
    { t: 'CitySwitcher emails to Excel', by: 'Supply chain', n: 'Waiting for IT approval.' },
    { t: 'Salesforce emails with human review', by: 'Business development', n: 'Waiting for the Salesforce admin.' },
    { t: 'Hobbies and interests report', by: 'Sourcing', n: 'Waiting for NorthStar data and a Canva plan.' },
    { t: 'Home listings to Excel', by: 'Sourcing', n: 'Waiting for an allowed listings source.' },
  ] },
  { col: 'Ideas', items: [
    { t: 'Weekly client note reminder', by: 'Client services', n: 'Check first that NorthStar is not building it.' },
    { t: 'TechHelp issue process', by: 'IT', n: 'Plan written. Not started.' },
  ] },
];
function buildRequests() {
  const host = $('#board');
  BOARD.forEach((c) => {
    const col = el('section', 'col');
    const h = el('h2'); h.append(c.col, el('span', 'count', String(c.items.length)));
    col.append(h);
    c.items.forEach((it) => {
      const card = el('article', 'req');
      card.append(el('h3', '', it.t), el('p', 'req-by', `From ${it.by}`), el('p', '', it.n));
      col.append(card);
    });
    host.append(col);
  });
}

// ---------- Guides ----------
const GUIDES = [
  { t: 'Lease Review Intake SOP', d: 'How to send a lease by email, what each reply means, and when to choose Do Manually.', u: '11 Dec 2026', k: 'lease email reviewer do manually santa fe graebel form' },
  { t: 'NAD Daily Report SOP and edge cases', d: 'How the daily NorthStar export is uploaded, and what each email to program managers means.', u: '1 Dec 2026', k: 'nad next action date northstar export program manager copy' },
  { t: 'How to ask GO Brain', d: 'Good questions to ask, and what GO Brain cannot answer yet.', u: 'Sample', k: 'ask go brain questions' },
  { t: 'TechHelp issue process', d: 'How an IT issue moves from the TechHelp mailbox to Jira and back.', u: '27 Oct 2026', k: 'it jira techhelp mailbox' },
  { t: 'Who to ask', d: 'Contacts for NorthStar, Microsoft and the automations.', u: 'Sample', k: 'northstar microsoft teams outlook access contact' },
];
function buildGuides() {
  const host = $('#guides');
  const cards = GUIDES.map((g) => {
    const c = el('article', 'guide');
    c.append(el('h2', '', g.t), el('p', '', g.d), el('p', 'guide-date', `Updated ${g.u}`));
    host.append(c);
    return { c, text: `${g.t} ${g.d} ${g.k}`.toLowerCase() };
  });
  const empty = el('p', 'guides-empty', 'No guide matches. Ask GO might know: try the Ask GO page.');
  empty.hidden = true; host.append(empty);
  $('#guide-q').addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase().trim();
    let any = false;
    cards.forEach(({ c, text }) => { c.hidden = q && !q.split(/\s+/).every((w) => text.includes(w)); any ||= !c.hidden; });
    empty.hidden = any;
  });
}

// ---------- Question log ----------
const LOG = [
  ['9:41 AM', 'Marco Villanueva', 'How many missed NADs do I have today?', 'Answered'],
  ['9:37 AM', 'Danielle Okafor', 'Which leases are waiting for me?', 'Answered'],
  ['9:20 AM', 'Rafael Domingo', 'Which property orders are open in Austin?', 'Not answered'],
  ['9:02 AM', 'Leila Haddad', 'Did the NAD report go to Marco?', 'Answered'],
  ['8:55 AM', 'Teresa Lindqvist', 'How long did the Bramble Court lease take?', 'Marked wrong'],
  ['8:31 AM', 'Gwen Talbot', 'Which automations failed this week?', 'Answered'],
];
function buildLog() {
  $('#log-tiles').append(
    tile('Questions this week', '146', 'from 23 people'),
    tile('Answered from GO data', '131', '9 in 10 questions'),
    tile('Marked wrong', '4', 'waiting for Leon to fix'),
  );
  const t = $('#log-table');
  const head = el('thead'); const hr = el('tr');
  ['Time', 'Asked by', 'Question', 'Result'].forEach((h) => { const th = el('th', '', h); th.scope = 'col'; hr.append(th); });
  head.append(hr);
  const body = el('tbody');
  LOG.forEach((r) => {
    const tr = el('tr');
    r.forEach((c, i) => {
      const td = el('td', i === 0 ? 'mono' : '');
      if (i === 3) td.append(el('span', `result result-${c.split(' ')[0].toLowerCase()}`, c)); else td.textContent = c;
      tr.append(td);
    });
    body.append(tr);
  });
  t.append(head, body);
}

const builders = { dashboards: buildDashboards, automations: buildAutomations, hq: buildHQ, requests: buildRequests, guides: buildGuides, log: buildLog };
show(location.hash.slice(1) || 'ask');
