// All the rules of the app, with no window or file access, so they can be tested alone.
// Days are whole numbers counted from Monday 28 December 2026, in the user's local calendar.
(function (root) {
  const MONDAY = Date.UTC(2026, 11, 28), DAY_MS = 864e5;
  const wd = d => ((d % 7) + 7) % 7;
  const dayOf = date => Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - MONDAY) / DAY_MS);
  const dateOf = d => new Date(MONDAY + d * DAY_MS); // read with getUTC...
  const hhmm = date => String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
  const occurs = (k, d) => d >= k.day && !(k.skip || {})[d] && (k.repeat === 'none' ? d === k.day : k.repeat === 'daily' ? true : k.repeat === 'weekdays' ? wd(d) < 5 : k.repeat === 'weekly' ? wd(d) === wd(k.day) : k.days.includes(wd(d)));
  const isDone = (k, d) => !!k.done[d];
  const hasTime = k => /^\d\d:\d\d$/.test(k.time);
  const byTime = (a, b) => (hasTime(a) ? a.time : '99') < (hasTime(b) ? b.time : '99') ? -1 : 1;
  const onDay = (s, d) => s.tasks.filter(k => occurs(k, d)).sort(byTime);
  const leftOn = (s, d) => onDay(s, d).filter(k => !isDone(k, d));

  const ICON_NAMES = 'briefcase laptop phone envelope calendar-blank chart-bar money shopping-cart bag credit-card wallet books book-open graduation-cap pencil-simple note-pencil palette music-notes guitar camera game-controller film-slate house broom basket cooking-pot fork-knife coffee wine cake cookie bread orange barbell person-simple-run soccer-ball bicycle drop hand-soap bathtub tooth pill stethoscope heart sparkle bed potted-plant flower plant dog cat paw-print airplane-tilt car suitcase-rolling umbrella gift confetti star lightbulb wrench key baby users globe-hemisphere-east'.split(' ');
  // Lists saved before version 1.6 used eight pictures; each becomes its nearest icon.
  const OLD_ICONS = { pencil: 'pencil-simple', book: 'book-open', soap: 'hand-soap', pillow: 'bed', milk: 'coffee' }, OLD_START = { work: ['pencil', 'briefcase'], study: ['book', 'books'], home: ['basket', 'house'], self: ['soap', 'bathtub'] };
  const newIcon = (c, old) => { const st = old && OLD_START[c.id]; return st && st[0] === c.icon ? st[1] : (old && OLD_ICONS[c.icon]) || (ICON_NAMES.includes(c.icon) ? c.icon : 'calendar-blank'); };
  const REPEATS = ['none', 'daily', 'weekdays', 'weekly', 'custom'];
  const fresh = () => ({
    v: 2, nextId: 1, lang: 'en', note: null,
    cats: [{ id: 'work', name: { en: 'Work', th: 'งาน' }, icon: 'briefcase' }, { id: 'study', name: { en: 'Study', th: 'เรียน' }, icon: 'books' }, { id: 'home', name: { en: 'Home', th: 'บ้าน' }, icon: 'house' }, { id: 'self', name: { en: 'Self care', th: 'ดูแลตัวเอง' }, icon: 'bathtub' }],
    tasks: [], rounds: {},
    turns: { done: 0, hover: 0, spot: 0 },
    timer: { mode: 'focus', running: false, left: 1500, endsAt: 0, earned: 0, nRound: 0, focusId: null },
    settings: { pet: true, roam: true, onTop: true, widget: true, timer: true, remind: true, auto: false, call: true, birthday: '', mins: { focus: 25, short: 5, long: 15 } },
    places: {}
  });
  // Fills in anything an older or damaged file is missing.
  const repair = raw => {
    const f = fresh(), o = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}; raw = o(raw);
    const s = { ...f, ...raw, turns: { ...f.turns, ...o(raw.turns) }, timer: { ...f.timer, ...o(raw.timer) }, rounds: o(raw.rounds), places: o(raw.places), settings: { ...f.settings, ...o(raw.settings), mins: { ...f.settings.mins, ...o(o(raw.settings).mins) } } };
    s.cats = Array.isArray(raw.cats) ? raw.cats.filter(c => c && c.id && c.name).map(c => ({ ...c, icon: newIcon(c, !(raw.v >= 2)) })) : f.cats;
    s.v = 2;
    s.tasks = (Array.isArray(raw.tasks) ? raw.tasks : []).filter(k => k && Number.isInteger(k.day) && k.title).map(k => ({ cat: 'other', time: '--:--', ...k, repeat: REPEATS.includes(k.repeat) ? k.repeat : 'none', days: Array.isArray(k.days) ? k.days : [], done: o(k.done), skip: o(k.skip) }));
    s.nextId = Math.max(1, Number(raw.nextId) || 1, ...s.tasks.map(k => Number(k.id) + 1 || 1));
    if (s.lang !== 'th') s.lang = 'en';
    return s;
  };

  const timeLeft = (t, now) => t.running ? Math.max(0, Math.ceil((t.endsAt - now) / 1000)) : t.left;
  const setMode = (s, mode, running, now) => { const left = s.settings.mins[mode] * 60; return { ...s, timer: { ...s.timer, mode, left, running, endsAt: running ? now + left * 1000 : 0 } }; };
  const leave = (s, finished, now) => {
    const t = s.timer, run = s.settings.auto && (finished || t.running);
    if (t.mode !== 'focus') { const n = { ...s, timer: { ...t, earned: t.mode === 'long' ? 0 : t.earned, nRound: t.nRound + 1 } }; return setMode(n, 'focus', run, now); }
    const d = dayOf(new Date(now)), earned = finished ? Math.min(4, t.earned + 1) : t.earned;
    const n = { ...s, rounds: finished ? { ...s.rounds, [d]: (s.rounds[d] || 0) + 1 } : s.rounds, timer: { ...t, earned } };
    return setMode(n, earned >= 4 ? 'long' : 'short', run, now);
  };

  // One change in, new state and what Wesley should react to out.
  const reduce = (s, a, now = Date.now()) => {
    const same = { state: s, events: [] }, ok = (state, ...events) => ({ state, events }), t = s.timer;
    const task = s.tasks.find(k => k.id === a.id), setTask = p => s.tasks.map(k => k.id === a.id ? { ...k, ...p } : k);
    const title = x => String(x ?? '').trim().slice(0, 200), time = x => /^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : '--:--';
    const cheer = more => { const k = s.turns.done % 4; return [{ ...s.turns, done: k + 1 }, { type: 'cheer', k, ...more }]; };
    switch (a.type) {
      case 'addTask': {
        const name = title(a.title); if (!name) return ok(s, { type: 'say', what: 'noName' });
        const repeat = REPEATS.includes(a.repeat) ? a.repeat : 'none', days = [...new Set(a.days || [])].filter(d => d >= 0 && d < 7);
        if (repeat === 'custom' && !days.length) return ok(s, { type: 'say', what: 'noDays' });
        if (!Number.isInteger(a.day)) return same;
        const n = { ...s, nextId: s.nextId + 1, tasks: [...s.tasks, { id: s.nextId, day: a.day, cat: String(a.cat || 'other'), time: time(a.time), title: name, repeat, days, done: {}, skip: {} }] };
        return ok(n, { type: 'say', what: leftOn(n, a.day).length > 8 ? 'busy' : 'saved' });
      }
      case 'editTask': { const name = title(a.title); if (!task) return same; return name ? ok({ ...s, tasks: setTask({ title: name, time: time(a.time) }) }, { type: 'say', what: 'saved' }) : ok(s, { type: 'say', what: 'noName' }); }
      case 'toggleTask': {
        if (!task || !occurs(task, a.day)) return same;
        const done = { ...task.done }; if (done[a.day]) delete done[a.day]; else done[a.day] = true;
        const n = { ...s, tasks: setTask({ done }) }; if (!done[a.day]) return ok(n);
        const rest = leftOn(n, a.day).length, [turns, e] = cheer({ what: rest ? 'more' : 'full', n: rest });
        return ok({ ...n, turns }, e);
      }
      case 'removeTask': return task ? ok({ ...s, tasks: s.tasks.filter(k => k.id !== a.id), timer: { ...t, focusId: t.focusId === a.id ? null : t.focusId } }) : same;
      case 'skipDay': return task ? ok({ ...s, tasks: setTask({ skip: { ...task.skip, [a.day]: true } }) }) : same;
      case 'addCat': {
        const name = title(a.name).slice(0, 24); if (!name) return ok(s, { type: 'say', what: 'noName' });
        return ok({ ...s, nextId: s.nextId + 1, cats: [...s.cats, { id: 'c' + s.nextId, name, icon: ICON_NAMES.includes(a.icon) ? a.icon : 'star' }] }, { type: 'say', what: 'newCatDone' });
      }
      case 'removeCat': return ok({ ...s, cats: s.cats.filter(c => c.id !== a.id) });
      case 'note': return ok({ ...s, note: String(a.text).slice(0, 2000) });
      case 'lang': return ok({ ...s, lang: a.lang === 'th' ? 'th' : 'en' });
      case 'setting': {
        if (a.key === 'birthday') return ok({ ...s, settings: { ...s.settings, birthday: /^\d{4}-\d\d-\d\d$/.test(a.value) ? a.value : '' } });
        if (!['pet', 'roam', 'onTop', 'widget', 'timer', 'remind', 'auto', 'call'].includes(a.key)) return same;
        return ok({ ...s, settings: { ...s.settings, [a.key]: !!a.value } });
      }
      case 'poke': { const k = s.turns.hover % 4; return ok({ ...s, turns: { ...s.turns, hover: k + 1 } }, { type: 'poke', k }); }
      case 'focusOn': return task ? ok(setMode({ ...s, timer: { ...t, focusId: a.id } }, 'focus', true, now), { type: 'say', what: 'study' }) : same;
      case 'startStop': {
        if (t.running) return ok({ ...s, timer: { ...t, running: false, left: timeLeft(t, now), endsAt: 0 } }, { type: 'say', what: 'paused' });
        return ok({ ...s, timer: { ...t, running: true, endsAt: now + t.left * 1000 } }, { type: 'say', what: t.mode === 'focus' ? 'study' : 'breaking' });
      }
      case 'mode': return ['focus', 'short', 'long'].includes(a.mode) ? ok(setMode(s, a.mode, false, now), ...(t.running && t.mode === 'focus' ? [{ type: 'say', what: 'cancelled' }] : [])) : same;
      case 'skip': return ok(leave(s, false, now), ...(t.running && t.mode === 'focus' ? [{ type: 'say', what: 'cancelled' }] : []));
      case 'resize': {
        if (!s.settings.mins[a.mode]) return same;
        const by = a.mode === 'short' ? 1 : 5, was = s.settings.mins[a.mode], v = Math.min(90, Math.max(a.mode === 'short' ? 1 : 5, was + (a.by < 0 ? -by : by)));
        const n = { ...s, settings: { ...s.settings, mins: { ...s.settings.mins, [a.mode]: v } } };
        return ok(t.mode === a.mode && !t.running && t.left === was * 60 ? { ...n, timer: { ...t, left: v * 60 } } : n);
      }
      case 'tick': {
        if (!t.running || timeLeft(t, now) > 0) return same;
        const n = leave(s, true, now); if (t.mode !== 'focus') return ok(n, { type: 'say', what: 'backUp', call: true });
        const [turns, e] = cheer({ what: 'up', call: true }); return ok({ ...n, turns }, e);
      }
    }
    return same;
  };

  // Tasks whose time passed between two checks; a long sleep only reports the last ten minutes.
  const due = (s, from, to) => {
    const out = []; from = Math.max(from, to - 6e5);
    for (const d of new Set([dayOf(new Date(from)), dayOf(new Date(to))])) for (const k of leftOn(s, d)) {
      if (!hasTime(k)) continue; const u = dateOf(d), [h, m] = k.time.split(':'), at = new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), +h, +m).getTime();
      if (at > from && at <= to) out.push(k);
    }
    return out;
  };

  // A 29 February birthday is kept on the 28th in the years without one.
  const isBirthday = (s, d) => { if (!s.settings.birthday) return false; const on = x => dateOf(x).toISOString().slice(5, 10), b = s.settings.birthday.slice(5); return on(d) === b || (b === '02-29' && on(d) === '02-28' && on(d + 1) !== '02-29'); };
  // Moods that fit the moment, most important first. Wesley mixes these with his ordinary idle ones.
  const moods = (s, date) => {
    const d = dayOf(date), now = hhmm(date), h = date.getHours(), left = leftOn(s, d), out = [];
    if (isBirthday(s, d)) out.push('birthday');
    if (s.tasks.some(k => k.repeat === 'none' && k.day <= d - 2 && !isDone(k, k.day) && !(k.skip || {})[k.day])) out.push('angry');
    if (left.some(k => hasTime(k) && k.time < now)) out.push('cry');
    const soon = new Date(date.getTime() + 9e5); if (left.some(k => hasTime(k) && k.time >= now && (dayOf(soon) > d || k.time <= hhmm(soon)))) out.push('scared');
    if (left.length > 8) out.push('dizzy');
    if (h === 12) out.push('hungry');
    if (wd(d) === 0 && h < 11) out.push('starry');
    if (!onDay(s, d).length && wd(d) > 4) out.push('sick');
    return out;
  };

  // Where Wesley rests: four spots inside the usable screen area (wa). Sizes are his picture's.
  const PET = { w: 122, h: 142 }, BUB = { w: 188, h: 200 }, GAP = 32, WIN = { width: BUB.w + GAP + PET.w, height: BUB.h + PET.h };
  const clamp = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v));
  const spotAt = (n, wa, widget) => n === 1 ? { x: wa.x + wa.width - PET.w - 40, y: wa.y + wa.height - PET.h + 4 } : n === 2 ? { x: wa.x, y: Math.round(wa.y + wa.height * 0.45) }
    : n === 3 ? (widget ? { x: Math.round(widget.x + widget.width / 2 - PET.w / 2), y: widget.y + 10 - PET.h } : { x: Math.round(wa.x + wa.width / 2 - PET.w / 2), y: wa.y + wa.height - PET.h + 4 }) : { x: wa.x + 48, y: wa.y + wa.height - PET.h + 4 };
  // The see-through window around Wesley, with room for his speech bubble on whichever side fits.
  const petWindow = (p, wa) => {
    const above = p.y - wa.y >= BUB.h, right = p.x + PET.w + BUB.w <= wa.x + wa.width;
    if (above) { const bx = clamp(p.x + PET.w / 2 - BUB.w / 2, wa.x + 6, wa.x + wa.width - BUB.w - 6), x = Math.min(bx, p.x) - 20; return { bounds: { x: Math.round(x), y: Math.round(p.y - BUB.h), ...WIN }, side: 'above', petX: Math.round(p.x - x), petY: BUB.h, bubX: Math.round(bx - x) }; }
    return { bounds: { x: Math.round(right ? p.x : p.x - BUB.w - GAP), y: Math.round(p.y), ...WIN }, side: right ? 'right' : 'left', petX: right ? 0 : BUB.w + GAP, petY: 0, bubX: right ? PET.w : GAP - 8 };
  };

  const api = { MONDAY, wd, dayOf, dateOf, hhmm, occurs, isDone, hasTime, onDay, leftOn, ICON_NAMES, fresh, repair, timeLeft, reduce, due, moods, isBirthday, PET, BUB, WIN, clamp, spotAt, petWindow };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Core = api;
})(globalThis);
