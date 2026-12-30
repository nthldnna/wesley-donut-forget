const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, nativeImage, net, protocol, screen, shell, systemPreferences } = require('electron');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), Core = require('./app/core.js'), Moved = require('./app/moved.js');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (!app.requestSingleInstanceLock()) { app.quit(); return; }
const MAC = process.platform === 'darwin';
if (!MAC) app.setAppUserModelId(app.isPackaged ? 'app.wesley.todo' : 'app.wesley.todo.dev'); // a test run must not share the real app's name and icon on the taskbar

const APP = path.join(__dirname, 'app'), FILE = path.join(app.getPath('userData'), 'wesley.json'), BACKUP = path.join(app.getPath('userData'), 'wesley.backup.json');
const TXT = {
  en: { open: 'Open my list', pomo: 'Pomodoro', pet: 'Wesley on the desktop', widget: 'Today list on the desktop', timer: 'Pomodoro timer on the desktop', quit: 'Quit', update: 'Restart to update', newer: 'Get the new version', up: 'Focus round done!', upBody: 'You earned a donut. Time for a break.', back: 'Break is over', backBody: 'Ready for the next round?', due: "It's time!", tip: 'Wesley Donut Forget' },
  th: { open: 'เปิดรายการของฉัน', pomo: 'โพโมโดโร', pet: 'เวสลีย์บนเดสก์ท็อป', widget: 'รายการวันนี้บนเดสก์ท็อป', timer: 'ตัวจับเวลาบนเดสก์ท็อป', quit: 'ออกจากแอป', update: 'เริ่มใหม่เพื่ออัปเดต', newer: 'โหลดเวอร์ชันใหม่', up: 'โฟกัสครบรอบแล้ว', upBody: 'ได้โดนัทหนึ่งชิ้น พักกันเถอะ', back: 'พักเสร็จแล้ว', backBody: 'พร้อมรอบต่อไปไหม', due: 'ได้เวลาแล้ว', tip: 'เวสลีย์ช่วยจำ' }
};
const FEEDBACK = 'https://williamest.vercel.app/app/wesley-donut-forget/feedback', PAGE = 'https://williamest.vercel.app/app/wesley-donut-forget'; // open in the person's own browser
const cards = {}; // widget (today's list) and timer (pomodoro)
let S, win, pet, tray, quitting = false, saveTimer, lastDue = Date.now();
const live = w => w && !w.isDestroyed(), shown = w => live(w) && w.isVisible() && !w.isMinimized();

// ---------- saving ----------
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
function load() {
  const main = read(FILE); let raw = main;
  if (!raw) { if (fs.existsSync(FILE)) fs.copyFileSync(FILE, FILE + '.damaged-' + Date.now()); raw = read(BACKUP); }
  S = Core.repair(raw);
  if (main) try { fs.copyFileSync(FILE, BACKUP); } catch {}
}
function saveNow() {
  clearTimeout(saveTimer); saveTimer = null;
  try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(S)); fs.renameSync(FILE + '.tmp', FILE); } catch (e) { console.error('Could not save:', e.message); }
}
const save = () => { saveTimer ??= setTimeout(saveNow, 300); };
const send = (name, x) => { for (const w of [win, pet, cards.widget, cards.timer]) if (live(w)) w.webContents.send(name, x); };

function act(a, from = 'main') {
  const was = S, r = Core.reduce(S, a);
  if (r.state !== S) { S = r.state; save(); send('state', S); if (was.settings !== S.settings || was.lang !== S.lang) applySettings(was); }
  if ((a.type === 'startStop' || a.type === 'focusOn') && S.timer.running && S.settings.timer) showCard('timer'); // starting a pomodoro brings up its card; its close button puts it away
  for (const e of r.events) { send('event', { ...e, from }); if (e.call && S.settings.call) { const t = TXT[S.lang]; notify(e.what === 'up' ? t.up : t.back, e.what === 'up' ? t.upBody : t.backBody, 'pomodoro'); } }
}
function notify(title, body, page) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, icon: path.join(APP, 'img/icon.png') }); n.on('click', () => openMain(page)); n.show();
}

// ---------- windows ----------
const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false };
// Every window that sits on the taskbar shows the app's own icon there, grouped as one app.
const ICON = MAC ? undefined : path.join(APP, 'img/icon.ico'); // a Mac takes it from the app itself
function onTaskbar(w) { if (!MAC && app.isPackaged) w.setAppDetails({ appId: 'app.wesley.todo', appIconPath: process.execPath, appIconIndex: 0, relaunchCommand: '"' + process.execPath + '"', relaunchDisplayName: 'Wesley Donut Forget' }); }
function guard(w) { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault()); }
const visible = b => b && Number.isFinite(b.x) && Number.isFinite(b.y) && screen.getAllDisplays().some(({ workArea: a }) => b.x + 80 > a.x && b.x + 60 < a.x + a.width && b.y + 40 > a.y && b.y + 40 < a.y + a.height);

function openMain(page = 'today') {
  if (live(win)) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); win.webContents.send('page', page); return; }
  const a = screen.getPrimaryDisplay().workArea, b = S.places.main, width = Math.min(1180, a.width - 40), height = Math.min(840, a.height - 12);
  win = new BrowserWindow({ width, height, ...(visible(b) ? b : {}), minWidth: Math.min(640, a.width), minHeight: Math.min(480, a.height), frame: false, show: false, backgroundColor: '#fdfcf7', title: 'Wesley Donut Forget', icon: ICON, webPreferences: web });
  guard(win); onTaskbar(win); win.loadURL('app://wesley/index.html#' + page); win.once('ready-to-show', () => win.show());
  const keep = () => { if (live(win) && !win.isMaximized() && !win.isMinimized()) { S.places = { ...S.places, main: win.getBounds() }; save(); } };
  win.on('resized', keep); win.on('moved', keep);
  win.on('close', e => { if (!quitting) { e.preventDefault(); win.hide(); send('event', { type: 'say', what: 'tray', from: 'pet' }); } });
}

let spot = 0, custom = null, hover = false, walking = null, petAt = null;
const calm = () => { try { return systemPreferences.getAnimationSettings().prefersReducedMotion; } catch { return false; } };
const area = p => (p ? screen.getDisplayNearestPoint({ x: Math.round(p.x + Core.PET.w / 2), y: Math.round(p.y + Core.PET.h / 2) }) : screen.getPrimaryDisplay()).workArea;
const target = () => custom || Core.spotAt(spot, area(), shown(cards.widget) ? cards.widget.getBounds() : null);
function placePet(p, walk) {
  petAt = p; const w = Core.petWindow(p, area(custom || walk ? p : null)); pet.setBounds(w.bounds);
  pet.webContents.send('pet', { side: w.side, petX: w.petX, petY: w.petY, bubX: w.bubX, spot: custom ? 'custom' : spot, walking: !!walk });
}
function settle() {
  if (!live(pet)) return;
  const onWidget = !custom && spot === 3 && shown(cards.widget);
  pet.setAlwaysOnTop(S.settings.onTop && !onWidget, 'floating');
  if (onWidget) try { pet.moveAbove(cards.widget.getMediaSourceId()); } catch {}
  placePet(target());
}
function walkTo() {
  clearInterval(walking); walking = null; if (!live(pet)) return;
  const from = petAt || target(), to = target(), ms = 2500, t0 = Date.now(); if (calm()) return settle();
  walking = setInterval(() => {
    if (!live(pet)) return clearInterval(walking);
    const q = Math.min(1, (Date.now() - t0) / ms), k = q < 0.5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2;
    if (q >= 1) { clearInterval(walking); walking = null; return settle(); }
    placePet({ x: Math.round(from.x + (to.x - from.x) * k), y: Math.round(from.y + (to.y - from.y) * k) }, true);
  }, 16);
}
function nextSpot() { custom = null; spot = (spot + 1) % 4; S.turns = { ...S.turns, spot }; S.places = { ...S.places, pet: null }; save(); walkTo(); }
function showPet() {
  if (live(pet)) return;
  spot = S.turns.spot % 4 || 0; custom = visible(S.places.pet) ? S.places.pet : null;
  pet = new BrowserWindow({ ...Core.WIN, frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, hasShadow: false, skipTaskbar: true, show: false, focusable: true, title: 'Wesley', webPreferences: web });
  guard(pet); if (MAC) pet.setVisibleOnAllWorkspaces(true, { skipTransformProcessType: true }); pet.setIgnoreMouseEvents(true, { forward: true }); pet.loadURL('app://wesley/pet.html');
}
// The two little cards: today's list, and the pomodoro timer, which sits under the list until it is dragged.
const CARD = 252;
function showCard(name) {
  if (live(cards[name])) { if (cards[name].isMinimized()) cards[name].restore(); return; }
  const a = screen.getPrimaryDisplay().workArea, home = { x: a.x + a.width - CARD - 32, y: a.y + Math.min(206, Math.round(a.height * 0.25)) }, b = S.places[name], list = shown(cards.widget) ? cards.widget.getBounds() : { ...(visible(S.places.widget) ? S.places.widget : home), height: 186 };
  const at = visible(b) ? { x: b.x, y: b.y } : name === 'widget' ? home : { x: list.x, y: Math.max(a.y, Math.min(list.y + list.height + 4, a.y + a.height - 150)) };
  const w = cards[name] = new BrowserWindow({ width: CARD, height: 160, ...at, frame: false, transparent: true, resizable: false, maximizable: false, fullscreenable: false, hasShadow: false, show: false, icon: ICON, title: name === 'widget' ? 'Today' : 'Pomodoro', webPreferences: web });
  guard(w); onTaskbar(w); w.loadURL('app://wesley/' + name + '.html'); w.once('ready-to-show', () => w.showInactive());
  const perch = () => { if (name === 'widget' && spot === 3 && !custom && !walking) settle(); };
  w.on('minimize', perch); w.on('restore', () => { if (w.high) fit(w, w.high); perch(); });
  w.on('closed', perch); // closed by Windows or an update: the setting stays on, so it is back next time
  w.on('moved', () => { if (w.isMinimized()) return; const { x, y } = w.getBounds(); S.places = { ...S.places, [name]: { x, y } }; save(); perch(); });
}
function fit(w, high) { w.high = high; if (w.isMinimized()) return; const b = w.getBounds(); w.setBounds({ x: b.x, y: b.y, width: CARD, height: Math.ceil(high) }); }
// Closing the list switches it off in Settings; closing the timer only puts it away until the next start.
function putAway(name) { if (name === 'widget') act({ type: 'setting', key: 'widget', value: false }); else if (live(cards.timer)) cards.timer.destroy(); }

function applySettings(was) {
  const s = S.settings;
  if (s.pet) showPet(); else if (live(pet)) { clearInterval(walking); walking = null; pet.destroy(); }
  if (s.widget) showCard('widget'); else if (live(cards.widget)) cards.widget.destroy();
  if (!s.timer) { if (live(cards.timer)) cards.timer.destroy(); } else if (S.timer.running && (!was || !was.settings.timer)) showCard('timer');
  if (was && live(pet) && (was.settings.onTop !== s.onTop || was.settings.widget !== s.widget)) settle();
  drawTray();
}
function drawTray() {
  if (!tray) return; const t = TXT[S.lang], flip = key => ({ label: t[key], type: 'checkbox', checked: S.settings[key], click: () => act({ type: 'setting', key, value: !S.settings[key] }) });
  tray.setToolTip(t.tip);
  tray.setContextMenu(Menu.buildFromTemplate([{ label: t.open, click: () => openMain('today') }, { label: t.pomo, click: () => openMain('pomodoro') }, { type: 'separator' }, flip('pet'), flip('widget'), flip('timer'), { type: 'separator' }, ...(update.state === 'ready' ? [{ label: t.update, click: installUpdate }] : update.state === 'newer' ? [{ label: t.newer, click: () => shell.openExternal(PAGE) }] : []), { label: t.quit, click: () => app.quit() }]));
}
const ARGS = MAC ? {} : { args: ['--hidden'] }; // a Mac says by itself that it opened the app at login
const login = () => ({ mac: MAC, canAutostart: app.isPackaged, autostart: app.isPackaged && app.getLoginItemSettings(ARGS).openAtLogin, version: app.getVersion(), update });

// ---------- updates ----------
// New versions come from the releases page named in package.json (build.publish). They download quietly;
// the person picks when to restart, and a waiting update also goes in the next time the app is quit.
// A Mac only lets apps with a paid Apple certificate replace themselves, so there it says a new version is out and opens the download page.
// state: off (a build with nowhere to look) | idle | checking | latest | loading | ready | newer (Mac) | failed
let update = { state: 'off', version: '' }, updater = null, asked = false;
function setUpdate(state, version = update.version) { update = { state, version }; send('info', login()); drawTray(); }
function startUpdates() {
  if (!app.isPackaged || !fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))) return;
  updater = require('electron-updater').autoUpdater; updater.logger = null; if (MAC) updater.autoDownload = updater.autoInstallOnAppQuit = false; update = { state: 'idle', version: '' };
  updater.on('update-available', i => setUpdate(MAC ? 'newer' : 'loading', i.version));
  updater.on('update-not-available', () => setUpdate(asked ? 'latest' : 'idle'));
  updater.on('update-downloaded', i => setUpdate('ready', i.version));
  updater.on('error', () => setUpdate(asked ? 'failed' : 'idle')); // no internet is nothing to bother anyone about, unless they asked
  setTimeout(() => checkUpdate(false), 10000); setInterval(() => checkUpdate(false), 4 * 3600000);
}
function checkUpdate(byHand) {
  if (!updater || ['checking', 'loading', 'ready', 'newer'].includes(update.state)) return;
  asked = byHand; setUpdate('checking'); updater.checkForUpdates().then(r => r && r.downloadPromise).catch(() => {}); // told through 'error' above
}
function installUpdate() { if (update.state === 'ready') updater.quitAndInstall(false, true); }

// ---------- messages from the pages ----------
const who = e => { if (!e.senderFrame || !e.senderFrame.url.startsWith('app://wesley/')) return null; for (const [n, w] of [['app', win], ['pet', pet], ['widget', cards.widget], ['timer', cards.timer]]) if (live(w) && w.webContents === e.sender) return n; return null; };
ipcMain.handle('get', e => who(e) ? { state: S, info: login() } : null);
ipcMain.on('act', (e, a) => { const n = who(e); if (n && a && typeof a.type === 'string' && a.type !== 'tick') act(a, n); });
let grab = null;
ipcMain.on('win', (e, what, x) => {
  const n = who(e); if (!n) return;
  if (what === 'open') openMain(['today', 'pomodoro', 'settings'].includes(x) ? x : 'today');
  else if (what === 'quit') app.quit();
  else if (what === 'update') update.state === 'ready' ? installUpdate() : update.state === 'newer' ? shell.openExternal(PAGE) : checkUpdate(true);
  else if (what === 'nextSpot') { if (live(pet)) nextSpot(); }
  else if (what === 'feedback') shell.openExternal(FEEDBACK);
  else if (what === 'data') shell.showItemInFolder(FILE);
  else if (what === 'autostart' && app.isPackaged) { app.setLoginItemSettings({ openAtLogin: !!x, ...ARGS }); send('info', login()); }
  else if (n === 'app') { if (what === 'close') win.close(); if (what === 'min') win.minimize(); if (what === 'max') win.isMaximized() ? win.unmaximize() : win.maximize(); }
  else if (cards[n]) { if (what === 'height' && x > 60 && x < 900) fit(cards[n], x); if (what === 'min') cards[n].minimize(); if (what === 'max') openMain(n === 'widget' ? 'today' : 'pomodoro'); if (what === 'close') putAway(n); }
  else if (n === 'pet') {
    if (what === 'ready') { settle(); pet.showInactive(); }
    if (what === 'solid') { hover = !!x; pet.setIgnoreMouseEvents(!x, { forward: true }); }
    if (what === 'grab') { clearInterval(walking); walking = null; const c = screen.getCursorScreenPoint(); grab = { dx: c.x - petAt.x, dy: c.y - petAt.y }; }
    if (what === 'drag' && grab) { const c = screen.getCursorScreenPoint(), a = screen.getDisplayNearestPoint(c).workArea; custom = { x: Core.clamp(c.x - grab.dx, a.x, a.x + a.width - Core.PET.w), y: Core.clamp(c.y - grab.dy, a.y, a.y + a.height - Core.PET.h) }; pet.setAlwaysOnTop(S.settings.onTop, 'floating'); placePet(custom); }
    if (what === 'drop' && grab) { grab = null; if (custom) { S.places = { ...S.places, pet: custom }; save(); } }
  }
});

app.on('second-instance', () => openMain('today'));
app.on('activate', () => { if (live(win)) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } else if (S) openMain(); }); // Mac: his picture in the Dock
app.on('window-all-closed', () => {}); // he lives in the tray
app.on('before-quit', () => { quitting = true; if (S) saveNow(); });
app.whenReady().then(() => {
  protocol.handle('app', r => {
    const u = new URL(r.url), f = path.normalize(path.join(APP, decodeURIComponent(u.pathname)));
    if (u.host !== 'wesley' || !f.startsWith(APP + path.sep)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(f).toString());
  });
  if (!MAC && app.isPackaged) { Moved.bringList(app.getPath('appData'), app.getPath('userData')); Moved.bringAutostart(app); }
  load();
  if (MAC) Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }])); // copy, paste and quit keys need it
  tray = new Tray(nativeImage.createFromPath(path.join(APP, MAC ? 'img/menubar.png' : 'img/tray.png'))); if (!MAC) tray.on('click', () => openMain('today')); // on a Mac a click opens his menu
  if (!(MAC ? app.getLoginItemSettings().wasOpenedAtLogin : process.argv.includes('--hidden'))) openMain('today');
  startUpdates();
  applySettings();
  setInterval(() => act({ type: 'tick' }), 500);
  setInterval(() => { const now = Date.now(); if (S.settings.remind) for (const k of Core.due(S, lastDue, now)) { const title = typeof k.title === 'string' ? k.title : k.title[S.lang]; send('event', { type: 'due', title, from: 'main' }); notify(TXT[S.lang].due, k.time + '  ' + title, 'today'); } lastDue = now; }, 5000);
  setInterval(() => { if (S.settings.roam && live(pet) && !hover && !grab && !walking && !(S.timer.running && S.timer.mode === 'focus') && !calm()) nextSpot(); }, 5 * 60000);
  for (const ev of ['display-metrics-changed', 'display-removed', 'display-added']) screen.on(ev, () => { if (custom && !visible(custom)) custom = null; if (!walking) settle(); });
});
if (!app.isPackaged) global.__wesley = { get S() { return S; }, act, nextSpot, get wins() { return { win, pet, ...cards }; }, FILE };
