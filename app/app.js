import { template, render, h } from './runtime.js';
import { icon, INKS } from './icons.js';
import { PAGES, topBar, tuckAway } from './bar.js';
import { img, calmly, MOVES, reaction, words, nameOf, two, clock, today, focusTask, bday, confetti, TXT } from './common.js';
const C = window.Core, root = document.getElementById('root');
const views = Object.fromEntries(await Promise.all(PAGES.map(async p => [p, await template(p)])));
const first = await wesley.get(); let S = first.state, info = first.info;
const COLORS = ['#cfe6f2', '#d9e7c1', '#ffe8a3', '#ffd3da', '#e4daf4', '#f8dcc4'];
const D0 = C.dateOf(today());
// What only this window needs to remember.
const ui = { page: PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'today', now: today(), day: today(), y: D0.getUTCFullYear(), m: D0.getUTCMonth(), filter: 'all', draft: '', time: '', cat: S.cats[0] ? S.cats[0].id : 'other', repeat: 'none', days: [], asking: null, editing: null, editTitle: '', editTime: '', adding: false, catDraft: '', catIcon: 'star', pose: '', anim: 'breathe', say: { say: 'hello' }, nIdle: 0, menu: false };
const act = a => wesley.act(a);
let queued = false; const draw = () => { if (!queued) { queued = true; queueMicrotask(() => { queued = false; paint(); }); } };
const set = o => { Object.assign(ui, o); draw(); };
const typed = k => e => set({ [k]: e.target.value });
const loc = l => l === 'th' ? 'th-TH' : 'en-GB';
let t1, t2, busy = false;
function react(r) { clearTimeout(t1); clearTimeout(t2); set({ pose: r.pose, say: r, anim: r.pose ? '' : 'breathe' }); if (!r.pose) return; t1 = setTimeout(() => set({ anim: r.move }), 40); t2 = setTimeout(() => set({ pose: '', anim: 'breathe' }), 3000); }

// On your birthday he greets you with cake and confetti whenever the window opens.
let greeted = 0;
function greet() { if (!bday(S) || Date.now() - greeted < 30000) return; greeted = Date.now(); clearTimeout(t1); clearTimeout(t2); set({ pose: '', say: { say: 'bday' }, anim: '' }); t1 = setTimeout(() => set({ anim: 'jump' }), 40); t2 = setTimeout(() => set({ anim: 'breathe' }), 3000); confetti(); }

const catOf = k => S.cats.some(c => c.id === k.cat) ? k.cat : 'other';
const allCats = (t, l) => [...S.cats, ...(S.tasks.some(k => catOf(k) === 'other') || !S.cats.length ? [{ id: 'other', name: t.other, icon: 'calendar-blank' }] : [])].map((c, i) => ({ ...c, key: c.id, color: COLORS[i % 6], name: nameOf(c.name, l), ...icon(c.icon, INKS[i % 6]) }));
const jump = (y, m) => { const n = C.dateOf(ui.now); set({ y, m, asking: null, editing: null, day: n.getUTCFullYear() === y && n.getUTCMonth() === m ? ui.now : Math.round((Date.UTC(y, m, 1) - C.MONDAY) / 864e5) }); };
const nth = (a, n) => a[((n % a.length) + a.length) % a.length];
const SDONE = ['happy', 'proud', 'love', 'strong', 'wink', 'giggle', 'starry', 'cuddle', 'hungry'], SNEXT = ['study', 'music', 'normal', 'lounge', 'shy'];

function addTask(e) {
  e.preventDefault(); const bad = !ui.draft.trim() || (ui.repeat === 'custom' && !ui.days.length);
  act({ type: 'addTask', title: ui.draft, day: ui.day, time: ui.time, cat: ui.cat, repeat: ui.repeat, days: ui.days }); if (!bad) set({ draft: '', time: '', repeat: 'none', days: [], filter: ui.filter === ui.cat ? ui.filter : 'all' });
}
function todayVals(t, l) {
  const d = ui.day, list = C.onDay(S, d), left = list.filter(k => !C.isDone(k, d)), cats = allCats(t, l), T = S.timer, ft = focusTask(S), date = C.dateOf(d), run = T.running;
  const rep = k => k.repeat === 'none' ? '' : k.repeat === 'weekly' ? t.every(t.day[C.wd(k.day)]) : k.repeat === 'custom' ? [...k.days].sort().map(x => t.day[x]).join(' ') : t[k.repeat];
  const row = k => { const dn = C.isDone(k, d), title = nameOf(k.title, l), up = !!ft && k.id === ft.id, one = k.repeat === 'none', ed = ui.editing === k.id;
    return { key: k.id, time: C.hasTime(k) ? k.time : '', title, rep: rep(k), isDone: dn, open: !dn && d === ui.now && !ed, fill: dn ? '#3f78b8' : '#ffffff', line: dn ? 'line-through' : 'none',
      toggle: () => act({ type: 'toggleTask', id: k.id, day: d }), doneLabel: t.done + title, focusLabel: t.focusOn + title, removeLabel: t.remove + title, editLabel: t.change + title,
      focus: () => act({ type: 'focusOn', id: k.id }), focusText: up ? t.upNext : t.focus, focusLine: up ? '#b3222c' : '#22344f',
      ask: () => set({ asking: ui.asking === k.id ? null : k.id, editing: null }), asking: ui.asking === k.id, oneText: one ? t.yes : t.justDay,
      removeOne: () => { act(one ? { type: 'removeTask', id: k.id } : { type: 'skipDay', id: k.id, day: d }); set({ asking: null }); }, removeAll: () => { act({ type: 'removeTask', id: k.id }); set({ asking: null }); },
      editing: ed, editTitle: ui.editTitle, editTime: ui.editTime, onEditTitle: typed('editTitle'), onEditTime: typed('editTime'),
      edit: () => { set({ editing: ed ? null : k.id, asking: null, editTitle: title, editTime: C.hasTime(k) ? k.time : '' }); if (!ed) setTimeout(() => document.getElementById('edit-title')?.focus()); },
      saveEdit: e => { e.preventDefault(); act({ type: 'editTask', id: k.id, title: ui.editTitle, time: ui.editTime }); if (ui.editTitle.trim()) set({ editing: null }); } }; };
  const groups = cats.filter(c => ui.filter === 'all' || ui.filter === c.id).map(c => ({ ...c, tasks: list.filter(k => catOf(k) === c.id).map(row) })).filter(c => c.tasks.length);
  const first = Math.round((Date.UTC(ui.y, ui.m, 1) - C.MONDAY) / 864e5), from = first - C.wd(first), size = new Date(Date.UTC(ui.y, ui.m + 1, 0)).getUTCDate(), weeks = Math.ceil((first - from + size) / 7);
  const base = bday(S) && !(run && T.mode === 'focus') ? 'birthday' : run ? (T.mode === 'focus' ? MOVES.study : MOVES.rest)[T.nRound % 2] : !list.length ? 'calm' : !left.length ? 'proud' : 'normal', shown = ui.pose || base, wide = shown === 'lounge' || shown === 'strong', secs = C.timeLeft(T, Date.now()), total = S.settings.mins[T.mode] * 60;
  const title = d === ui.now ? (bday(S) ? t.bdayTitle : t.todayWord) : date.toLocaleDateString(loc(l), { weekday: 'long', timeZone: 'UTC' });
  return {
    title, heading: date.toLocaleDateString(loc(l), { weekday: d === ui.now ? 'long' : undefined, day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', ''), progress: list.length ? t.of(list.length - left.length, list.length) : t.freeDay,
    cats: [{ id: 'all', key: 'all', name: t.all, ...icon('squares-four', '#22344f'), color: '#ffffff' }, ...cats].map(c => ({ ...c, on: ui.filter === c.id, bg: c.color, line: ui.filter === c.id ? '#22344f' : 'transparent', left: left.filter(k => c.id === 'all' || catOf(k) === c.id).length, pick: () => set({ filter: c.id, cat: c.id === 'all' ? ui.cat : c.id }) })),
    adding: ui.adding, notAdding: !ui.adding, openCat: () => set({ adding: true }), closeCat: () => set({ adding: false, catDraft: '' }), catDraft: ui.catDraft, onCatDraft: typed('catDraft'),
    saveCat: e => { e.preventDefault(); act({ type: 'addCat', name: ui.catDraft, icon: ui.catIcon }); if (ui.catDraft.trim()) set({ adding: false, catDraft: '' }); },
    canRemoveCat: S.cats.some(c => c.id === ui.filter), removeCat: () => { const id = ui.filter, rest = S.cats.filter(c => c.id !== id); act({ type: 'removeCat', id }); set({ filter: 'all', cat: rest.some(c => c.id === ui.cat) ? ui.cat : rest[0] ? rest[0].id : 'other' }); },
    icons: C.ICON_NAMES.map((n, i) => ({ name: n.replaceAll('-', ' '), ...icon(n, INKS[i % 6]), on: ui.catIcon === n, bg: ui.catIcon === n ? '#ffe27a' : '#ffffff', pick: () => set({ catIcon: n }) })),
    dow: t.day, year: l === 'th' ? ui.y + 543 : ui.y, prevYear: () => jump(ui.y - 1, ui.m), nextYear: () => jump(ui.y + 1, ui.m),
    months: Array.from({ length: 12 }, (_, i) => ({ name: new Date(Date.UTC(2026, i, 1)).toLocaleDateString(l === 'th' ? 'th-TH' : 'en-US', { month: 'short', timeZone: 'UTC' }), on: i === ui.m, bg: i === ui.m ? '#ffe27a' : '#f6eedf', pick: () => jump(ui.y, i) })),
    cells: Array.from({ length: weeks * 7 }, (_, i) => { const x = from + i, dt = C.dateOf(x), its = C.onDay(S, x), chips = cats.map(g => { const mine = its.filter(k => catOf(k) === g.id), open = mine.some(k => !C.isDone(k, x)); return { n: mine.length, name: g.name, path: g.path, tint: g.tint, ink: open ? '#b3222c' : '#4c6683', fade: open ? 1 : 0.6 }; }).filter(g => g.n), n = its.filter(k => !C.isDone(k, x)).length, on = x === d;
      return { key: x, num: dt.getUTCDate(), on, chips: chips.slice(0, chips.length > 4 ? 3 : 4), extra: chips.length > 4 ? '+' + (chips.length - 3) : '', dim: dt.getUTCMonth() === ui.m ? 1 : 0.4, bg: on ? '#ffe27a' : x === ui.now ? '#eaf4fb' : '#ffffff', tilt: 'rotate(' + [-5, 4, 0, -3, 6][C.wd(x) % 5] + 'deg)', label: dt.toLocaleDateString(loc(l), { day: 'numeric', month: 'long', timeZone: 'UTC' }) + ', ' + (n ? t.left(n) : its.length ? t.allDone : t.free) + chips.map(g => ', ' + g.name + ' ' + g.n).join(''),
        pose: C.isBirthday(S, x) ? img('birthday') : !its.length ? '' : img(!n ? nth(SDONE, x) : x < ui.now ? 'cry' : nth(SNEXT, x)), pick: () => set({ day: x, asking: null, editing: null, y: dt.getUTCFullYear(), m: dt.getUTCMonth() }) }; }),
    draft: ui.draft, time: ui.time, repeat: ui.repeat, onDraft: typed('draft'), onTime: typed('time'), onRepeat: typed('repeat'), add: addTask, isCustom: ui.repeat === 'custom',
    pickDays: t.day.map((name, i) => { const on = ui.days.includes(i); return { name, on, bg: on ? '#22344f' : '#eaf0f6', fg: on ? '#ffffff' : '#22344f', flip: () => set({ days: on ? ui.days.filter(x => x !== i) : [...ui.days, i] }) }; }),
    formCats: cats.map(c => ({ ...c, on: ui.cat === c.id, line: ui.cat === c.id ? '#22344f' : 'transparent', pick: () => set({ cat: c.id }) })),
    groups, empty: !groups.length, px: wide ? '18.5px' : '11.8px', py: wide ? '20.7px' : '12.6px', pw: wide ? '59.2px' : '72.5px', ph: wide ? '68.8px' : '84.4px', say: words(t, ui.say), pose: img(shown), anim: ui.anim, poke: () => { if (busy) return; busy = true; setTimeout(() => { busy = false; }, 900); act({ type: 'poke' }); },
    note: S.note ?? t.noteText, onNote: e => act({ type: 'note', text: e.target.value }), rounds: t.rounds(S.rounds[ui.now] || 0), clock: clock(secs), ring: T.mode === 'focus' ? '#c0323a' : '#e9a92a', dash: Math.max(0.1, Math.min(100, 100 * secs / total)) + ' 200', focusing: T.mode === 'focus' ? (ft ? nameOf(ft.title, l) : t.pick) : t.rest,
    modes: ['focus', 'short', 'long'].map(m => ({ name: t[m], on: m === T.mode, bg: m === T.mode ? '#ffe27a' : '#f1efe8', pick: () => act({ type: 'mode', mode: m }) })), startText: run ? t.pause : secs < total ? t.go : t.start, startStop: () => act({ type: 'startStop' })
  };
}
const sw = (on, name, note, flip) => ({ key: name, on, name, note, bg: on ? '#3f78b8' : '#7f8fa5', side: on ? 'flex-end' : 'flex-start', flip });
const flip = k => () => act({ type: 'setting', key: k, value: !S.settings[k] });
function pomodoroVals(t, l) {
  const T = S.timer, f = T.mode === 'focus', n = T.nRound % 2, won = T.mode === 'long' && T.earned >= 4, ft = focusTask(S), name = f ? (ft ? nameOf(ft.title, l) : t.focusTitle) : won ? t.strong : t.resting[n], len = [...name].length;
  const secs = C.timeLeft(T, Date.now()), total = S.settings.mins[T.mode] * 60, mins = S.settings.mins, one = ui.pose ? ui.pose : bday(S) && !(f && T.running) ? 'birthday' : f ? MOVES.study[n] : won ? 'strong' : MOVES.rest[n], big = f && (!ui.pose || ui.pose !== 'strong');
  return {
    title: name, size: (len <= 18 ? 46 : len <= 36 ? 34 : 25) + 'px', ground: f ? '#fdfcf7' : '#fff4c9', pose: img(one), anim: ui.pose ? ui.anim : f ? 'sway' : 'breathe', px: big ? '28.1px' : '41.4px', py: big ? '29.6px' : '47.4px', pw: big ? '180.6px' : '153.9px', ph: big ? '210.2px' : '179.1px',
    ring: f ? '#c0323a' : '#e9a92a', dash: Math.max(0.1, Math.min(100, 100 * secs / total)) + ' 200', clock: clock(secs), say: ui.pose ? words(t, ui.say) : f ? (T.running ? t.studying : t.ready)[n] : t.restNote,
    startText: T.running ? t.pause : secs < total ? t.go : t.start, startStop: () => act({ type: 'startStop' }), skipText: f ? t.skip : t.toFocus, skip: () => act({ type: 'skip' }),
    modes: ['focus', 'short', 'long'].map(m => ({ name: t[m], on: m === T.mode, bg: { focus: '#ffd3da', short: '#d9e7c1', long: '#cfe6f2' }[m], line: m === T.mode ? '#22344f' : 'transparent', pick: () => act({ type: 'mode', mode: m }) })),
    berries: [0, 1, 2, 3].map(i => ({ o: i < T.earned ? 1 : 0.3, alt: i < T.earned ? t.yesGot : t.notYet })),
    lengths: ['focus', 'short', 'long'].map(m => ({ name: t[m], min: mins[m], less: () => act({ type: 'resize', mode: m, by: -1 }), more: () => act({ type: 'resize', mode: m, by: 1 }), lessLabel: t.less + t[m], moreLabel: t.longer + t[m] })),
    switches: [sw(S.settings.auto, t.auto, '', flip('auto')), sw(S.settings.call, t.call, '', flip('call'))]
  };
}
function settingsVals(t) {
  const label = k => (info.mac && t.swMac[k]) || t.sw[k]; // a Mac has its own words for some
  const s = S.settings, keys = ['pet', 'roam', 'onTop', 'widget', 'timer', 'remind', 'call'];
  return { title: t.settings, petPose: img(s.pet ? 'starry' : 'sleepy'), petOff: !s.pet, moveBg: s.pet ? '#b3222c' : '#6b7a8f', nextSpot: () => wesley.win('nextSpot'), birthday: s.birthday, onBirthday: e => act({ type: 'setting', key: 'birthday', value: e.target.value }), showData: () => wesley.win('data'), feedback: () => wesley.win('feedback'), quit: () => wesley.win('quit'), version: info.version, canUpdate: info.update.state !== 'off', upText: t.updates[info.update.state] || t.updates.idle, upNote: info.update.state === 'ready' ? t.updates.waiting(info.update.version) : info.update.state === 'newer' ? t.updates.out(info.update.version) : '', upBusy: ['checking', 'loading'].includes(info.update.state), upBg: ['ready', 'newer'].includes(info.update.state) ? '#ffe27a' : '#ffffff', update: () => wesley.win('update'),
    switches: [...keys.map(k => sw(s[k], ...label(k), flip(k))), ...(info.canAutostart ? [sw(info.autostart, ...label('autostart'), () => wesley.win('autostart', !info.autostart))] : [])] };
}
const vals = { today: todayVals, pomodoro: pomodoroVals, settings: settingsVals };
function go(p) { set({ page: p, menu: false }); document.querySelector('.page').scrollTop = 0; }
function paint() {
  const l = S.lang, t = TXT[l]; document.documentElement.lang = l;
  render(h('div', { class: 'shell' },
    topBar({ l, open: ui.menu, setOpen: menu => set({ menu }), page: ui.page, go, update: ['ready', 'newer'].includes(info.update.state) && info.update.state }),
    h('div', { class: 'page', key: ui.page }, views[ui.page]({ t, ...vals[ui.page](t, l) }))), root);
}

wesley.on('state', s => { const was = bday(S); S = s; draw(); if (!was && bday(S)) { greeted = 0; greet(); } });
wesley.on('info', i => { info = i; draw(); });
wesley.on('page', p => { if (PAGES.includes(p) && p !== ui.page) go(p); greet(); });
wesley.on('event', e => { if (e.type === 'poke' && e.from !== 'app') return; if (e.what === 'tray') return; react(reaction(e)); if (e.type === 'cheer' && bday(S)) confetti(); });
setInterval(() => {
  const d = today(); if (d !== ui.now) { const was = ui.now, dt = C.dateOf(d); set(ui.day === was ? { now: d, day: d, y: dt.getUTCFullYear(), m: dt.getUTCMonth() } : { now: d }); greet(); }
  if (S.timer.running) draw();
}, 500);
setInterval(() => { // little idle moods while he waits
  if (ui.page !== 'today' || S.timer.running || ui.pose || document.hidden || calmly() || bday(S)) return; // on a birthday the cake stays out all day
  const m = C.moods(S, new Date()), pool = [...m, 'calm', 'yawn', 'sleepy'], pose = pool[ui.nIdle++ % pool.length]; set({ pose, anim: 'breathe', ...(pose === 'cry' ? { say: { say: 'late' } } : {}) }); clearTimeout(t2); t2 = setTimeout(() => set({ pose: '' }), pose === 'calm' ? 220 : 4000);
}, 9000);
tuckAway(() => ui.menu, () => set({ menu: false }));
paint(); greet();
