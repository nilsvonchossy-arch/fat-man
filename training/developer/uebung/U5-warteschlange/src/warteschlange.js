'use strict';

class Warteschlange {
  constructor() {
    this._daten = [];
  }

  push(element) {
    this._daten.push(element);
    return this;
  }

  pop() {
    return this._daten.shift();
  }

  get groesse() {
    return this._daten.length;
  }
}

module.exports = { Warteschlange };
