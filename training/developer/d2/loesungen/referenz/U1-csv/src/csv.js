'use strict';

function parseCsv(text, optionen = {}) {
  const trenner = optionen.trenner === undefined ? ',' : optionen.trenner;
  if (typeof trenner !== 'string' || trenner.length !== 1 || trenner === '"' || trenner === '\n' || trenner === '\r') {
    throw new TypeError('ungueltiges Trennzeichen');
  }
  if (typeof text !== 'string') throw new TypeError('text muss eine Zeichenkette sein');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (text === '') return [];
  const zeilen = [];
  let zeile = [];
  let feld = '';
  let i = 0;
  let nr = 1;
  const n = text.length;
  let feldBeginn = true;
  while (i < n) {
    const c = text[i];
    if (feldBeginn && c === '"') {
      const start = nr;
      i++;
      let fertig = false;
      while (i < n) {
        const d = text[i];
        if (d === '"') {
          if (text[i + 1] === '"') { feld += '"'; i += 2; continue; }
          i++; fertig = true; break;
        }
        if (d === '\n') nr++;
        feld += d; i++;
      }
      if (!fertig) throw new SyntaxError('offenes Anfuehrungszeichen ab Zeile ' + start);
      if (i < n) {
        const e = text[i];
        const zeilenende = e === '\n' || (e === '\r' && text[i + 1] === '\n');
        if (e !== trenner && !zeilenende) throw new SyntaxError('Zeichen nach Anfuehrungszeichen in Zeile ' + nr);
      }
      feldBeginn = false;
      continue;
    }
    if (c === trenner) { zeile.push(feld); feld = ''; i++; feldBeginn = true; continue; }
    if (c === '\n' || (c === '\r' && text[i + 1] === '\n')) {
      zeile.push(feld); zeilen.push(zeile); zeile = []; feld = '';
      i += c === '\r' ? 2 : 1; nr++; feldBeginn = true;
      if (i >= n) return zeilen;
      continue;
    }
    feld += c; i++; feldBeginn = false;
  }
  zeile.push(feld);
  zeilen.push(zeile);
  return zeilen;
}

module.exports = { parseCsv };
