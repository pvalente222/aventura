/* pets.js: companheiros que seguem o herói e lutam junto */
(function () {
  'use strict';
  var G = window.G;
  var species = {
    lume: { name: 'Lume', emoji: '🦊', desc: 'Raposa de fogo. Atira chamas de longe.', ranged: '#ff8a2a', power: 0.7, cd: 1.4, starter: true, price: 300 },
    tuga: { name: 'Tuga', emoji: '🐢', desc: 'Tartaruga guardiã. Morde de perto e cura você.', heal: 0.06, power: 0.6, cd: 1.5, starter: true, price: 300 },
    coruja: { name: 'Nix', emoji: '🦉', desc: 'Coruja estelar. Rápida e devolve MP.', ranged: '#b99cff', mana: 3, power: 0.5, cd: 1.0, starter: true, price: 300 },
    coelho: { name: 'Pipoca', emoji: '🐰', desc: 'Coelho veloz que cura um pouco.', heal: 0.04, power: 0.45, cd: 0.8, price: 600 },
    gato: { name: 'Mingau', emoji: '🐱', desc: 'Gato ágil, arranha muito rápido.', power: 0.6, cd: 0.7, price: 900 },
    pinguim: { name: 'Gelinho', emoji: '🐧', desc: 'Atira bolas de gelo.', ranged: '#9fe8ff', power: 0.95, cd: 1.3, price: 1800 },
    panda: { name: 'Bambu', emoji: '🐼', desc: 'Forte e protetor, cura bastante.', heal: 0.09, power: 0.9, cd: 1.5, price: 3500 },
    unicornio: { name: 'Estrela', emoji: '🦄', desc: 'Lendário. Só sai de baús e ovos.', ranged: '#ff9ce6', heal: 0.05, mana: 3, power: 1.3, cd: 1.1, rare: true, how: 'Baús e ovos (raro)' },
    fenix: { name: 'Fênix', emoji: '🐦‍🔥', desc: 'Lendária. O pet mais poderoso.', ranged: '#ffb52e', heal: 0.07, power: 1.7, cd: 1.1, rare: true, how: 'Baús e ovos (muito raro)' },
    lobinho: { name: 'Floco', emoji: '🐺', desc: 'Lobo branco que morde sem parar.', power: 0.75, cd: 0.9, how: 'Derrote 8 lobos', need: function (s) { return (s.kills.lobo || 0) >= 8; } },
    pedrito: { name: 'Pedrito', emoji: '🗿', desc: 'Mini golem de soco pesado.', power: 1.4, cd: 1.8, how: 'Vença o Golem de Pedra', need: function (s) { return !!s.flags.boss_golem_pedra; } },
    draguinho: { name: 'Faísca', emoji: '🐲', desc: 'Filhote de dragão. O mais forte.', ranged: '#3fe0cd', power: 1.3, cd: 1.3, how: 'Vença o Dragão Ancestral', need: function (s) { return !!s.flags.boss_dragao; } }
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
  /* sorteia um pet (ovo ou baú); repetido vira ouro */
  function hatch(tier) {
    var roll = Math.random(), pool;
    if (roll < (tier >= 2 ? 0.08 : 0.02)) pool = ['fenix'];
    else if (roll < (tier >= 2 ? 0.28 : 0.1)) pool = ['unicornio'];
    else pool = ['lume', 'tuga', 'coruja', 'coelho', 'gato', 'pinguim', 'panda'];
    var id = pool[Math.floor(Math.random() * pool.length)], sp = species[id];
    if (owns(id)) { G.state.gold += 200; return sp.emoji + ' ' + sp.name + ' repetido: +200 de ouro'; }
    G.state.petsOwned.push(id);
    if (G.sound) G.sound.play('pet');
    if (G.state.squad.length < MAX) { G.state.squad.push(id); place(); }
    return sp.emoji + ' NOVO PET: ' + sp.name + '!';
  }
  function egg() {
    if (G.state.gold < 1200) return null;
    G.state.gold -= 1200;
    var t = hatch(1); G.save();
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
      var dmg = s.atk * sp.power * (1 + 0.06 * (level(body.id) - 1)) * (s.passes.indexOf('pet') >= 0 ? 1.5 : 1);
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
  G.pets = { species: species, bodies: bodies, max: MAX, level: level, owns: owns, inSquad: inSquad, toggle: toggle, adopt: adopt, hatch: hatch, egg: egg, update: update, place: place, unlock: unlock };
})();
