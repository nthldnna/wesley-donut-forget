const test = require('node:test'), eq = require('node:assert/strict'), C = require('../app/core.js');
const at = (y, m, d, h = 9, n = 0) => new Date(y, m - 1, d, h, n);
const run = (s, ...as) => as.reduce((x, a) => C.reduce(x, a, a.now ?? 0).state, s);
const T = C.dayOf(at(2026, 12, 29));
test('days follow the local calendar', () => { eq.equal(T, 1); eq.equal(C.wd(T), 1); eq.equal(C.dayOf(at(2026, 12, 29, 0, 1)), 1); eq.equal(C.dayOf(at(2026, 12, 29, 23, 59)), 1); eq.equal(C.dateOf(C.dayOf(at(2028, 2, 29))).toISOString().slice(0, 10), '2028-02-29'); });
test('repeats', () => {
  const k = r => ({ day: T, repeat: r, days: [1, 3], done: {}, skip: {} }), hits = r => [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(d => C.occurs(k(r), d));
  eq.deepEqual(hits('none'), [1]); eq.deepEqual(hits('daily'), [1, 2, 3, 4, 5, 6, 7, 8]); eq.deepEqual(hits('weekdays'), [1, 2, 3, 4, 7, 8]); eq.deepEqual(hits('weekly'), [1, 8]); eq.deepEqual(hits('custom'), [1, 3, 8]);
});
test('add, tick per day, edit, skip, remove', () => {
  let s = run(C.fresh(), { type: 'addTask', title: ' Skincare ', day: T, repeat: 'daily', time: '21:30', cat: 'self' }); const id = s.tasks[0].id;
  eq.equal(s.tasks[0].title, 'Skincare'); s = run(s, { type: 'toggleTask', id, day: T }); eq.equal(C.leftOn(s, T).length, 0); eq.equal(C.leftOn(s, T + 1).length, 1);
  s = run(s, { type: 'skipDay', id, day: T + 1 }, { type: 'editTask', id, title: 'Bed', time: '' }); eq.equal(C.onDay(s, T + 1).length, 0); eq.equal(s.tasks[0].time, '--:--'); eq.ok(s.tasks[0].done[T]);
  eq.equal(run(s, { type: 'removeTask', id }).tasks.length, 0);
});
test('empty names and missing days are refused kindly', () => { for (const a of [{ title: ' ' }, { title: 'x', repeat: 'custom', days: [] }]) { const r = C.reduce(C.fresh(), { type: 'addTask', day: T, ...a }); eq.equal(r.state.tasks.length, 0); eq.equal(r.events[0].type, 'say'); } });
test('celebrations and hovers take turns', () => {
  let s = C.fresh(); const k = [], h = []; for (let i = 0; i < 5; i++) s = run(s, { type: 'addTask', title: 't' + i, day: T });
  for (const x of s.tasks) { const r = C.reduce(s, { type: 'toggleTask', id: x.id, day: T }); s = r.state; k.push(r.events[0].k); } eq.deepEqual(k, [0, 1, 2, 3, 0]);
  for (let i = 0; i < 5; i++) { const r = C.reduce(s, { type: 'poke' }); s = r.state; h.push(r.events[0].k); } eq.deepEqual(h, [0, 1, 2, 3, 0]);
});
test('pomodoro: pause, finish, donuts, long break', () => {
  let s = run(C.fresh(), { type: 'startStop', now: 1e6 }); eq.equal(C.timeLeft(s.timer, 1e6 + 6e4), 1440);
  s = run(s, { type: 'startStop', now: 1e6 + 6e4 }); eq.equal(s.timer.left, 1440); s = run(s, { type: 'startStop', now: 2e6 }); eq.equal(C.reduce(s, { type: 'tick' }, 2e6 + 1439e3).state, s);
  let now = 2e6 + 1440e3; const modes = [];
  for (let i = 0; i < 4; i++) { s = run(s, { type: 'tick', now }); modes.push(s.timer.mode); eq.equal(s.timer.running, false); s = run(s, { type: 'startStop', now }); now += 3e6; s = run(s, { type: 'tick', now }); eq.equal(s.timer.mode, 'focus'); s = run(s, { type: 'startStop', now }); now += 3e6; }
  eq.deepEqual(modes, ['short', 'short', 'short', 'long']); eq.equal(s.timer.earned, 0); eq.equal(s.timer.nRound, 4); eq.equal(Object.values(s.rounds).reduce((a, b) => a + b), 4);
});
test('skipping earns nothing; auto keeps going', () => { let s = run(C.fresh(), { type: 'skip' }); eq.equal(s.timer.earned, 0); eq.equal(s.timer.mode, 'short'); s = run(C.fresh(), { type: 'setting', key: 'auto', value: true }, { type: 'startStop', now: 0 }, { type: 'tick', now: 1500e3 }); eq.ok(s.timer.running); eq.equal(C.timeLeft(s.timer, 1500e3), 300); });
test('lengths stay sensible and do not reset a paused round', () => { let s = C.fresh(); for (let i = 0; i < 40; i++) s = run(s, { type: 'resize', mode: 'focus', by: -1 }); eq.equal(s.settings.mins.focus, 5); eq.equal(s.timer.left, 300); s = run(s, { type: 'startStop', now: 0 }, { type: 'startStop', now: 1e4 }, { type: 'resize', mode: 'focus', by: 1 }); eq.equal(s.timer.left, 290); });
test('reminders fire once, also over midnight, and ignore done tasks', () => {
  let s = run(C.fresh(), { type: 'addTask', title: 'a', day: T, time: '11:30' }, { type: 'addTask', title: 'b', day: T + 1, time: '00:00' }, { type: 'addTask', title: 'c', day: T, time: '' });
  const x = at(2026, 12, 29, 11, 30).getTime(), m = at(2026, 12, 30, 0, 0).getTime(), n = (s, a, b) => C.due(s, a, b).map(k => k.title);
  eq.deepEqual(n(s, x - 5e3, x + 5e3), ['a']); eq.deepEqual(n(s, x + 5e3, x + 15e3), []); eq.deepEqual(n(s, m - 5e3, m + 5e3), ['b']); eq.deepEqual(n(s, x - 5e3, x + 9e6), []);
  eq.deepEqual(n(run(s, { type: 'toggleTask', id: 1, day: T }), x - 5e3, x + 5e3), []);
});
test('moods fit the moment', () => {
  const s = run(C.fresh(), { type: 'addTask', title: 'a', day: T, time: '11:30' }, { type: 'setting', key: 'birthday', value: '1999-12-29' });
  eq.deepEqual(C.moods(s, at(2026, 12, 29, 10)), ['birthday']); eq.ok(C.moods(s, at(2026, 12, 29, 11, 20)).includes('scared')); eq.ok(C.moods(s, at(2026, 12, 29, 12)).includes('cry')); eq.ok(C.moods(s, at(2026, 12, 31, 9)).includes('angry'));
  eq.ok(!C.moods(run(C.fresh(), { type: 'addTask', title: 'a', day: T }), at(2026, 12, 29, 15)).includes('cry'));
});
test('repair survives junk', () => { for (const j of [null, 4, [], { tasks: 'x', settings: null, timer: 3 }, { tasks: [null, { title: 'a', day: 1, id: 9 }] }]) { const s = C.repair(j); eq.ok(s.settings.mins.focus); eq.ok(Array.isArray(s.tasks)); C.moods(s, new Date()); } eq.equal(C.repair({ tasks: [{ title: 'a', day: 1, id: 9 }] }).nextId, 10); });
test('a list saved by version 1.0 opens with everything kept, plus the new timer card', () => { const o = run(C.fresh(), { type: 'addTask', title: 'Old task', day: T }, { type: 'setting', key: 'widget', value: false }); delete o.settings.timer; const s = C.repair(JSON.parse(JSON.stringify(o))); eq.equal(s.tasks[0].title, 'Old task'); eq.equal(s.settings.widget, false); eq.equal(s.settings.timer, true); eq.equal(run(s, { type: 'setting', key: 'timer', value: false }).settings.timer, false); });
test('Wesley and his bubble stay on screen', () => {
  for (const wa of [{ x: 0, y: 0, width: 1920, height: 1040 }, { x: 0, y: 0, width: 1280, height: 680 }, { x: -1600, y: 40, width: 1600, height: 860 }]) for (const w of [null, { x: wa.x + wa.width - 284, y: wa.y + 206, width: 252 }]) for (let n = 0; n < 4; n++) {
    const p = C.spotAt(n, wa, w), q = C.petWindow(p, wa); eq.equal(q.bounds.x + q.petX, p.x); eq.equal(q.bounds.y + q.petY, p.y);
    const bx = q.bounds.x + q.bubX; eq.ok(bx >= wa.x && bx + C.BUB.w <= wa.x + wa.width, JSON.stringify([wa, n, q])); eq.ok(q.bubX >= 0 && q.bubX + C.BUB.w <= C.WIN.width && q.petX >= 0 && q.petX + C.PET.w <= C.WIN.width);
  }
});
test('birthdays come every year, 29 February too', () => {
  const s = b => run(C.fresh(), { type: 'setting', key: 'birthday', value: b }), on = (b, ...d) => C.isBirthday(s(b), C.dayOf(at(...d)));
  eq.ok(on('1999-12-29', 2026, 12, 29)); eq.ok(!on('1999-12-29', 2026, 12, 30)); eq.ok(!on('', 2026, 12, 29));
  eq.ok(on('2000-02-29', 2027, 2, 28)); eq.ok(!on('2000-02-29', 2027, 3, 1)); eq.ok(on('2000-02-29', 2028, 2, 29)); eq.ok(!on('2000-02-29', 2028, 2, 28)); eq.ok(on('2000-02-28', 2028, 2, 28));
});
test('old category pictures become icons, once', async () => {
  const { PATHS } = await import('../app/icons.js'); eq.ok(C.ICON_NAMES.length >= 60); for (const n of C.ICON_NAMES) eq.ok(PATHS[n], n);
  const old = { v: 1, cats: [{ id: 'work', name: { en: 'Work', th: 'งาน' }, icon: 'pencil' }, { id: 'home', name: { en: 'Home', th: 'บ้าน' }, icon: 'basket' }, { id: 'c5', name: 'Art', icon: 'pencil' }, { id: 'c6', name: 'Bills', icon: 'wallet' }, { id: 'c7', name: 'Odd', icon: 'nope' }], tasks: [] };
  const s = C.repair(old); eq.deepEqual(s.cats.map(c => c.icon), ['briefcase', 'house', 'pencil-simple', 'wallet', 'calendar-blank']); eq.equal(s.cats[2].name, 'Art'); eq.deepEqual(C.repair(s), s);
});
