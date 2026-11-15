'use strict';

function parseDauer(text) {
  if (typeof text !== 'string') throw new TypeError('kein Text');
  const m = text.trim().toLowerCase().match(/^(?:(\d+(?:[.,]\d+)?)\s*h)?\s*(?:(\d+(?:[.,]\d+)?)\s*m)?$/);
  if (!m || (m[1] === undefined && m[2] === undefined)) throw new TypeError('ungueltige Dauer: ' + text);
  const zahl = (s) => (s === undefined ? 0 : parseFloat(s.replace(',', '.')));
  return Math.round(zahl(m[1]) * 60 + zahl(m[2]));
}

module.exports = { parseDauer };
