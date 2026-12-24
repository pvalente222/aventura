/* monsters.js: criaturas e população de cada área */
(function () {
  'use strict';
  var G = window.G;
  function d(item, chance) { return { item: item, chance: chance }; }
  function m(name, hp, atk, def, xp, gold, speed, drops, boss) {
    var o = { name: name, hp: hp, atk: atk, def: def, xp: xp, gold: gold, speed: speed, drops: drops };
    if (boss) o.boss = true;
    return o;
  }
  G.data.monsters = {
    slime: m('Gosma', 24, 8, 1, 10, 4, 0.9, [d('herb', 0.45), d('potion', 0.08)]),
    javali: m('Javali Bravo', 38, 11, 3, 16, 9, 1.9, [d('herb', 0.3), d('potion', 0.1)]),
    abelha: m('Abelha Gigante', 26, 12, 1, 14, 8, 2.2, [d('herb', 0.4)]),
    lobo: m('Lobo Cinzento', 42, 13, 3, 18, 7, 2.0, [d('herb', 0.35), d('potion', 0.1)]),
    caranguejo: m('Caranguejo Rei', 70, 17, 9, 28, 16, 1.2, [d('potion', 0.15), d('ether', 0.1)]),
    agua_viva: m('Água-viva Voadora', 50, 19, 3, 30, 15, 1.4, [d('ether', 0.2)]),
    morcego: m('Morcego', 55, 20, 5, 30, 10, 2.3, [d('crystal', 0.3), d('ether', 0.1)]),
    aranha: m('Aranha das Sombras', 85, 23, 8, 42, 15, 1.6, [d('crystal', 0.45), d('potion', 0.12)]),
    golem_pedra: m('Golem de Pedra', 420, 30, 10, 350, 150, 0.8, [d('crystal', 1), d('crystal', 1), d('crystal', 1), d('potion', 1)], true),
    sapo: m('Sapo Venenoso', 90, 26, 7, 48, 20, 1.3, [d('herb', 0.6), d('potion', 0.12)]),
    planta: m('Planta Carnívora', 130, 29, 10, 60, 24, 0.8, [d('herb', 0.8), d('ether', 0.15)]),
    salamandra: m('Salamandra', 130, 34, 12, 75, 24, 1.7, [d('ember', 0.45), d('potion', 0.12)]),
    elemental_fogo: m('Elemental de Fogo', 160, 39, 14, 95, 30, 1.4, [d('ember', 0.55), d('ether', 0.15)]),
    draco: m('Draco Jovem', 200, 42, 17, 125, 42, 1.6, [d('scale', 0.3), d('ember', 0.25)]),
    lobo_gelo: m('Lobo de Gelo', 180, 40, 15, 110, 40, 2.1, [d('superpotion', 0.1), d('crystal', 0.25)]),
    boneco_neve: m('Boneco Maligno', 220, 38, 18, 120, 45, 1.1, [d('superpotion', 0.12), d('ether', 0.2)]),
    yeti: m('Yeti Ancião', 800, 50, 18, 900, 450, 1.3, [d('superpotion', 1), d('crystal', 1), d('crystal', 1)], true),
    dragao: m('Dragão Ancestral', 850, 48, 18, 1100, 500, 1.2, [d('scale', 1), d('scale', 1), d('scale', 1), d('ember', 1)], true),
    esqueleto: m('Esqueleto Guardião', 230, 50, 21, 160, 48, 1.4, [d('potion', 0.18), d('crystal', 0.15)]),
    cavaleiro_sombrio: m('Cavaleiro Sombrio', 300, 56, 25, 220, 70, 1.5, [d('scale', 0.2), d('superpotion', 0.15)]),
    rei_sombrio: m('Rei Sombrio', 1300, 68, 26, 3000, 1500, 1.5, [d('elixir', 1)], true),
    sombra: m('Sombra do Eclipse', 360, 66, 28, 300, 95, 2.0, [d('elixir', 0.08), d('ether', 0.2)]),
    morvan: m('Morvan, o Manto Verde', 2200, 80, 30, 6000, 3000, 1.7, [d('elixir', 1), d('elixir', 1)], true),
    nyx: m('Nyx, a Rainha Sem Rosto', 3600, 100, 36, 12000, 8000, 1.8, [d('elixir', 1), d('elixir', 1)], true)
  };
  /* dificuldade: monstros mais resistentes e chefes bem mais demorados */
  Object.keys(G.data.monsters).forEach(function (id) {
    var x = G.data.monsters[id];
    x.hp = Math.round(x.hp * (x.boss ? 3 : 1.7));
    x.atk = Math.round(x.atk * 1.2);
  });
  function a(list) { return { spawns: list.map(function (s) { return { monster: s[0], count: s[1] }; }) }; }
  G.data.levels = {
    vila: a([]), arena: a([]),
    campos: a([['slime', 10], ['javali', 8], ['abelha', 7]]),
    praia: a([['caranguejo', 9], ['agua_viva', 9], ['slime', 4]]),
    floresta: a([['slime', 9], ['lobo', 10], ['abelha', 5]]),
    pantano: a([['sapo', 12], ['planta', 9]]),
    caverna: a([['morcego', 11], ['aranha', 10], ['golem_pedra', 1]]),
    neve: a([['lobo_gelo', 11], ['boneco_neve', 9], ['yeti', 1]]),
    vulcao: a([['salamandra', 9], ['elemental_fogo', 7], ['draco', 7], ['dragao', 1]]),
    castelo: a([['esqueleto', 11], ['cavaleiro_sombrio', 10], ['rei_sombrio', 1]]),
    torre: a([['sombra', 12], ['cavaleiro_sombrio', 5], ['morvan', 1]])
  };
})();
