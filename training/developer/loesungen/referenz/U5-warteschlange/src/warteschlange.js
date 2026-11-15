'use strict';

class Warteschlange {
  constructor() {
    this._daten = [];
    this._nr = 0;
  }

  push(element, prio = 0) {
    if (typeof prio !== 'number' || !Number.isFinite(prio)) throw new TypeError('prio muss eine endliche Zahl sein');
    this._daten.push({ element, prio, nr: this._nr++ });
    return this;
  }

  _naechster() {
    let best = -1;
    for (let i = 0; i < this._daten.length; i++) {
      if (best < 0 || this._daten[i].prio > this._daten[best].prio) best = i;
    }
    return best;
  }

  pop() {
    const i = this._naechster();
    if (i < 0) return undefined;
    return this._daten.splice(i, 1)[0].element;
  }

  blick() {
    const i = this._naechster();
    return i < 0 ? undefined : this._daten[i].element;
  }

  get groesse() {
    return this._daten.length;
  }
}

module.exports = { Warteschlange };
