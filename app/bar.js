// The top bar every window shares: Wesley's face opens the menu, pastel tiles minimise, restore and close.
import { h, render } from './runtime.js';
import { img, langVals, TXT } from './common.js';
export const PAGES = ['today', 'pomodoro', 'settings'];
const PAGE_ICON = { today: img('calendar'), pomodoro: img('study'), settings: 'img/gear.svg' }, cap = s => s[0].toUpperCase() + s.slice(1);
const tile = (label, what, colour, ink, d) => h('button', { type: 'button', class: 'win', 'aria-label': label, title: label, onclick: () => wesley.win(what) }, h('svg', { viewBox: '0 0 30 30', width: 28, height: 28, 'aria-hidden': 'true' }, h('rect', { x: 2, y: 2, width: 26, height: 26, rx: 7, fill: colour }), h('path', { d, fill: 'none', stroke: ink, 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })));
const lang = (on, label, code, pick) => h('button', { type: 'button', lang: code, 'aria-pressed': on, onclick: pick, style: `flex: 1; min-height: 34px; border: 0; border-radius: 17px; background: ${on ? '#22344f' : '#eaf0f6'}; color: ${on ? '#ffffff' : '#22344f'}` }, label);
export function topBar({ l, open, setOpen, page, go, small, update }) {
  const t = TXT[l], L = langVals(l);
  return h('div', { class: small ? 'bar small' : 'bar' },
    h('div', { class: 'menu' },
      h('button', { type: 'button', class: 'menu-btn', id: 'menu-btn', 'aria-label': t.menu, title: t.menu, 'aria-expanded': String(open), onclick: () => setOpen(!open) }, h('span', { class: 'face' }, h('img', { src: img('normal'), alt: '' }))),
      open && h('nav', { class: 'drop', 'aria-label': t.screens },
        PAGES.map(p => h('button', { key: p, type: 'button', class: 'nav', 'aria-current': page === p ? 'page' : undefined, onclick: () => go(p) }, h('img', { src: PAGE_ICON[p], alt: '' }), t['n' + cap(p)])),
        h('div', { class: 'langs', role: 'group', 'aria-label': 'Language' }, lang(L.isEn, 'EN', 'en', L.toEn), lang(L.isTh, 'ไทย', 'th', L.toTh)))),
    update && h('button', { type: 'button', class: 'up-btn', onclick: () => wesley.win('update') }, t.updates[update]),
    h('div', { class: 'wins' }, tile(t.min, 'min', '#ffe8a3', '#22344f', 'M10 15H20'), tile(small ? t.big : t.max, 'max', '#cfe6f2', '#22344f', 'M10 13H17V20H10ZM13 10H20V17'), tile(t.close, 'close', '#ffd3da', '#a3202a', 'M11 11L19 19M19 11L11 19')));
}
// Clicking anywhere else, or Escape, tucks the menu away again.
export function tuckAway(isOpen, close) {
  addEventListener('pointerdown', e => { if (isOpen() && !e.target.closest('.menu')) close(); });
  addEventListener('blur', () => { if (isOpen()) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { close(); document.getElementById('menu-btn').focus(); } });
}
// A little card on the desktop: the shared bar on top, its own page below, and a window that is always exactly as tall as what it shows.
export function card(page, body, draw) {
  let open = false, high = 0; const root = document.getElementById('root'), setOpen = x => { open = x; draw(); };
  tuckAway(() => open, () => setOpen(false));
  return (l, vals) => {
    document.documentElement.lang = l;
    render(h('div', { id: 'card' }, topBar({ l, open, setOpen, page, small: true, go: p => { setOpen(false); wesley.win('open', p); } }), body(vals)), root);
    const bottom = q => { const e = document.querySelector(q); return e ? e.getBoundingClientRect().bottom : 0; };
    const now = Math.ceil(Math.max(bottom('#card'), bottom('.drop') + 14)) + 4; if (now !== high) { high = now; wesley.win('height', now); }
  };
}
