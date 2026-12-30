// The app was called "Wesley to-do" before 1.0.0. These bring an older copy's list and
// "Open when Windows starts" choice along. The old files are only ever read, never changed.
const fs = require('fs'), path = require('path');
const OLD = 'Wesley to-do';
function bringList(appData, userData) {
  const from = path.join(appData, OLD);
  if (from === userData || fs.existsSync(path.join(userData, 'wesley.json')) || fs.existsSync(path.join(userData, 'wesley.backup.json'))) return false;
  let any = false;
  for (const f of ['wesley.backup.json', 'wesley.json']) try { if (fs.existsSync(path.join(from, f))) { fs.mkdirSync(userData, { recursive: true }); fs.copyFileSync(path.join(from, f), path.join(userData, f)); any = true; } } catch (e) { console.error('Could not bring the old list:', e.message); }
  return any;
}
// Only once the old program is really gone from this folder, so a second copy never takes over.
function bringAutostart(app, exe = process.execPath) {
  const old = path.join(path.dirname(exe), OLD + '.exe'), args = ['--hidden'];
  if (old === exe || fs.existsSync(old)) return false;
  const was = app.getLoginItemSettings({ path: old, args }); if (!was.openAtLogin) return false;
  const item = (was.launchItems || [])[0];
  app.setLoginItemSettings({ openAtLogin: true, path: exe, args, enabled: item ? item.enabled : true }); return true;
}
module.exports = { bringList, bringAutostart };
