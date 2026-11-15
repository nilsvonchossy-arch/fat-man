'use strict';

function gruppiere(liste, schluessel) {
  const f = typeof schluessel === 'function' ? schluessel : (x) => (x == null ? undefined : x[schluessel]);
  const m = new Map();
  for (const el of liste) {
    let k = f(el);
    if (k === undefined || k === null) k = '(ohne)';
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(el);
  }
  return m;
}

module.exports = { gruppiere };
