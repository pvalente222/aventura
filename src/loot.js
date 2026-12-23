/* loot.js: baús de recompensa (no mapa e deixados por monstros), ovos e bônus temporários */
(function () {
  'use strict';
  var G = window.G;
  var drops = [], TIERS = ['comum', 'raro', 'lendário'];

  function rand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(l) { return l[rand(0, l.length - 1)]; }

  /* sorteia o conteúdo conforme a raridade (0, 1, 2) e entrega */
  function reward(tier) {
    var s = G.state, got = [], items = G.data.progression.items;
    var gold = Math.round(rand(20, 45) * (1 + tier * 2) * (1 + s.level / 8) * G.shop.goldMult());
    s.gold += gold; got.push('🪙 ' + gold + ' de ouro');
    var pool = tier === 2 ? ['pocao_ouro', 'pocao_xp', 'elixir'] : tier === 1 ? ['superpotion', 'pocao_ouro', 'pocao_xp', 'ether'] : ['potion', 'ether', 'herb'];
    var id = pick(pool), qty = tier === 0 ? rand(1, 2) : rand(1, 3);
    G.prog.addItem(id, qty); got.push(items[id].emoji + ' ' + qty + 'x ' + items[id].name);
    if (Math.random() < [0.03, 0.14, 0.6][tier]) got.push(G.pets.hatch(tier));
    s.stats.chests = (s.stats.chests || 0) + 1;
    return got;
  }
  function open(tier) {
    var got = reward(tier);
    G.ui.reward('Baú ' + TIERS[tier], got);
    G.render.burst(G.state.x, G.state.y, ['#ffe36b', '#7ad7ff', '#d58bff'][tier]);
    G.save();
  }
  G.bus.on('kill', function (e) {
    if (e.elite) G.state.stats.elites = (G.state.stats.elites || 0) + 1;
    if (e.boss || e.elite || Math.random() < 0.12)
      drops.push({ x: e.x, y: e.y, tier: e.boss ? 2 : e.elite ? 1 : Math.random() < 0.12 ? 1 : 0, age: 0 });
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
  G.loot = { drops: drops, update: update, open: open };
})();
