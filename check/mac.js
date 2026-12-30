// Tries the finished Mac app the way a person would: node check/mac.js "/Applications/Wesley Donut Forget.app"
const { _electron } = require('playwright-core'), fs = require('fs'), path = require('path'), http = require('http'), { execFileSync: run } = require('child_process');
const APPDIR = process.argv[2], OUT = path.join(__dirname, 'out'), wait = ms => new Promise(r => setTimeout(r, ms)); fs.mkdirSync(OUT, { recursive: true });
const exe = d => path.join(d, 'Contents/MacOS/Wesley Donut Forget'), errs = []; let bad = 0;
const ok = (n, c) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n); };
const screen = n => { try { run('screencapture', ['-x', path.join(OUT, n + '.png')], { timeout: 15000 }); } catch (e) { console.log('    no picture of the screen:', e.message.split('\n')[0]); } };
async function open(dir, data) {
  const a = await _electron.launch({ executablePath: exe(dir), args: ['--user-data-dir=' + data], timeout: 60000 });
  const get = async n => { for (let i = 0; i < 100; i++) { const w = a.windows().find(x => x.url().includes(n + '.html')); if (w) return w; await wait(150); } throw Error('no window: ' + n); };
  const w = await get('index'); w.setDefaultTimeout(8000); w.on('pageerror', e => errs.push(e.message)); await w.waitForSelector('#new-task');
  const go = async p => { await w.locator('#menu-btn').click(); await w.getByRole('button', { name: p, exact: true }).click(); await wait(500); };
  return { a, w, get, go };
}
(async () => {
  try {
    const arch = run('lipo', ['-archs', exe(APPDIR)]).toString(); ok('made for both kinds of Mac: ' + arch.trim(), /x86_64/.test(arch) && /arm64/.test(arch));
    let signed = true; try { run('codesign', ['--verify', '--deep', '--strict', APPDIR]); } catch (e) { signed = false; console.log(String(e.stderr)); } ok('signature holds together', signed);
    console.log('    needs macOS', run('plutil', ['-extract', 'LSMinimumSystemVersion', 'raw', path.join(APPDIR, 'Contents/Info.plist')]).toString().trim());

    const data = path.join(OUT, 'mac-list-' + Date.now()); let { a, w, get, go } = await open(APPDIR, data); const pet = await get('pet'), widget = await get('widget'); await wait(2500);
    await w.fill('#new-task', 'Try my new Mac app'); await w.getByRole('button', { name: 'Add task' }).click(); await wait(500);
    ok('task reaches the little card', /Try my new Mac app/.test(await widget.textContent('body'))); ok('pictures load', await w.evaluate(() => [...document.images].every(i => i.naturalWidth)));
    ok('copy and paste keys', await a.evaluate(({ Menu }) => { const m = Menu.getApplicationMenu(); return m && m.items.length === 3; }));
    await go('Pomodoro'); await w.getByRole('button', { name: 'Start', exact: true }).click(); const timer = await get('timer'); await timer.waitForSelector('#card'); await wait(2500); ok('timer card counts', /24:5\d/.test(await timer.textContent('#card')));
    const seen = await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map(x => [x.getTitle(), x.isVisible(), x.isAlwaysOnTop(), x.getBounds()])); console.log('    windows', JSON.stringify(seen)); ok('four windows showing', seen.length === 4 && seen.every(x => x[1]));
    screen('screen-pomodoro'); await go('Today'); await wait(800); screen('screen-today');
    const box = await pet.locator('button[aria-label=Wesley]').boundingBox(); await pet.mouse.move(box.x + 61, box.y + 78); await pet.mouse.down(); await pet.mouse.up(); await wait(600); ok('his menu opens', await pet.getByText('Open my list').isVisible()); screen('screen-menu'); await pet.mouse.move(2, 2);
    await go('Settings'); const text = await w.textContent('body'); ok('Mac words in Settings', /Open when I log in/.test(text) && !/Windows/.test(text)); await w.screenshot({ path: OUT + '/settings.png' });
    const sw = w.getByRole('button', { name: /Open when I log in/ }), on = () => sw.getAttribute('aria-pressed'); await sw.click(); await wait(1000); console.log('    open at login after switching on:', await on()); if (await on() === 'true') { await sw.click(); await wait(1000); ok('open at login switches off again', await on() === 'false'); }
    const hid = () => a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(x => x.getTitle() === 'Wesley Donut Forget').isVisible());
    await w.getByRole('button', { name: 'Close', exact: true }).click(); await wait(500); ok('close only hides the big window', !(await hid())); await a.evaluate(({ app }) => { app.emit('activate'); }); await wait(700); ok('the Dock brings it back', await hid());
    await w.getByRole('button', { name: 'Minimise' }).click(); await wait(1500); const mini = () => a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(x => x.getTitle() === 'Wesley Donut Forget').isMinimized()); ok('minimise', await mini()); await a.evaluate(({ app }) => { app.emit('activate'); }); await wait(1500); ok('and back', !(await mini()));
    await widget.getByRole('button', { name: 'Minimise' }).click(); await wait(1500); ok('little card minimises', await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(x => x.getTitle() === 'Today').isMinimized()));
    await a.evaluate(({ app }) => app.quit()).catch(() => {}); await wait(2500); ok('list is saved', JSON.parse(fs.readFileSync(data + '/wesley.json', 'utf8')).tasks.some(t => t.title === 'Try my new Mac app'));

    // A pretend newer version, served from this computer to a second copy of the app.
    const copy = path.join(OUT, 'Wesley Donut Forget.app'); fs.rmSync(copy, { recursive: true, force: true }); run('ditto', [APPDIR, copy]);
    const srv = http.createServer((q, r) => { if (!q.url.startsWith('/latest-mac.yml')) { r.statusCode = 404; return r.end(); } r.end('version: 9.0.0\nfiles:\n  - url: x-mac.zip\n    sha512: aaaa\n    size: 1\npath: x-mac.zip\nsha512: aaaa\nreleaseDate: 2030-01-01T00:00:00.000Z\n'); }); await new Promise(r => srv.listen(8099, '127.0.0.1', r));
    fs.writeFileSync(copy + '/Contents/Resources/app-update.yml', 'provider: generic\nurl: http://127.0.0.1:8099\nupdaterCacheDirName: wesley-check\n'); run('codesign', ['--force', '--deep', '--sign', '-', copy], { stdio: 'ignore' });
    ({ a, w, go } = await open(copy, data + '-2')); await go('Settings'); await w.getByRole('button', { name: 'Check for updates' }).click(); await w.getByText('Version 9.0.0 is out').waitFor(); ok('tells about a new version', await w.getByRole('button', { name: 'Get the new version' }).count() === 2);
    await a.evaluate(({ shell }) => { globalThis.went = []; shell.openExternal = u => { globalThis.went.push(u); return Promise.resolve(); }; }); await w.getByRole('button', { name: 'Get the new version' }).first().click(); await wait(400); console.log('    opens', await a.evaluate(() => globalThis.went)); await w.screenshot({ path: OUT + '/new-version.png' });
    await a.evaluate(({ app }) => app.quit()).catch(() => {}); srv.close(); fs.rmSync(copy, { recursive: true, force: true });
  } catch (e) { bad++; console.log('STOPPED', e.message.split('\n').slice(0, 6).join(' | ')); screen('screen-stopped'); }
  console.log('page errors:', errs); console.log(bad ? bad + ' problems' : 'ALL GOOD'); setTimeout(() => process.exit(bad ? 1 : 0), 800);
})();
