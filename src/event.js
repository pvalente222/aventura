/* event.js: evento global. Todos os jogadores entram na mesma arena contra o Colosso (vida somada pela nuvem). */
(function () {
  'use strict';
  var G = window.G;
  var ev = null, players = {}, ref = null, boss = null, mine = 0, zones = [], banner = null, bar = null;
  var dismissed = '', noticeSeen = 0, t = { slam: 0, rain: 0, call: 0, send: 0 }, ghosts = {};

  function el(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function uid() { return (G.cloud.user && G.cloud.user.uid) || 'local'; }
  function online() { return !!(G.cloud.user && G.cloud.db); }
  function db(p) { return G.cloud.db.ref(p); }
  function app() { return document.getElementById('app'); }
  function total() {
    var n = 0;
    Object.keys(players).forEach(function (k) { if (k !== uid()) n += Number(players[k].d) || 0; });
    return n + mine;
  }
  function left() { return ev ? Math.max(0, ev.hp - total()) : 0; }
  function alive() { return !!ev && !ev.over && Date.now() < ev.ends && left() > 0; }
  function inside() { return G.state && G.state.mapId === 'evento'; }

  /* ---------- ciclo do evento ---------- */
  function load(v) {
    var changed = !ev || !v || ev.id !== v.id;
    if (changed) {
      if (ref) { ref.off(); ref = null; }
      players = {}; ghosts = {}; boss = null; zones = []; mine = 0;
    }
    ev = v;
    if (!ev) { hideBanner(); return; }
    if (changed) {
      var saved = G.state && G.state.evDmg;
      if (saved && saved.id === ev.id) mine = saved.d;
      if (online() && !ev.local) {
        var mineId = ev.id;
        ref = db('events/players/' + ev.id);
        ref.on('value', function (s) {
          if (!ev || ev.id !== mineId) return;
          players = s.val() || {};
          if (players[uid()]) mine = Math.max(mine, Number(players[uid()].d) || 0);
          check();
        });
      }
    }
    if (alive()) { if (!inside()) showBanner(); else place(); }
    else check();
  }
  function showBanner() {
    if (!alive() || inside() || dismissed === ev.id || banner || !G.state || !app()) return;
    banner = el('div', 'card evbanner', null, app());
    el('h3', null, '⚠️ EVENTO GLOBAL', banner);
    el('div', null, 'O Colosso do Eclipse apareceu! Entre na arena e lute junto com todos.', banner);
    var row = el('div', 'row', null, banner);
    var go = el('button', 'btn', '⚔️ Entrar na batalha', row), no = el('button', 'btn', 'Depois', row);
    go.type = no.type = 'button';
    go.onclick = join;
    no.onclick = function () { dismissed = ev.id; hideBanner(); };
    G.sound.play('boss');
  }
  function hideBanner() { if (banner) banner.remove(); banner = null; }
  function join() {
    if (!alive()) { G.ui.toast('O evento já acabou.'); hideBanner(); return; }
    hideBanner();
    var s = G.state;
    G.ui.closePanel();
    G.engine.changeMap('evento');
    s.hp = s.maxHp; s.mp = s.maxMp;
  }
  function place() {
    if (!inside() || !alive() || boss) return;
    var s = G.state, m = G.data.maps.evento;
    boss = G.combat.spawnCustom('colosso', { name: 'Colosso do Eclipse', hp: ev.hp, atk: Math.round(s.maxHp * 0.3 + s.def), def: 0, speed: 1.1, xp: 0, gold: 0, boss: true }, m.bossAt.x, m.bossAt.y);
    boss.hp = left();
    boss.onHit = hit;
    t.slam = 4; t.rain = 7; t.call = 14;
  }
  function hit(dmg) {
    if (!alive()) return;
    mine += Math.min(dmg, left());
    G.state.evDmg = { id: ev.id, d: mine };
    check();
  }
  function send() {
    var s = G.state;
    if (!online() || ev.local || !inside()) return;
    db('events/players/' + ev.id + '/' + uid()).set({ name: s.name.slice(0, 20), d: mine, x: Math.round(s.x * 100) / 100, y: Math.round(s.y * 100) / 100, t: Date.now(), hero: JSON.stringify(G.gear.look(Object.assign({ sword: true }, s.hero))).slice(0, 500) }).catch(function () {});
  }
  function check() {
    if (!ev || !G.state) return;
    if (boss) boss.hp = Math.max(0.001, left());
    if (left() > 0 || ev.over) return;
    var s = G.state;
    if (boss) { G.combat.remove(boss); boss = null; zones = []; G.render.burst(G.data.maps.evento.bossAt.x, G.data.maps.evento.bossAt.y, '#ffe36b'); }
    hideBanner();
    if (mine > 0 && s.evWon !== ev.id) {
      send();
      s.evWon = ev.id;
      var gold = 4000;
      s.gold += gold;
      G.loot.open(3); G.loot.open(3);
      G.save();
      G.engine.pause();
      G.ui.dialog('🏆 O Colosso caiu!', ['Todos juntos, os heróis de Alvorim derrubaram o Colosso do Eclipse.', 'Você causou ' + Math.round(mine) + ' de dano. Recompensa: ' + gold + ' de ouro e 2 baús lendários.'], function () {
        G.engine.resume();
        if (inside()) G.engine.changeMap('vila');
      });
    }
  }
  function end(msg) {
    if (boss) { G.combat.remove(boss); boss = null; }
    zones = [];
    hideBanner();
    if (inside()) { G.engine.changeMap('vila'); G.ui.toast(msg); }
  }

  /* ---------- ataques do Colosso ---------- */
  function zone(x, y, r, wait, frac) { zones.push({ x: x, y: y, r: r, t: 0, wait: wait, frac: frac }); }
  function attacks(dt) {
    var s = G.state, rage = left() < ev.hp * 0.35 ? 0.6 : 1;
    t.slam -= dt; t.rain -= dt; t.call -= dt;
    if (t.slam <= 0) { t.slam = 7 * rage; zone(boss.x, boss.y, 4.2, 1.2, 0.6); }
    if (t.rain <= 0) {
      t.rain = 6 * rage;
      zone(s.x, s.y, 1.7, 1.1, 0.4);
      for (var i = 0; i < 7; i++) zone(s.x + Math.random() * 10 - 5, s.y + Math.random() * 8 - 4, 1.5, 1.1 + i * 0.2, 0.4);
    }
    if (t.call <= 0) {
      t.call = 22 * rage;
      var minions = G.combat.enemies.filter(function (e) { return e.id === 'sombra'; }).length;
      for (var k = minions; k < 3; k++) {
        var m = G.combat.spawnCustom('sombra', { name: 'Sombra', hp: 90 + s.atk * 3, atk: Math.round(s.maxHp * 0.08 + s.def), def: 0, speed: 1.9, xp: 30, gold: 20 }, boss.x + (k - 1) * 1.4, boss.y + 1.5);
        m.temp = true;
      }
    }
  }
  function step(dt) {
    if (!inside() || !ev) return;
    if (!alive()) { if (ev.over || Date.now() >= ev.ends) end('O tempo do evento acabou.'); return; }
    place();
    if (!boss) return;
    attacks(dt);
    for (var i = zones.length - 1; i >= 0; i--) {
      var z = zones[i];
      if (!z) continue; /* o golpe anterior pode ter derrubado o herói e limpado a lista */
      z.t += dt;
      if (z.t < z.wait) continue;
      G.combat.ring(z.x, z.y, z.r, '#ff5a5a', 0.45);
      if (Math.hypot(G.state.x - z.x, G.state.y - z.y) <= z.r) G.combat.strike(z.frac);
      zones.splice(i, 1);
    }
    t.send -= dt;
    if (t.send <= 0) { t.send = 0.5; send(); }
  }
  function hud() {
    var show = alive() && inside();
    if (!show) { if (bar) bar.remove(); bar = null; if (alive()) showBanner(); else hideBanner(); return; }
    if (!bar || !bar.isConnected) {
      bar = el('div', 'evbar', null, app());
      el('span', null, '', bar); el('i', null, null, el('div', 'prog', null, bar));
    }
    var secs = Math.max(0, Math.round((ev.ends - Date.now()) / 1000));
    bar.firstChild.textContent = 'Colosso ' + Math.ceil(left()).toLocaleString('pt-BR') + ' · heróis: ' + (1 + others().length) + ' · ' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
    bar.querySelector('i').style.width = (left() / ev.hp * 100) + '%';
  }
  function color(c) { return typeof c === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c); }
  function safeHero(json) {
    try {
      var h = JSON.parse(json), o = { body: h.body === 'f' ? 'f' : 'm', outfit: Number(h.outfit) || 0, style: Number(h.style) || 0, acc: Number(h.acc) || 0, face: Number(h.face) || 0, back: Number(h.back) || 0, sword: true }, w = h.wpn || {};
      if (color(w.color) && /^[a-z]{1,12}$/.test(w.kind) && /^[a-z]{1,12}$/.test(w.id)) o.wpn = { id: w.id, kind: w.kind, color: w.color, glow: !!w.glow };
      if (/^[a-z]{1,12}$/.test(h.armor)) o.armor = h.armor;
      ['skin', 'cloth', 'hair', 'eyes', 'detail', 'arm', 'hat', 'crown'].forEach(function (k) { if (color(h[k])) o[k] = h[k]; });
      o.skin = o.skin || '#e0b090'; o.cloth = o.cloth || '#3566c4'; o.hair = o.hair || '#3a2418';
      return o;
    } catch (e) { return null; }
  }
  /* outros heróis na arena, com posição suavizada */
  function others() {
    if (!inside() || !ev) return [];
    var list = [], now = Date.now();
    Object.keys(players).forEach(function (k) {
      var p = players[k];
      if (k === uid() || !(now - p.t < 6000)) return;
      var g = ghosts[k] = ghosts[k] || { x: p.x, y: p.y, w: 0, yaw: 0 };
      var dx = p.x - g.x, dy = p.y - g.y;
      g.x += dx * 0.08; g.y += dy * 0.08;
      if (Math.hypot(dx, dy) > 0.1) { g.yaw = Math.atan2(dx, dy); g.w += 0.2; }
      if (g.json !== p.hero) { g.json = p.hero; g.hero = safeHero(p.hero); }
      g.name = String(p.name || '').slice(0, 20);
      if (g.hero) list.push(g);
    });
    return list.slice(0, 30);
  }

  /* ---------- controles usados pelo ADM ---------- */
  function fail() { G.ui.toast('O servidor recusou. Cole as regras novas no Firebase e tente de novo.'); }
  function start(hp, minutes, solo) {
    var v = { id: 'e' + Date.now(), hp: hp, ends: Date.now() + minutes * 60000, by: G.state.name.slice(0, 20) };
    if (solo || !online()) { v.local = true; load(v); join(); return; }
    db('events/boss').set(v).then(function () { G.ui.toast('Evento iniciado! Todos foram chamados.'); }, fail);
  }
  function stop() {
    if (!ev) return;
    if (ev.local) { var e = ev; e.over = true; end('Evento encerrado.'); load(null); return; }
    db('events/boss').set(Object.assign({}, ev, { over: true })).then(function () { G.ui.toast('Evento encerrado.'); }, fail);
  }
  function notice(text) {
    if (!online()) { G.ui.toast('Entre com o Google para enviar avisos.'); return; }
    db('events/notice').set({ text: String(text).slice(0, 120), ts: Date.now() }).then(function () { G.ui.toast('Aviso enviado.'); }, fail);
  }

  G.cloud.onUser(function () {
    if (G.event.listening) return;
    G.event.listening = true;
    db('events/boss').on('value', function (s) {
      var v = s.val();
      if (ev && ev.local) return;
      if (v && v.over) { if (ev && ev.id === v.id) { ev.over = true; end('O evento foi encerrado.'); } return; }
      load(v && v.id && v.hp > 0 ? v : null);
    });
    db('events/notice').on('value', function (s) {
      var n = s.val();
      if (!n || n.ts === noticeSeen || Date.now() - n.ts > 120000) return;
      noticeSeen = n.ts;
      G.ui.toast('📣 ' + String(n.text).slice(0, 120));
    });
  });
  G.bus.on('map', function (id) {
    if (id !== 'evento') { boss = null; zones = []; return; }
    boss = null; zones = []; hideBanner(); place();
  });
  setInterval(hud, 400);

  G.event = {
    step: step, safeHero: safeHero, others: others, zones: function () { return inside() ? zones : []; }, start: start, stop: stop, notice: notice, join: join,
    info: function () { return ev && alive() ? { left: left(), hp: ev.hp, ends: ev.ends, players: Object.keys(players).length, local: !!ev.local } : null; }
  };
})();
