'use strict';

const LAENGE = { DE: 22, AT: 20, CH: 21, NL: 18, GB: 22 };

function istGueltigeIban(text) {
  if (typeof text !== 'string') return false;
  const s = text.replace(/ /g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(s)) return false;
  if (LAENGE[s.slice(0, 2)] !== s.length) return false;
  const umgestellt = s.slice(4) + s.slice(0, 4);
  let rest = 0;
  for (const z of umgestellt) {
    const wert = z >= 'A' ? String(z.charCodeAt(0) - 55) : z;
    for (const ziffer of wert) rest = (rest * 10 + Number(ziffer)) % 97;
  }
  return rest === 1;
}

module.exports = { istGueltigeIban };
