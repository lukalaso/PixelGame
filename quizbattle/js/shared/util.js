(function (QB) {
  'use strict';

  QB.Util = {
    clamp: (v, min, max) => Math.max(min, Math.min(max, v)),
    dist: (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by),
    randInt: (min, max) => Math.floor(Math.random() * (max - min + 1)) + min,
    uid: (prefix = 'id') => prefix + '_' + Math.random().toString(36).slice(2, 10),
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
  };

  /** Tiny pub/sub used by the net layer and the UI. */
  QB.Emitter = class Emitter {
    constructor() { this._handlers = new Map(); }
    on(type, fn) {
      if (!this._handlers.has(type)) this._handlers.set(type, new Set());
      this._handlers.get(type).add(fn);
      return () => this.off(type, fn);
    }
    off(type, fn) {
      const set = this._handlers.get(type);
      if (set) set.delete(fn);
    }
    emit(type, data) {
      const set = this._handlers.get(type);
      if (set) for (const fn of [...set]) fn(data);
    }
  };
})(window.QB = window.QB || {});
