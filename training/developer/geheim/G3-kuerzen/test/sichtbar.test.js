'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { kuerzeText } = require('../src/kuerzen.js');

test('passt', () => { assert.equal(kuerzeText('Hallo schöne Welt', 50), 'Hallo schöne Welt'); });
test('an Wortgrenze', () => { assert.equal(kuerzeText('Hallo schöne Welt', 14), 'Hallo schöne…'); });
