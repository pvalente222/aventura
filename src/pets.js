/* pets.js: companheiros que seguem o herói e lutam junto */
(function () {
  'use strict';
  var G = window.G;
  /* ranks do mais comum ao mais raro */
  var RANKS = ['F', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
  var COLOR = { F: '#9aa0b4', D: '#7ac96b', C: '#4ab8e8', B: '#5a7bff', A: '#b366ff', S: '#ffb52e', SS: '#ff5a6e', SSS: '#ff6ff0' };
  var POWER = { F: 0.45, D: 0.6, C: 0.8, B: 1.05, A: 1.35, S: 1.75, SS: 2.3, SSS: 3 };
  function sp(rank, icon, name, desc, extra) {
    var o = { rank: rank, emoji: icon, name: name, desc: desc, power: POWER[rank], cd: 1.2 };
    for (var k in extra || {}) o[k] = extra[k];
    return o;
  }
  var species = {
    fagulha: sp('F', '\uE001', 'Fagulha', 'Espírito de fogo recém-nascido.', { ranged: '#ff8a2a', starter: true, price: 300 }),
    brotinho: sp('F', '\uE002', 'Brotinho', 'Espírito da floresta que cura um pouco.', { heal: 0.03, starter: true, price: 300 }),
    morcegaz: sp('D', '\uE003', 'Morcegaz', 'Diabrete das sombras, rápido e devolve MP.', { mana: 2, cd: 0.9, starter: true, price: 800 }),
    cogumelo: sp('D', '\uE004', 'Fungo Ancião', 'Guardião cogumelo de esporos curativos.', { heal: 0.05, price: 900 }),
    kitsune: sp('C', '\uE005', 'Kitsune', 'Raposa espiritual de três caudas.', { ranged: '#7ad7ff', price: 2500 }),
    golem_cristal: sp('C', '\uE006', 'Golem de Cristal', 'Soco pesado de cristal vivo.', { cd: 1.6, power: 1.05, how: 'Vença o Golem de Pedra', need: function (s) { return !!s.flags.boss_golem_pedra; } }),
    grifo: sp('B', '\uE007', 'Grifo', 'Águia e leão. Ataca do alto.', { cd: 1.0 }),
    cerbero: sp('B', '\uE008', 'Cérbero', 'Cão de três cabeças que morde sem parar.', { cd: 0.8 }),
    raiju: sp('A', '\uE009', 'Raiju', 'Tigre do trovão. Atira relâmpagos.', { ranged: '#ffe94d', cd: 0.9 }),
    leviata: sp('A', '\uE00A', 'Leviatã', 'Serpente marinha que cura e ataca.', { ranged: '#35d0c0', heal: 0.06 }),
    glacius: sp('S', '\uE00B', 'Glacius', 'Dragão de gelo.', { ranged: '#bdf3ff', heal: 0.04 }),
    fenix: sp('S', '\uE00C', 'Fênix', 'Ave imortal que renova sua vida.', { ranged: '#ffb52e', heal: 0.09 }),
    umbra: sp('SS', '\uE00D', 'Umbra', 'Dragão negro nascido do eclipse.', { ranged: '#c95bff', mana: 3 }),
    serafim: sp('SS', '\uE00E', 'Serafim', 'Guardião alado de seis asas.', { ranged: '#fff3a0', heal: 0.1, mana: 3 }),
    solaris: sp('SSS', '\uE00F', 'Solaris', 'O Dragão da Aurora, filho do próprio sol.', { ranged: '#ffd23f', heal: 0.1, mana: 4, cd: 0.9 }),
    nyx: sp('SSS', '\uE010', 'Nyx', 'Rainha da noite estrelada.', { ranged: '#8f7bff', heal: 0.08, mana: 6, cd: 0.8 })
  };
  /* pets antigos viram os novos, sem perder experiência */
  var OLD = { lume: 'fagulha', tuga: 'brotinho', coruja: 'morcegaz', coelho: 'cogumelo', gato: 'kitsune', pinguim: 'golem_cristal', panda: 'cerbero', lobinho: 'grifo', pedrito: 'golem_cristal', draguinho: 'raiju', unicornio: 'leviata' };
  function migrate() {
    var s = G.state;
    if (!s) return;
    function nv(id) { return species[id] ? id : OLD[id]; }
    function list(a) { return a.map(nv).filter(function (id, i, all) { return id && all.indexOf(id) === i; }); }
    s.petsOwned = list(s.petsOwned);
    s.squad = list(s.squad);
    s.pet = nv(s.pet) || s.squad[0] || '';
    Object.keys(s.petXp).forEach(function (id) { if (OLD[id]) { s.petXp[OLD[id]] = Math.max(s.petXp[OLD[id]] || 0, s.petXp[id]); delete s.petXp[id]; } });
    s.passes = []; // os Game Passes saíram do jogo
  }
  var load = G.load;
  G.load = function () {
    var ok = load();
    if (ok) { migrate(); G.prog.recalcStats(); }
    return ok;
  };
  var MAX = 3, bodies = [];

  function level(id) { return Math.min(20, 1 + Math.floor(Math.sqrt((G.state.petXp[id] || 0) / 60))); }
  function owns(id) { return G.state.petsOwned.indexOf(id) >= 0; }
  function unlock() {
    var s = G.state;
    if (!s) return;
    Object.keys(species).forEach(function (id) {
      if (species[id].need && !owns(id) && species[id].need(s)) {
        s.petsOwned.push(id);
        G.bus.emit('toast', 'Novo pet: ' + species[id].emoji + ' ' + species[id].name + '! Veja em Pets.');
        G.save();
      }
    });
  }
  /* squad: até 3 pets lutando juntos; s.pet guarda o líder */
  function inSquad(id) { return G.state.squad.indexOf(id) >= 0; }
  function toggle(id) {
    var s = G.state, i = s.squad.indexOf(id);
    if (!species[id] || !owns(id)) return false;
    if (i >= 0) { if (s.squad.length === 1) return false; s.squad.splice(i, 1); }
    else { if (s.squad.length >= MAX) return false; s.squad.push(id); }
    s.pet = s.squad[0]; place(); G.save();
    return true;
  }
  /* sorteia um rank pela tabela de chances e depois um pet daquele rank; repetido vira ouro */
  var EGG = { F: 30, D: 30, C: 25, B: 12, A: 3 };
  var REFUND = { F: 100, D: 200, C: 500, B: 1000, A: 2500, S: 6000, SS: 15000, SSS: 40000 };
  function hatch(odds) {
    var total = 0, k, rank;
    for (k in odds) total += odds[k];
    var roll = Math.random() * total;
    for (k in odds) { rank = k; if ((roll -= odds[k]) < 0) break; }
    var pool = Object.keys(species).filter(function (id) { return species[id].rank === rank; });
    var id = pool[Math.floor(Math.random() * pool.length)], p = species[id];
    if (owns(id)) { G.state.gold += REFUND[rank]; return p.emoji + ' ' + p.name + ' (' + rank + ') repetido: +' + REFUND[rank] + ' de ouro'; }
    G.state.petsOwned.push(id);
    if (G.sound) G.sound.play('pet');
    if (G.state.squad.length < MAX) { G.state.squad.push(id); place(); }
    return p.emoji + ' NOVO PET rank ' + rank + ': ' + p.name + '!';
  }
  function egg() {
    if (G.state.gold < 1500) return null;
    G.state.gold -= 1500;
    var t = hatch(EGG); G.save();
    return t;
  }
  function adopt(id) {
    var s = G.state;
    if (!species[id] || !species[id].price || owns(id) || s.gold < species[id].price) return false;
    s.gold -= species[id].price; s.petsOwned.push(id); G.save(); if (G.sound) G.sound.play('pet');
    return true;
  }
  function place() {
    var s = G.state;
    if (!s) return;
    var list = s.squad.filter(function (id, i) { return species[id] && owns(id) && s.squad.indexOf(id) === i; }).slice(0, MAX);
    if (!list.length && species[s.pet] && owns(s.pet)) list = [s.pet];
    s.squad = list;
    bodies.length = 0;
    list.forEach(function (id, i) {
      bodies.push({ id: id, x: s.x + (i - 1) * 0.7, y: s.y + 0.5, timer: i * 0.4, healT: 0 });
    });
  }
  /* posição de cada vaga em relação ao herói: [para trás, para o lado] */
  var SLOTS = [[0.8, 0.7], [0.8, -0.7], [1.5, 0]];
  function fight(body, slot, dt) {
    var s = G.state, sp = species[body.id];
    var target = null, best = sp.ranged ? 5 : 3.5;
    G.combat.enemies.forEach(function (e) {
      var d = Math.hypot(e.x - s.x, e.y - s.y);
      if (d < best) { best = d; target = e; }
    });
    var back = SLOTS[slot][0], side = SLOTS[slot][1], f = s.facing;
    var gx = s.x - f.x * back + f.y * side, gy = s.y - f.y * back - f.x * side, stop = 0.15;
    if (target) { gx = target.x + (slot - 1) * 0.3; gy = target.y; stop = sp.ranged ? 3 : 0.7; }
    var dx = gx - body.x, dy = gy - body.y, d = Math.hypot(dx, dy);
    if (Math.hypot(body.x - s.x, body.y - s.y) > 7) { body.x = s.x; body.y = s.y; }
    else if (d > stop) { var step = Math.min(d - stop, (target ? 5 : 4.5) * dt); body.x += dx / d * step; body.y += dy / d * step; }
    body.timer -= dt;
    if (target && body.timer <= 0) {
      var tx = target.x - body.x, ty = target.y - body.y, td = Math.hypot(tx, ty) || 1;
      var dmg = s.atk * sp.power * (1 + 0.06 * (level(body.id) - 1));
      var hit = false;
      if (sp.ranged && td < 5) {
        G.combat.projectiles.push({ x: body.x, y: body.y, vx: tx / td * 8, vy: ty / td * 8, left: 6, dmg: dmg, color: sp.ranged });
        hit = true;
      } else if (!sp.ranged && td <= 1 + target.r) {
        G.render.burst(target.x, target.y, '#ffffff');
        G.combat.damage(target, dmg);
        hit = true;
      }
      if (hit) { body.timer = sp.cd; if (sp.mana) s.mp = Math.min(s.maxMp, s.mp + sp.mana); }
    }
    body.healT -= dt;
    if (sp.heal && body.healT <= 0 && s.hp < s.maxHp) {
      body.healT = 5;
      s.hp = Math.min(s.maxHp, s.hp + Math.ceil(s.maxHp * sp.heal));
      G.render.burst(s.x, s.y, '#7dff9a');
    }
  }
  function update(dt) {
    bodies.forEach(function (b, i) { fight(b, i, dt); });
  }
  G.bus.on('kill', function (e) {
    var s = G.state;
    s.squad.forEach(function (id) {
      var before = level(id);
      s.petXp[id] = (s.petXp[id] || 0) + e.xp;
      if (level(id) > before) G.bus.emit('toast', species[id].name + ' subiu para o nível ' + level(id) + '!');
    });
    unlock();
  });
  G.pets = { species: species, ranks: RANKS, color: COLOR, eggOdds: EGG, migrate: migrate, bodies: bodies, max: MAX, level: level, owns: owns, inSquad: inSquad, toggle: toggle, adopt: adopt, hatch: hatch, egg: egg, update: update, place: place, unlock: unlock };
})();
