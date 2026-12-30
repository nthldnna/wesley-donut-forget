// Turns the page templates ({{ holes }}, <sc-for>, <sc-if>) into live, updating screens.
import { h, Fragment, render } from './vendor/preact.mjs';
const HOLE = /\{\{\s*([\w.]+)\s*\}\}/g, ONE = /^\{\{\s*([\w.]+)\s*\}\}$/;
const get = (path, scope) => path === 'true' ? true : path === 'false' ? false : path.split('.').reduce((o, k) => o == null ? o : o[k], scope);
const fill = text => { if (!text.includes('{{')) return () => text; return s => text.replace(HOLE, (_, p) => { const v = get(p, s); return v == null ? '' : v; }); };
const list = nodes => { const f = [...nodes].map(node).filter(Boolean); return s => f.map(x => x(s)); };
function node(n) {
  if (n.nodeType === 3) return !n.data.trim() && n.data.includes('\n') ? null : fill(n.data);
  if (n.nodeType !== 1) return null;
  const tag = n.localName, kids = list(n.childNodes);
  if (tag === 'sc-for') { const from = n.getAttribute('list').match(/[\w.]+/)[0], as = n.getAttribute('as'); return s => (get(from, s) || []).map((it, i) => h(Fragment, { key: (it && it.key) ?? i }, kids({ ...s, [as]: it }))); }
  if (tag === 'sc-if') { const on = n.getAttribute('value').match(/[\w.]+/)[0]; return s => get(on, s) ? h(Fragment, null, kids(s)) : null; }
  const attrs = [...n.attributes].map(({ name, value }) => {
    if (name.startsWith('data-on')) name = name === 'data-onchange' && tag !== 'select' ? 'oninput' : name.slice(5);
    const one = value.match(ONE); return [name, one ? s => get(one[1], s) : fill(value)];
  });
  return s => { const p = {}; for (const [k, f] of attrs) p[k] = f(s); return h(tag, p, ...kids(s)); };
}
export async function template(name) { const r = await fetch('pages/' + name + '.html'); const t = document.createElement('template'); t.innerHTML = (await r.text()).replace(/ on([A-Za-z]+)=/g, (_, e) => ' data-on' + e.toLowerCase() + '='); const f = list(t.content.childNodes); return s => h(Fragment, null, f(s)); }
export { h, Fragment, render };
