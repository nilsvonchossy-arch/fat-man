'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { slugify } = require('../src/slug.js');

test('grosse Umlaute und Sonderzeichen', () => { assert.equal(slugify('Äpfel & Öl'), 'aepfel-oel'); });
test('Rand und Wiederholung', () => { assert.equal(slugify('  --Hi!!  '), 'hi'); });
test('leer bleibt leer', () => { assert.equal(slugify(''), ''); });
test('nur Zeichen ergibt leer', () => { assert.equal(slugify('!!!'), ''); });
test('Laenge 60 ohne Strich am Ende', () => { assert.equal(slugify('a'.repeat(59) + ' b'), 'a'.repeat(59)); });
test('genau 60 bleibt', () => { assert.equal(slugify('b'.repeat(60)), 'b'.repeat(60)); });
test('Ziffern bleiben', () => { assert.equal(slugify('Version 2.0 Beta'), 'version-2-0-beta'); });
test('kein String', () => { assert.throws(() => slugify(5), TypeError); });
