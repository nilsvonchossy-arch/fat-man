'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { slugify } = require('../src/slug.js');

test('einfacher Satz', () => { assert.equal(slugify('Hallo Welt'), 'hallo-welt'); });
test('Umlaut und ß', () => { assert.equal(slugify('Größe'), 'groesse'); });
