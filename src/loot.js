/* loot.js: baús de recompensa (no mapa e deixados por monstros), ovos e bônus temporários */
(function () {
  'use strict';
  var G = window.G;
  var drops = [], TIERS = ['comum', 'incomum', 'raro', 'lendário'];
  var COLORS = ['#d9a066', '#6fdc7a', '#6ab8ff', '#ffcf3f'];
  /* chance (%) de cada monstro deixar baú: [comum, incomum, raro, lendário] */
  var DROPS = {
    slime: [10, 3, 0.5, 0.05], javali: [10, 4, 0.8, 0.1], abelha: [10, 4, 0.8, 0.1], lobo: [10, 5, 1, 0.15],
    caranguejo: [9, 6, 1.5, 0.2], agua_viva: [9, 6, 1.5, 0.2], morcego: [9, 6, 1.8, 0.25], aranha: [9, 7, 2, 0.3],
    sapo: [8, 7, 2.5, 0.35], planta: [8, 8, 2.5, 0.4], lobo_gelo: [7, 8, 3, 0.5], boneco_neve: [7, 8, 3, 0.6],
    salamandra: [8, 8, 3, 0.5], elemental_fogo: [7, 8, 3.5, 0.6], draco: [7, 8, 4, 0.8], esqueleto: [6, 9, 4, 0.9],
    cavaleiro_sombrio: [6, 9, 4.5, 1], sombra: [5, 10, 5, 1.5]
  };
  /* chance de vir um pet em cada baú e de qual rank */
  var PETS = [
    { chance: 0.08, odds: { F: 80, D: 20 } },
    { chance: 0.15, odds: { F: 35, D: 45, C: 20 } },
    { chance: 0.3, odds: { D: 25, C: 45, B: 25, A: 5 } },
    { chance: 1, odds: { A: 55, S: 30, SS: 12, SSS: 3 } }
  ];
  function rand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(l) { return l[rand(0, l.length - 1)]; }

  /* sorteia o conteúdo conforme a raridade (0 a 3) e entrega */
  function reward(tier) {
    var s = G.state, got = [], items = G.data.progression.items;
    var gold = Math.round(rand(20, 45) * [1, 2.5, 5, 14][tier] * (1 + s.level / 8) * 0.4 * G.shop.goldMult());
    s.gold += gold; got.push('🪙 ' + gold + ' de ouro');
    var pool = [['potion', 'ether', 'herb'], ['potion', 'superpotion', 'ether'], ['superpotion', 'pocao_ouro', 'pocao_xp'], ['pocao_ouro', 'pocao_xp', 'elixir']][tier];
    var id = pick(pool), qty = tier === 0 ? rand(1, 2) : rand(1, 3);
    G.prog.addItem(id, qty); got.push(items[id].emoji + ' ' + qty + 'x ' + items[id].name);
    if (Math.random() < PETS[tier].chance) got.push(G.pets.hatch(PETS[tier].odds));
    s.stats.chests = (s.stats.chests || 0) + 1;
    return got;
  }
  function open(tier) {
    var got = reward(tier);
    G.ui.reward('Baú ' + TIERS[tier], got, tier);
    G.render.burst(G.state.x, G.state.y, COLORS[tier]);
    G.save();
  }
  /* um único sorteio por monstro, do mais raro para o mais comum */
  function chestFor(e) {
    if (e.boss) return 3;
    var table = DROPS[e.id] || DROPS.sombra, mult = (e.elite ? 4 : 1) * (1 + (G.state.luck || 0)), roll = Math.random() * 100;
    for (var t = 3; t >= 0; t--) if ((roll -= table[t] * mult) < 0) return t;
    return -1;
  }
  if (G.chapters) G.chapters.list.forEach(function (c, i) { c.mobs.forEach(function (m) { DROPS[m[0]] = [4, 9, 5 + i * 0.5, 1.5 + i * 0.3]; }); });
  G.bus.on('kill', function (e) {
    if (e.elite) G.state.stats.elites = (G.state.stats.elites || 0) + 1;
    var tier = chestFor(e);
    if (tier >= 0) drops.push({ x: e.x, y: e.y, tier: tier, age: 0 });
  });
  G.bus.on('map', function () { drops.length = 0; });

  function update(dt) {
    var s = G.state;
    ['gold', 'xp'].forEach(function (k) {
      if (s.buffs[k] > 0 && (s.buffs[k] -= dt) <= 0) { delete s.buffs[k]; G.bus.emit('toast', 'O efeito da poção acabou.'); }
    });
    for (var i = drops.length - 1; i >= 0; i--) {
      var d = drops[i];
      d.age += dt;
      if (d.age > 0.6 && Math.hypot(d.x - s.x, d.y - s.y) < 0.85) { drops.splice(i, 1); open(d.tier); }
      else if (d.age > 90) drops.splice(i, 1);
    }
  }
  function el(tag, cls, text, parent) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  /* tela com todas as porcentagens */
  function panel(c) {
    c.textContent = '';
    el('h2', null, 'O que vem em cada baú', c);
    PETS.forEach(function (p, t) {
      var card = el('div', 'card chest t' + t, null, c);
      el('h3', null, '🎁 Baú ' + TIERS[t], card);
      el('p', null, 'Ouro, poções e ' + Math.round(p.chance * 100) + '% de chance de pet:', card);
      var row = el('div', 'row', null, card);
      var total = Object.keys(p.odds).reduce(function (a, k) { return a + p.odds[k]; }, 0);
      Object.keys(p.odds).forEach(function (k) {
        el('span', 'rank', k + ' ' + +(p.odds[k] / total * p.chance * 100).toFixed(1) + '%', row).style.background = G.pets.color[k];
      });
    });
    el('h2', null, 'Chance de cada monstro deixar um baú', c);
    el('div', 'card', 'Campeões dourados têm 4 vezes mais chance. Chefes sempre deixam um baú lendário.', c);
    var table;
    Object.keys(DROPS).forEach(function (id, n) {
      if (n % 6 === 0) { /* tabela em blocos, para caber na tela */
        table = el('table', 'drops', null, el('div', 'card', null, c));
        var head = el('tr', null, null, table);
        ['Monstro', 'Comum', 'Incom.', 'Raro', 'Lend.'].forEach(function (t, i) { el('th', i ? 't' + (i - 1) : null, t, head); });
      }
      var tr = el('tr', null, null, table);
      el('td', null, G.data.monsters[id].name, tr);
      DROPS[id].forEach(function (v) { el('td', null, v + '%', tr); });
    });
  }
  G.loot = { drops: drops, update: update, open: open, panel: panel, table: DROPS, pets: PETS };
})();
