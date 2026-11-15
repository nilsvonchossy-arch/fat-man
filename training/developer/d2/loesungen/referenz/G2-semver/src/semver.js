'use strict';

const NUM = '(0|[1-9]\\d*)';
const PRE_ID = '(?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*)';
const RE = new RegExp('^' + NUM + '\\.' + NUM + '\\.' + NUM + '(?:-(' + PRE_ID + '(?:\\.' + PRE_ID + ')*))?(?:\\+([0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?$');

function parse(v) {
  if (typeof v !== 'string') throw new TypeError('Version muss Zeichenkette sein');
  const m = RE.exec(v);
  if (!m) throw new TypeError('ungueltige Version: ' + v);
  return { kern: [BigInt(m[1]), BigInt(m[2]), BigInt(m[3])], pre: m[4] ? m[4].split('.') : [] };
}

const istNum = (s) => /^\d+$/.test(s);

function cmpTeile(x, y) {
  for (let i = 0; i < 3; i++) if (x.kern[i] !== y.kern[i]) return x.kern[i] < y.kern[i] ? -1 : 1;
  if (!x.pre.length && !y.pre.length) return 0;
  if (!x.pre.length) return 1;
  if (!y.pre.length) return -1;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const a = x.pre[i], b = y.pre[i];
    if (a === undefined) return -1;
    if (b === undefined) return 1;
    if (a === b) continue;
    const na = istNum(a), nb = istNum(b);
    if (na && nb) return BigInt(a) < BigInt(b) ? -1 : 1;
    if (na) return -1;
    if (nb) return 1;
    return a < b ? -1 : 1;
  }
  return 0;
}

function vergleiche(a, b) {
  return cmpTeile(parse(a), parse(b));
}

function mitKern(k, pre) {
  return { kern: k, pre: pre || [] };
}

// Vergleicher -> Liste einfacher Bedingungen { op, v }
function vergleicher(text) {
  const m = /^(\^|~|>=|<=|>|<|=)?(.+)$/.exec(text);
  if (!m) throw new TypeError('ungueltiger Vergleicher: ' + text);
  const op = m[1] || '=';
  const v = parse(m[2]);
  const [ma, mi, pa] = v.kern;
  if (op === '~') return [{ op: '>=', v }, { op: '<', v: mitKern([ma, mi + 1n, 0n]) }];
  if (op === '^') {
    let ober;
    if (ma > 0n) ober = [ma + 1n, 0n, 0n];
    else if (mi > 0n) ober = [0n, mi + 1n, 0n];
    else ober = [0n, 0n, pa + 1n];
    return [{ op: '>=', v }, { op: '<', v: mitKern(ober) }];
  }
  return [{ op, v }];
}

function pruefe(op, c) {
  switch (op) {
    case '=': return c === 0;
    case '>': return c > 0;
    case '>=': return c >= 0;
    case '<': return c < 0;
    case '<=': return c <= 0;
  }
  throw new TypeError('Operator');
}

function erfuellt(version, bereich) {
  const v = parse(version);
  if (typeof bereich !== 'string' || !bereich.trim()) throw new TypeError('leerer Bereich');
  const mengen = bereich.split('||').map((s) => s.trim());
  if (mengen.some((s) => !s)) throw new TypeError('leere Menge');
  const geparst = mengen.map((s) => s.split(/\s+/).flatMap(vergleicher));
  return geparst.some((bed) => {
    if (!bed.every((b) => pruefe(b.op, cmpTeile(v, b.v)))) return false;
    if (!v.pre.length) return true;
    return bed.some((b) => b.v.pre.length && b.v.kern.every((k, i) => k === v.kern[i]));
  });
}

module.exports = { vergleiche, erfuellt };
