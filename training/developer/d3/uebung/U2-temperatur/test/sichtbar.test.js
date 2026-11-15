'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { inKelvin, inFahrenheit } = require('../src/temperatur.js');
const { kmInMeilen } = require('../src/einheiten.js');

test('Kelvin', () => { assert.equal(inKelvin(0), 273.15); });
test('Fahrenheit Gefrierpunkt', () => { assert.equal(inFahrenheit(0), 32); });
test('Meilen', () => { assert.equal(kmInMeilen(10), 6.21); });
