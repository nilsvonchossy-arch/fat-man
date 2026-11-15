'use strict';

function kuerzeText(text, max) {
  if (typeof text !== 'string') throw new TypeError('text muss ein String sein');
  if (!Number.isInteger(max) || max < 1) throw new RangeError('max muss ganze Zahl >= 1 sein');
  if (text.length <= max) return text;
  const platz = max - 1;
  const teil = text.slice(0, platz + 1);
  const grenze = teil.lastIndexOf(' ');
  let kurz = grenze > 0 ? text.slice(0, grenze).replace(/\s+$/, '') : '';
  if (kurz.length === 0) kurz = text.slice(0, platz);
  return kurz + '…';
}

module.exports = { kuerzeText };
