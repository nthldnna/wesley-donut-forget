const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), { bringList } = require('../app/moved.js');
test('a list from the old name comes along once, and is never overwritten', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wdf-')), old = path.join(d, 'Wesley to-do'), now = path.join(d, 'Wesley Donut Forget');
  assert.equal(bringList(d, now), false);
  fs.mkdirSync(old); fs.writeFileSync(path.join(old, 'wesley.json'), 'mine');
  assert.equal(bringList(d, now), true); assert.equal(fs.readFileSync(path.join(now, 'wesley.json'), 'utf8'), 'mine');
  fs.writeFileSync(path.join(now, 'wesley.json'), 'newer'); assert.equal(bringList(d, now), false);
  assert.equal(fs.readFileSync(path.join(now, 'wesley.json'), 'utf8'), 'newer'); assert.equal(fs.readFileSync(path.join(old, 'wesley.json'), 'utf8'), 'mine');
  fs.rmSync(d, { recursive: true });
});
