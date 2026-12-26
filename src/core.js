/* core.js: espaco global G, barramento de eventos, estado e salvamento */
(function () {
  'use strict';

  var G = window.G = window.G || {};
  G.data = G.data || {};

  var KEY = 'aventura.v1';
  var handlers = Object.create(null);

  G.bus = {
    on: function (ev, fn) {
      (handlers[ev] = handlers[ev] || []).push(fn);
    },
    emit: function (ev, payload) {
      (handlers[ev] || []).slice().forEach(function (fn) {
        try { fn(payload); } catch (e) { console.error('bus ' + ev, e); }
      });
    }
  };

  G.state = null;

  function startPos(mapId) {
    var m = G.data.maps && G.data.maps[mapId];
    var s = (m && m.start) || { x: 2, y: 2 };
    return { x: s.x + 0.5, y: s.y + 0.5 };
  }

  function defaults(name) {
    var p = startPos('vila');
    return {
      name: String(name || '').trim().slice(0, 20) || 'Herói',
      level: 1, xp: 0, gold: 0,
      hp: 100, maxHp: 100, mp: 30, maxMp: 30, atk: 10, def: 3,
      mapId: 'vila', x: p.x, y: p.y,
      facing: { x: 0, y: 1 },
      powers: ['golpe_luz'], inventory: {}, flags: {}, kills: {},
      passes: [], codes: [], wins: 0, losses: 0,
      hero: { body: 'm', outfit: 0, skin: '#e8b791', hair: '#4a2c1a', style: 0, cloth: '#3b6fd4', acc: 0, eyes: '#2a1d18', face: 0, back: 0, detail: '#e0303f', noArmor: 0 },
      buffs: {}, stats: {}, bounty: {}, attr: {}, gear: {}, pet: '', squad: [], admin: false, petsOwned: [], petXp: {}, savedAt: 0
    };
  }

  G.newState = function (name) {
    var s = G.state = defaults(name);
    if (G.prog && G.prog.recalcStats) {
      G.prog.recalcStats();
      s.hp = s.maxHp;
      s.mp = s.maxMp;
    }
    return s;
  };

  G.save = function () {
    if (!G.state) return false;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(G.state));
      return true;
    } catch (e) {
      return false;
    }
  };

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  /* Devolve true e preenche G.state se houver um jogo salvo valido. */
  G.load = function () {
    var saved;
    try {
      saved = JSON.parse((G.cloud && G.cloud.remote) || window.localStorage.getItem(KEY));
    } catch (e) {
      return false;
    }
    if (!isObj(saved)) return false;

    var s = defaults(saved.name);
    var baseHero = s.hero;
    Object.keys(s).forEach(function (k) {
      if (k === 'name') return;
      var d = s[k], v = saved[k];
      var ok = Array.isArray(d) ? Array.isArray(v)
        : isObj(d) ? isObj(v)
        : typeof d === 'number' ? Number.isFinite(v)
        : typeof v === typeof d;
      if (ok) s[k] = v;
    });
    if (G.data.maps && !G.data.maps[s.mapId]) {
      var p = startPos('vila');
      s.mapId = 'vila'; s.x = p.x; s.y = p.y;
    }
    var h = s.hero;
    ['skin', 'hair', 'cloth', 'eyes'].forEach(function (k) { if (!/^#[0-9a-f]{6}$/i.test(h[k])) h[k] = baseHero[k]; });
    G.state = s;
    if (G.prog && G.prog.recalcStats) G.prog.recalcStats();
    return true;
  };

  G.reset = function () {
    try { window.localStorage.removeItem(KEY); } catch (e) { /* sem armazenamento */ }
    G.state = null;
  };
})();
