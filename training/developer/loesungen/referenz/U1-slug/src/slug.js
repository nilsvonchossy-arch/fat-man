'use strict';

function slugify(text) {
  if (typeof text !== 'string') throw new TypeError('text muss ein String sein');
  let s = text.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  s = s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (s.length > 60) s = s.slice(0, 60).replace(/-+$/, '');
  return s;
}

module.exports = { slugify };
