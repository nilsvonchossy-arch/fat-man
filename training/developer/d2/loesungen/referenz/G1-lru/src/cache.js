'use strict';

class LruCache {
  constructor({ max, ttlMs, uhr = Date.now } = {}) {
    if (!Number.isInteger(max) || max < 1) throw new RangeError('max muss ganze Zahl >= 1 sein');
    if (ttlMs !== undefined && !(typeof ttlMs === 'number' && Number.isFinite(ttlMs) && ttlMs > 0)) throw new RangeError('ttlMs ungueltig');
    if (typeof uhr !== 'function') throw new TypeError('uhr muss eine Funktion sein');
    this._max = max;
    this._ttl = ttlMs;
    this._uhr = uhr;
    this._map = new Map(); // Reihenfolge = Benutzung, aeltester zuerst
  }

  _abgelaufen(e, jetzt) {
    return this._ttl !== undefined && jetzt - e.um >= this._ttl;
  }

  _gueltig(k) {
    const e = this._map.get(k);
    if (!e) return null;
    if (this._abgelaufen(e, this._uhr())) { this._map.delete(k); return null; }
    return e;
  }

  set(k, wert) {
    const jetzt = this._uhr();
    const neu = !this._gueltig(k);
    this._map.delete(k);
    this._map.set(k, { wert, um: jetzt });
    if (neu && this._map.size > this._max) {
      for (const [s, e] of this._map) if (this._abgelaufen(e, jetzt)) this._map.delete(s);
      while (this._map.size > this._max) this._map.delete(this._map.keys().next().value);
    }
    return this;
  }

  get(k) {
    const e = this._gueltig(k);
    if (!e) return undefined;
    this._map.delete(k);
    this._map.set(k, e);
    return e.wert;
  }

  has(k) {
    return !!this._gueltig(k);
  }

  delete(k) {
    const e = this._gueltig(k);
    if (!e) return false;
    this._map.delete(k);
    return true;
  }

  get groesse() {
    const jetzt = this._uhr();
    let n = 0;
    for (const e of this._map.values()) if (!this._abgelaufen(e, jetzt)) n++;
    return n;
  }
}

module.exports = { LruCache };
