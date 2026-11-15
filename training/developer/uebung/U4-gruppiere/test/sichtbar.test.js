'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { gruppiere } = require('../src/gruppiere.js');

test('nach Eigenschaft', () => {
  const m = gruppiere([{ typ: 'a', n: 1 }, { typ: 'b', n: 2 }, { typ: 'a', n: 3 }], 'typ');
  assert.deepEqual([...m.keys()], ['a', 'b']);
  assert.deepEqual(m.get('a').map((x) => x.n), [1, 3]);
});
