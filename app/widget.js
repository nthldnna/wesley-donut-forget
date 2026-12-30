import { template } from './runtime.js';
import { card } from './bar.js';
import { nameOf, today, TXT } from './common.js';
const C = window.Core, paint = card('today', await template('widget'), () => draw()), SHOW = 3;
const fresh = new Set(); // just ticked: stays a moment, crossed out, so a slip can be undone
let S = (await wesley.get()).state;
function draw() {
  const l = S.lang, t = TXT[l], d = today(), all = C.onDay(S, d), left = C.leftOn(S, d), list = all.filter(k => !C.isDone(k, d) || fresh.has(k.id)).slice(0, SHOW), rest = left.filter(k => !list.includes(k)).length;
  paint(l, { count: all.length ? all.length - left.length + '/' + all.length : '', progress: all.length ? t.of(all.length - left.length, all.length) : t.freeDay, quiet: list.length ? '' : all.length ? t.full : t.noNext, full: rest ? t.andMore(rest) : t.full2, open: () => wesley.win('open', 'today'),
    rows: list.map(k => { const on = C.isDone(k, d), title = nameOf(k.title, l); return { key: k.id, time: C.hasTime(k) ? k.time : '', title, on, label: t.done + title, fill: on ? '#3f78b8' : '#ffffff', line: on ? 'line-through' : 'none',
      toggle: () => { if (!on) { fresh.add(k.id); setTimeout(() => { fresh.delete(k.id); draw(); }, 4000); } wesley.act({ type: 'toggleTask', id: k.id, day: d }); } }; }) });
}
wesley.on('state', s => { S = s; draw(); });
let was = today(); setInterval(() => { if (today() !== was) { was = today(); draw(); } }, 15000);
draw(); document.fonts.ready.then(draw);
