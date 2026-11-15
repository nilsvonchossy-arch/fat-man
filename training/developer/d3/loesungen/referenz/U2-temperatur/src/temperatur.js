'use strict';

function inKelvin(celsius) {
  return celsius + 273.15;
}

function inFahrenheit(celsius) {
  if (typeof celsius !== 'number' || !Number.isFinite(celsius)) throw new TypeError('celsius muss endliche Zahl sein');
  if (celsius < -273.15) throw new RangeError('unter dem absoluten Nullpunkt');
  const f = (celsius * 9) / 5 + 32;
  const r = Math.sign(f) * Math.round(Math.abs(f) * 10) / 10;
  return r + 0;
}

module.exports = { inKelvin, inFahrenheit };
