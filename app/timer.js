import { template } from './runtime.js';
import { card } from './bar.js';
import { img, MOVES, nameOf, clock, focusTask, bday, TXT } from './common.js';
const C = window.Core, paint = card('pomodoro', await template('timer'), () => draw());
let S = (await wesley.get()).state;
function draw() {
  const l = S.lang, t = TXT[l], T = S.timer, f = T.mode === 'focus', n = T.nRound % 2, ft = focusTask(S), secs = C.timeLeft(T, Date.now()), total = S.settings.mins[T.mode] * 60;
  paint(l, { clock: clock(secs), dash: Math.max(0.1, Math.min(100, 100 * secs / total)) + ' 200', ring: f ? '#c0323a' : '#e9a92a', mini: img(bday(S) && !f ? 'birthday' : (f ? MOVES.study : MOVES.rest)[n]), doing: f ? (ft ? nameOf(ft.title, l) : t.focusTitle) : t[T.mode],
    startText: T.running ? t.pause : secs < total ? t.resume : t.start, startStop: () => wesley.act({ type: 'startStop' }), skipText: t.skipShort, skip: () => wesley.act({ type: 'skip' }),
    donuts: [0, 1, 2, 3].map(i => i < T.earned ? 1 : 0.25), earnedLabel: t.earned + ': ' + T.earned, openLabel: t.openTimer, open: () => wesley.win('open', 'pomodoro') });
}
wesley.on('state', s => { S = s; draw(); });
setInterval(() => { if (S.timer.running) draw(); }, 500);
draw(); document.fonts.ready.then(draw);
