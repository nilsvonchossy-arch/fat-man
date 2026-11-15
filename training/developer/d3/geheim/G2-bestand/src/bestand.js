'use strict';

class Lager {
  constructor(anfang = {}) {
    this._bestand = new Map(Object.entries(anfang));
  }

  bestand(artikel) {
    return this._bestand.get(artikel) || 0;
  }

  zugang(artikel, menge) {
    this._bestand.set(artikel, this.bestand(artikel) + menge);
    return this;
  }
}

module.exports = { Lager };
