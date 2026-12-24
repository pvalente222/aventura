/* engine.js: loop, entrada, movimento, interacao, mapas e desenho */
(function () {
  'use strict';

  var G = window.G;
  var SPEED = 4.8;            // tiles por segundo
  var R = 0.3;              // meia largura do jogador, em tiles
  var WALK = { '.': true, ',': true, 'd': true };
  
  var raf = 0, running = false, paused = false;
  var last = 0, clock = 0, saveTimer = 0, attackTimer = 0;
  var keys = {};
  var input = { dx: 0, dy: 0 };
  var portalKey = null;     // portal em que o jogador esta parado (evita repetir)
  var pendingDeath = false, pendingEnding = false;
  var bound = false;

  function curMap() {
    return G.state && G.data.maps && G.data.maps[G.state.mapId];
  }

  function tileAt(map, tx, ty) {
    if (!map || tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return '#';
    return (map.tiles[ty] || '').charAt(tx) || '#';
  }

  function walkable(x, y) {
    return WALK[tileAt(curMap(), Math.floor(x), Math.floor(y))] === true;
  }

  function fits(x, y) {
    return walkable(x - R, y - R) && walkable(x + R, y - R) &&
           walkable(x - R, y + R) && walkable(x + R, y + R);
  }

  function toast(msg) { G.bus.emit('toast', msg); }

  function clearInput() {
    keys = {};
    input.dx = 0;
    input.dy = 0;
  }

  /* ---------- mapas ---------- */

  function portalAt(map, x, y) {
    var tx = Math.floor(x), ty = Math.floor(y);
    return (map.portals || []).filter(function (p) { return p.x === tx && p.y === ty; })[0];
  }

  /* x,y: indices de tile (ou posicao dentro do tile); sem eles usa o start do mapa. */
  function changeMap(id, x, y) {
    var map = G.data.maps && G.data.maps[id];
    var s = G.state;
    if (!map || !s) return false;
    if (!Number.isFinite(x) || !Number.isFinite(y)) { x = map.start.x; y = map.start.y; }
    s.mapId = id;
    s.x = Math.floor(x) + 0.5;
    s.y = Math.floor(y) + 0.5;
    portalKey = portalAt(map, s.x, s.y) ? Math.floor(s.x) + ',' + Math.floor(s.y) : null;
    G.combat.reset(id);
    G.pets.place();
    G.bus.emit('map', id);
    G.save();
    return true;
  }

  function checkPortal() {
    var s = G.state, map = curMap();
    var p = portalAt(map, s.x, s.y);
    if (!p) { portalKey = null; return; }
    var key = p.x + ',' + p.y;
    if (key === portalKey) return;
    portalKey = key;
    if (p.minLevel && s.level < p.minLevel) {
      toast('Você precisa chegar ao nível ' + p.minLevel + ' para passar.');
      return;
    }
    if (p.requiresFlag && !s.flags[p.requiresFlag]) {
      if (/^key_/.test(p.requiresFlag)) { toast('O portal está selado. Abra a Jornada no menu para saber como abrir.'); return; }
      var boss = String(p.requiresFlag).replace(/^boss_/, '');
      var mon = G.data.monsters && G.data.monsters[boss];
      toast(mon ? 'Caminho bloqueado. Derrote ' + mon.name + ' primeiro.' : 'Caminho bloqueado.');
      return;
    }
    if (changeMap(p.to, p.tx, p.ty)) {
      clearInput();
      var lore = G.data.lore, area = lore && lore.areas && lore.areas[p.to];
      if (area) toast(area.name);
    }
  }

  /* ---------- interacao ---------- */

  function showDialog(title, lines) {
    if (!G.ui || !G.ui.dialog) return;
    pause();
    G.ui.dialog(title, lines, resume);
  }

  function chestFlag(c) { return 'chest_' + G.state.mapId + '_' + c.id; }

  function talk(npc) {
    var info = G.data.lore.npcs[npc.id];
    if (!info) return;
    var s = G.state;
    s.flags['talk_' + npc.id] = true;
    var lines = info.after && s.flags[info.after[0]] ? info.after[1] : info.lines;
    pause();
    G.ui.dialog(info.name, lines, function () {
      resume();
      if (info.role === 'petshop') G.shop.open('pets');
      else if (info.role === 'loja') G.shop.open('itens');
    });
  }

  function openChest(c) {
    var s = G.state;
    s.flags[chestFlag(c)] = true;
    if (c.power && s.powers.indexOf(c.power) < 0) {
      s.powers.push(c.power);
      toast('Novo poder: ' + G.data.powers[c.power].name);
    }
    G.loot.open(c.tier);
  }

  function interact() {
    var s = G.state, map = curMap();
    if (!running || paused || !map) return false;
    var best = null, bestD = 1.4;
    function consider(o, fn) {
      var d = Math.hypot(o.x + 0.5 - s.x, o.y + 0.5 - s.y);
      if (d <= bestD) { bestD = d; best = fn; }
    }
    (map.npcs || []).forEach(function (n) {
      consider(n, function () { talk(n); });
    });
    (map.chests || []).forEach(function (c) {
      if (!s.flags[chestFlag(c)]) consider(c, function () { openChest(c); });
    });
    if (G.mission) G.mission.objects().forEach(function (o) { consider(o, o.use); });
    if (!best) return false;
    clearInput();
    best();
    return true;
  }

  /* ---------- controle ---------- */

  function pause() { paused = true; clearInput(); }
  function resume() { paused = false; last = 0; clearInput(); }

  function typing(el) {
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ||
      el.tagName === 'SELECT' || el.isContentEditable);
  }

  var DIRS = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right'
  };

  function onKeyDown(e) {
    if (!running || paused || !G.state) return;
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    var digit = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
    if (DIRS[e.code]) {
      keys[e.code] = true;
    } else if (e.code === 'Space') {
      keys.Space = true;
      if (!e.repeat) attack();
    } else if (e.code === 'KeyE') {
      if (!e.repeat) interact();
    } else if (digit) {
      var id = G.state.powers[digit[1] - 1];
      if (!e.repeat && id && G.combat && G.combat.cast) G.combat.cast(id);
    } else {
      return;
    }
    e.preventDefault();
  }

  function onKeyUp(e) {
    delete keys[e.code];
    // impede que o espaco "clique" um botao que ficou com foco
    if (e.code === 'Space' && running && !paused && !typing(e.target)) e.preventDefault();
  }

  function attack() {
    attackTimer = 0.35;
    if (G.combat && G.combat.attack) G.combat.attack();
  }

  function bind() {
    if (bound) return;
    bound = true;
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInput);
    window.addEventListener('pagehide', function () { if (running) G.save(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && running) { clearInput(); G.save(); }
    });
    document.addEventListener('focusin', function (e) { if (typing(e.target)) clearInput(); });
    G.bus.on('death', function () { if (running) pendingDeath = true; });
    G.bus.on('boss', function (id) { if (running && G.data.lore.bossScenes[id]) pendingEnding = id; });
  }

  /* ---------- atualizacao ---------- */

  function die() {
    var s = G.state;
    pendingDeath = false;
    var lost = Math.floor(s.gold * 0.1);
    s.gold -= lost;
    s.hp = s.maxHp;
    s.mp = s.maxMp;
    clearInput();
    changeMap('vila');
    G.bus.emit('stats');
    toast('Você caiu e voltou à vila. Perdeu ' + lost + ' de ouro.');
  }

  function ending() {
    var id = pendingEnding;
    pendingEnding = false;
    G.save();
    if (G.cut) { pause(); G.cut.defeat(id, resume); }
    else showDialog(G.data.lore.title, G.data.lore.bossScenes[id]);
  }

  function move(dt) {
    var s = G.state;
    var dx = input.dx || 0, dy = input.dy || 0;
    var k = {};
    Object.keys(keys).forEach(function (c) { if (DIRS[c]) k[DIRS[c]] = true; });
    dx += (k.right ? 1 : 0) - (k.left ? 1 : 0);
    dy += (k.down ? 1 : 0) - (k.up ? 1 : 0);
    var len = Math.hypot(dx, dy);
    if (!len) return;
    s.facing = { x: dx / len, y: dy / len };
    if (len > 1) { dx /= len; dy /= len; }
    var step = SPEED * (s.speed || 1) * dt;
    if (fits(s.x + dx * step, s.y)) s.x += dx * step;
    if (fits(s.x, s.y + dy * step)) s.y += dy * step;
  }

  function update(dt) {
    clock += dt;
    move(dt);
    attackTimer -= dt;
    if (keys.Space && attackTimer <= 0) attack();
    G.combat.update(dt);
    G.pets.update(dt);
    G.loot.update(dt);
    if (G.event) G.event.step(dt);
    if (G.mission) G.mission.step(dt);
    if (pendingDeath || G.state.hp <= 0) { die(); return; }
    if (pendingEnding) { ending(); return; }
    checkPortal();
    saveTimer += dt;
    if (saveTimer >= 10) { saveTimer = 0; G.save(); }
  }

  /* ---------- loop ---------- */

  function frame(now) {
    if (!running) return;
    raf = window.requestAnimationFrame(frame);
    var dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0;
    last = now;
    if (!G.state) return;
    if (!paused) update(dt);
    G.render.frame();
  }

  function start() {
    if (!G.state) return;
    stop();
    if (!G.render.ok()) { toast('Este navegador não conseguiu abrir o 3D (WebGL).'); return; }
    bind();
    var s = G.state, map = curMap();
    if (!map) s.mapId = 'vila';
    if (!curMap()) return;
    if (!fits(s.x, s.y)) { s.x = curMap().start.x + 0.5; s.y = curMap().start.y + 0.5; }
    running = true;
    paused = false;
    last = 0;
    saveTimer = 0;
    clearInput();
    portalKey = portalAt(curMap(), s.x, s.y) ? Math.floor(s.x) + ',' + Math.floor(s.y) : null;
    G.combat.reset(s.mapId);
    G.pets.place();
    G.bus.emit('map', s.mapId);
    G.bus.emit('stats');
    G.save();
    raf = window.requestAnimationFrame(frame);
  }

  function stop() {
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    running = false;
    pendingDeath = false;
    pendingEnding = false;
    clearInput();
  }

  G.engine = {
    start: start, stop: stop, pause: pause, resume: resume,
    walkable: walkable, changeMap: changeMap, interact: interact,
    input: input
  };
})();
