'use strict';

class Lager {
  constructor(anfang = {}) {
    this._bestand = new Map(Object.entries(anfang));
    this._reserviert = new Map();
  }

  bestand(artikel) {
    return this._bestand.get(artikel) || 0;
  }

  zugang(artikel, menge) {
    this._bestand.set(artikel, this.bestand(artikel) + menge);
    return this;
  }

  frei(artikel) {
    return this.bestand(artikel) - (this._reserviert.get(artikel) || 0);
  }

  reserviere(artikel, menge) {
    if (!Number.isInteger(menge) || menge < 1) throw new RangeError('menge muss ganze Zahl >= 1 sein');
    if (!this._bestand.has(artikel)) throw new Error('unbekannter Artikel: ' + artikel);
    if (menge > this.frei(artikel)) throw new Error('nicht genug frei');
    this._reserviert.set(artikel, (this._reserviert.get(artikel) || 0) + menge);
    return this.frei(artikel);
  }
}

module.exports = { Lager };
