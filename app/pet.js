import { template, render } from './runtime.js';
import { img, calmly, MOVES, reaction, words, nameOf, clock, today, focusTask, bday, confetti, TXT } from './common.js';
const C = window.Core, view = await template('pet'), root = document.getElementById('root');
let S = (await wesley.get()).state, place = { side: 'above', petX: C.BUB.w, petY: C.BUB.h, bubX: 0, spot: 0 }, hover = false, menu = false, act = null, idle = '', timer, press = null, solid = false, poked = 0;
const SPOT = { 0: ['lounge', 'breathe'], 1: ['sleepy', 'breathe'], 2: ['normal', 'peek'], 3: ['music', 'sway'], custom: ['normal', 'breathe'] };

function draw() {
  const t = TXT[S.lang], T = S.timer, d = today(), run = T.running, spot = SPOT[place.spot], out = place.spot !== 2 || hover || menu || act;
  const base = bday(S) && !(run && T.mode === 'focus') ? ['birthday', place.spot === 2 ? 'peek' : 'sway'] : run ? [(T.mode === 'focus' ? MOVES.study : MOVES.rest)[T.nRound % 2], T.mode === 'focus' ? 'sway' : 'breathe'] : spot;
  let [pose, anim] = place.walking ? ['happy', 'wiggle'] : act && act.pose ? [act.pose, act.move] : idle ? [idle, 'breathe'] : base;
  if (place.spot === 2 && !place.walking) anim = out ? (anim === 'peek' ? 'breathe' : anim) : 'peek';
  const next = C.leftOn(S, d)[0], hi = act && act.say === 'hi';
  const say = menu ? t.menuQ : !act ? '' : hi ? (act.n === 0 ? (bday(S) ? t.bday : next ? t.nextIs(C.hasTime(next) ? next.time : '', nameOf(next.title, S.lang)) : t.noNext) : t.petHi[act.n]) : words(t, act);
  document.documentElement.lang = S.lang;
  render(view({ t, pose: img(pose), anim, say, menu, talking: !!say && !place.walking, bubX: place.bubX + 'px', bubY: place.side === 'above' ? 'bottom: ' + (C.PET.h - 4) + 'px' : 'top: 12px', petX: place.petX + 'px', petY: place.petY + 'px', clock: run ? clock(C.timeLeft(T, Date.now())) : '',
    pomoText: run ? t.pause : T.left < S.settings.mins[T.mode] * 60 ? t.go : t.pomoStart, pomo: () => { if (!run && T.mode !== 'focus') wesley.act({ type: 'mode', mode: 'focus' }); wesley.act({ type: 'startStop' }); menu = false; draw(); }, list: () => { wesley.win('open', 'today'); menu = false; draw(); }, hide: () => wesley.act({ type: 'setting', key: 'pet', value: false }),
    toggle: e => { e.preventDefault(); menu = !menu; draw(); }, key: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); menu = !menu; draw(); } if (e.key === 'Escape') { menu = false; draw(); } },
    down: e => { if (e.button) return; press = { x: e.screenX, y: e.screenY }; e.currentTarget.setPointerCapture(e.pointerId); },
    drag: e => { if (!press) return; if (!press.on && Math.hypot(e.screenX - press.x, e.screenY - press.y) > 5) { press.on = true; menu = false; wesley.win('grab'); } if (press.on) wesley.win('drag'); },
    up: () => { if (!press) return; if (press.on) wesley.win('drop'); else menu = !menu; press = null; draw(); }
  }), root);
}
function show(r) { clearTimeout(timer); act = { ...r, move: '' }; idle = ''; draw(); setTimeout(() => { if (act) { act.move = r.move; draw(); } }, 40); timer = setTimeout(() => { act = null; draw(); }, r.ms || (r.say === 'hi' ? 3500 : 5000)); }
// Only Wesley and his bubble catch the mouse; everywhere else clicks pass through to the desktop.
addEventListener('mousemove', e => {
  const hit = !!press || !!document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-hit]');
  if (hit !== solid) { solid = hit; wesley.win('solid', hit); }
  const on = hit && !place.walking; if (on && !hover && !press) { hover = true; if (!menu && Date.now() - poked > 900) { poked = Date.now(); wesley.act({ type: 'poke' }); } draw(); } else if (!hit && hover) away();
});
function away() { hover = false; if (menu) setTimeout(() => { if (!hover) { menu = false; draw(); } }, 1200); draw(); }
document.addEventListener('mouseleave', () => { if (press) return; if (solid) { solid = false; wesley.win('solid', false); } if (hover) away(); });
const party = () => { show({ pose: 'birthday', move: 'jump', say: 'bday', ms: 8000 }); confetti(40); };
wesley.on('state', s => { const was = bday(S); S = s; draw(); if (!was && bday(S)) party(); });
wesley.on('pet', p => { place = p; draw(); }); wesley.win('ready'); // now listening: ask where he is
wesley.on('event', e => { const mine = e.from === 'pet' || e.type === 'cheer' || e.type === 'due' || e.call; if (mine && !(e.type === 'say' && ['study', 'breaking', 'paused'].includes(e.what) && !TXT[S.lang][e.what])) show(reaction(e)); if (e.type === 'cheer' && bday(S)) confetti(40); });
let day = today(); setInterval(() => { if (S.timer.running) draw(); if (today() !== day) { day = today(); draw(); if (bday(S)) party(); } }, 500);
let n = 0; setInterval(() => {
  if (S.timer.running || act || hover || menu || press || place.walking || calmly() || bday(S)) return;
  const pool = [...C.moods(S, new Date()), ...(place.spot === 2 || place.spot === 'custom' ? ['calm'] : []), 'yawn', 'sleepy']; idle = pool[n++ % pool.length]; draw(); setTimeout(() => { idle = ''; draw(); }, idle === 'calm' ? 220 : 5000);
}, 25000);
draw();
if (bday(S)) setTimeout(party, 1200);
