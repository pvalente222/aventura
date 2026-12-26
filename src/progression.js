(function () {
  'use strict';
  var G = window.G = window.G || {};
  G.data = G.data || {};

  var P = G.data.progression = {
    maxLevel: 100,
    items: {
      potion:      { name: 'Poção', emoji: '🧪', desc: 'Recupera 60 de HP.', heal: 60 },
      ether:       { name: 'Éter', emoji: '🔷', desc: 'Recupera 30 de MP.', mana: 30 },
      superpotion: { name: 'Superpoção', emoji: '🍷', desc: 'Recupera 200 de HP.', heal: 200 },
      elixir:      { name: 'Elixir', emoji: '✨', desc: 'Recupera muito HP e MP.', heal: 999, mana: 999 },
      pocao_ouro:  { name: 'Poção da Fortuna', emoji: '🍯', desc: 'Dobra o ouro por 3 minutos.', buff: 'gold' },
      pocao_xp:    { name: 'Poção da Sabedoria', emoji: '📘', desc: 'Dobra o XP por 3 minutos.', buff: 'xp' },
      herb:        { name: 'Erva da Floresta', emoji: '🌿', desc: 'Necessária para certos níveis. Encontrada na floresta.' },
      crystal:     { name: 'Cristal', emoji: '💎', desc: 'Necessário para certos níveis. Encontrado na caverna.' },
      ember:       { name: 'Brasa Viva', emoji: '🔥', desc: 'Necessária para certos níveis. Encontrada no vulcão.' },
      scale:       { name: 'Escama de Dragão', emoji: '🐉', desc: 'Prova de que você venceu o dragão. Necessária para o nível 21.' }
    },
    // levelGates[n]: itens consumidos para passar PARA o nível n
    levelGates: {
      3:  { herb: 2 },
      6:  { herb: 4 },
      9:  { crystal: 3 },
      12: { crystal: 5 },
      15: { ember: 3 },
      18: { ember: 5 },
      21: { scale: 1 },
      25: { crystal: 4, ember: 4 },
      30: { herb: 6, crystal: 6, ember: 6 }
    },
    quests: []
  };

  /* missões: [capítulo, id, nome, texto, tipo, alvo, quantidade, xp, ouro, item, qtd] */
  function add(ch, list) {
    list.forEach(function (a) {
      var x = q(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8], a[9]);
      x.chapter = ch;
      P.quests.push(x);
    });
  }
  add('Capítulo 1 · O sino de prata', [
    ['m_anciao', 'O sino de prata', 'Fale com o Ancião Teodoro.', 'talk', 'anciao', 1, 30, 40, 'potion', 2],
    ['m_pipa', 'Um amigo de quatro patas', 'Visite Dona Pipa, na vila.', 'talk', 'pipa', 1, 30, 100],
    ['m_tico', 'O amigo da princesa', 'Fale com Tico, na vila.', 'talk', 'crianca', 1, 60, 30],
    ['q_slime', 'Gosma na trilha', 'Derrote 5 gosmas.', 'kill', 'slime', 5, 60, 30, 'potion', 2],
    ['q_herb', 'Ervas do ancião', 'Tenha 2 ervas na mochila.', 'item', 'herb', 2, 50, 40, 'ether', 1],
    ['m_campos', 'Pão para a vila', 'Derrote 10 javalis nos campos.', 'kill', 'javali', 10, 180, 150, 'pocao_xp', 1],
    ['m_abelha', 'Zumbido sem fim', 'Derrote 8 abelhas gigantes.', 'kill', 'abelha', 8, 160, 120, 'potion', 3],
    ['m_bau', 'Caça ao tesouro', 'Abra 3 baús.', 'chest', 'chests', 3, 80, 80, 'pocao_ouro', 1],
    ['q_lobo', 'Uivos na floresta', 'Derrote 8 lobos.', 'kill', 'lobo', 8, 200, 80, 'potion', 3]
  ]);
  add('Capítulo 2 · 1º Fragmento: a caverna', [
    ['m_nico', 'O barco sem lanterna', 'Fale com o Velho Nico, na praia.', 'talk', 'pescador', 1, 150, 100, 'ether', 2],
    ['m_praia', 'Maré brava', 'Derrote 12 caranguejos.', 'kill', 'caranguejo', 12, 350, 220, 'superpotion', 1],
    ['m_druida', 'A floresta lembra', 'Fale com o Druida Folha.', 'talk', 'druida', 1, 150, 80],
    ['q_morcego', 'Asas na escuridão', 'Derrote 10 morcegos.', 'kill', 'morcego', 10, 350, 120, 'ether', 2],
    ['q_golem', 'O primeiro Fragmento', 'Derrote o Golem de Pedra.', 'kill', 'golem_pedra', 1, 800, 300, 'superpotion', 2],
    ['m_severino', 'O astrônomo', 'Fale com o Eremita Severino.', 'talk', 'eremita', 1, 200, 100]
  ]);
  add('Capítulo 3 · 2º Fragmento: o gelo', [
    ['m_bruxa', 'O feitiço recusado', 'Ache a Bruxa Mirtes no pântano.', 'talk', 'bruxa', 1, 300, 200, 'pocao_ouro', 1],
    ['m_sapo', 'Coaxar venenoso', 'Derrote 12 sapos.', 'kill', 'sapo', 12, 500, 300, 'superpotion', 2],
    ['m_neve', 'Caninos de gelo', 'Derrote 12 lobos de gelo.', 'kill', 'lobo_gelo', 12, 1200, 500, 'pocao_xp', 2],
    ['m_yeti', 'O segundo Fragmento', 'Derrote o Yeti Ancião.', 'kill', 'yeti', 1, 1800, 800, 'elixir', 1]
  ]);
  add('Capítulo 4 · 3º Fragmento: o fogo', [
    ['q_salamandra', 'Fogo que rasteja', 'Derrote 10 salamandras.', 'kill', 'salamandra', 10, 1200, 350, 'superpotion', 2],
    ['q_dragao', 'O terceiro Fragmento', 'Derrote o Dragão Ancestral.', 'kill', 'dragao', 1, 2000, 800, 'scale', 1]
  ]);
  add('Capítulo 5 · 4º Fragmento: o rei', [
    ['q_cavaleiro', 'Armaduras vazias', 'Derrote 10 cavaleiros sombrios.', 'kill', 'cavaleiro_sombrio', 10, 2500, 900, 'elixir', 1],
    ['q_rei', 'O quarto Fragmento', 'Derrote o Rei Sombrio.', 'kill', 'rei_sombrio', 1, 4000, 2000, 'elixir', 3]
  ]);
  add('Capítulo 6 · A última aurora', [
    ['m_lia', 'A voz no espelho', 'Encontre o Eco de Lia na torre.', 'talk', 'lia', 1, 2000, 500],
    ['m_morvan', 'A última aurora', 'Derrote Morvan.', 'kill', 'morvan', 1, 9000, 8000, 'elixir', 5]
  ]);
  add('Desafios', [
    ['d_elite', 'Caçador de campeões', 'Derrote 10 campeões dourados.', 'chest', 'elites', 10, 1500, 1500, 'pocao_ouro', 3],
    ['d_bau', 'Colecionador de baús', 'Abra 50 baús.', 'chest', 'chests', 50, 2500, 2500, 'pocao_xp', 3],
    ['d_pets', 'Arca de Alvorim', 'Tenha 8 pets.', 'pets', 'all', 8, 3000, 3000, 'elixir', 3]
  ]);

  function q(id, name, desc, type, target, count, xp, gold, item, itemN) {
    return { id: id, name: name, desc: desc, type: type, target: target, count: count,
      reward: { xp: xp, gold: gold, item: item, itemN: itemN } };
  }

  var blockedToastAt = 0; // evita repetir o aviso de itens faltando

  function emit(ev, payload) { if (G.bus) G.bus.emit(ev, payload); }
  function toast(msg) { emit('toast', msg); }
  function save() { if (G.save) G.save(); }
  function has(id) { return (G.state.inventory && G.state.inventory[id]) || 0; }

  function xpForNext(level) {
    /* depois do nível 10 cada nível pede bem mais; o 100 é para quem insiste */
    var k = level < 3 ? 1 : level < 10 ? 2 : level < 30 ? 3 : 4;
    return Math.round((30 + 12 * Math.pow(level, 1.6)) * k / 5) * 5;
  }

  function missing(level) {
    var gate = P.levelGates[level] || {}, out = [];
    for (var id in gate) {
      var n = gate[id] - has(id);
      if (n > 0) out.push(n + 'x ' + P.items[id].name);
    }
    return out;
  }

  function canLevel() {
    var s = G.state;
    return !!s && s.level < P.maxLevel && s.xp >= xpForNext(s.level) && missing(s.level + 1).length === 0;
  }

  function recalcStats() {
    var s = G.state;
    if (!s) return;
    var n = s.level - 1;
    s.maxHp = Math.round(100 + 15 * n + 0.6 * n * n);
    s.maxMp = 30 + 5 * n;
    s.atk = Math.round(10 + 2.5 * n + 0.08 * n * n);
    s.def = Math.round(3 + 1.5 * n + 0.02 * n * n);
    if (G.gear) G.gear.apply(s);
    if (G.classes) G.classes.apply(s);
    s.hp = s.hp == null ? s.maxHp : Math.min(s.hp, s.maxHp);
    s.mp = s.mp == null ? s.maxMp : Math.min(s.mp, s.maxMp);
    emit('stats');
  }

  function tryLevelUp() {
    var s = G.state, up = false;
    while (canLevel()) {
      var next = s.level + 1, gate = P.levelGates[next] || {};
      s.xp -= xpForNext(s.level);
      for (var id in gate) removeItem(id, gate[id]);
      s.level = next;
      recalcStats();
      s.hp = s.maxHp;
      s.mp = s.maxMp;
      up = true;
      emit('levelup', next);
      toast('Nível ' + next + '!');
    }
    if (s && s.level >= P.maxLevel) s.xp = 0;
    if (up) { emit('stats'); save(); }
    else if (s && s.level < P.maxLevel && s.xp >= xpForNext(s.level) && blockedToastAt !== s.level) {
      var m = missing(s.level + 1);
      if (m.length) {
        blockedToastAt = s.level;
        toast('Para o nível ' + (s.level + 1) + ' faltam: ' + m.join(', '));
      }
    }
    return up;
  }

  function addXp(n) {
    var s = G.state;
    n = Number(n);
    if (!s || !(n > 0) || s.level >= P.maxLevel) return;
    var mult = (G.shop && G.shop.xpMult) ? G.shop.xpMult() : 1;
    s.xp += Math.round(n * mult);
    tryLevelUp();
    emit('stats');
  }

  function addItem(id, n) {
    var s = G.state;
    n = n == null ? 1 : Math.floor(n);
    if (!s || !P.items[id] || !(n > 0)) return false;
    s.inventory = s.inventory || {};
    s.inventory[id] = has(id) + n;
    tryLevelUp(); // o item pode ser o que faltava
    emit('stats');
    return true;
  }

  function removeItem(id, n) {
    var s = G.state;
    n = n == null ? 1 : Math.floor(n);
    if (!s || !(n > 0) || has(id) < n) return false;
    s.inventory[id] -= n;
    if (s.inventory[id] <= 0) delete s.inventory[id];
    emit('stats');
    return true;
  }

  function useItem(id) {
    var s = G.state, it = P.items[id];
    if (!s || !it || !has(id)) return false;
    if (it.buff) {
      s.buffs[it.buff] = (s.buffs[it.buff] || 0) + 180;
      removeItem(id, 1);
      toast(it.name + ' ativada por 3 minutos!');
      return true;
    }
    if (!it.heal && !it.mana) { toast('Este item é usado automaticamente ao subir de nível.'); return false; }
    var needHp = it.heal && s.hp < s.maxHp, needMp = it.mana && s.mp < s.maxMp;
    if (!needHp && !needMp) { toast('Você não precisa disso agora.'); return false; }
    if (it.heal) s.hp = Math.min(s.maxHp, s.hp + it.heal);
    if (it.mana) s.mp = Math.min(s.maxMp, s.mp + it.mana);
    removeItem(id, 1);
    toast('Usou ' + it.name + '.');
    return true;
  }

  // Aceita a missão (objeto) ou o id. Missões de item não consomem os itens.
  function findQuest(x) {
    if (x && typeof x === 'object') return x;
    for (var i = 0; i < P.quests.length; i++) if (P.quests[i].id === x) return P.quests[i];
    return null;
  }

  function questProgress(x) {
    var quest = findQuest(x), s = G.state;
    if (!quest || !s) return 0;
    if (s.flags && s.flags['quest_' + quest.id]) return quest.count;
    var t = quest.type;
    var n = t === 'kill' ? s.kills[quest.target] || 0 : t === 'talk' ? (s.flags['talk_' + quest.target] ? 1 : 0)
      : t === 'chest' ? s.stats[quest.target] || 0 : t === 'pets' ? s.petsOwned.length : has(quest.target);
    return Math.min(n, quest.count);
  }

  function claimQuest(id) {
    var quest = findQuest(id), s = G.state;
    if (!quest || !s) return false;
    s.flags = s.flags || {};
    if (s.flags['quest_' + quest.id] || questProgress(quest) < quest.count) return false;
    s.flags['quest_' + quest.id] = true;
    if (G.sound) G.sound.play('mission');
    var r = quest.reward;
    s.gold += Math.round((r.gold || 0) * 0.4);
    toast('Missão concluída: ' + quest.name);
    if (r.item) addItem(r.item, r.itemN || 1);
    addXp(r.xp);
    emit('stats');
    save();
    return true;
  }

  /* caçadas: missões que se repetem para sempre, sorteadas pelo nível */
  var HUNTS = [[1, 'slime'], [1, 'javali'], [1, 'abelha'], [3, 'lobo'], [4, 'caranguejo'], [5, 'morcego'], [6, 'aranha'], [8, 'sapo'], [9, 'planta'],
    [11, 'salamandra'], [13, 'draco'], [14, 'lobo_gelo'], [15, 'boneco_neve'], [18, 'esqueleto'], [20, 'cavaleiro_sombrio'], [22, 'sombra'],
    [32, 'siri'], [36, 'pirata'], [46, 'escorpiao'], [52, 'mumia'], [60, 'vespa'], [66, 'tecela'], [74, 'harpia'], [80, 'anjo'], [86, 'vazio'], [92, 'devota']];
  function bounties() {
    var s = G.state, out = [];
    for (var i = 0; i < 3; i++) {
      var b = s.bounty[i];
      if (!b || !G.data.monsters[b.m]) {
        var pool = HUNTS.filter(function (h) { return h[0] <= s.level; }).slice(-6);
        var m = pool[Math.floor(Math.random() * pool.length)][1];
        b = s.bounty[i] = { m: m, n: 5 + Math.floor(Math.random() * 8), base: s.kills[m] || 0 };
      }
      var d = G.data.monsters[b.m];
      out.push({ slot: i, name: d.name, have: Math.min(b.n, (s.kills[b.m] || 0) - b.base), need: b.n, gold: Math.round(d.gold * b.n * 2 * 0.4), xp: d.xp * b.n });
    }
    return out;
  }
  function claimBounty(i) {
    var b = bounties()[i];
    if (b.have < b.need) return false;
    delete G.state.bounty[i];
    if (G.sound) G.sound.play('mission');
    G.state.gold += b.gold;
    addXp(b.xp);
    toast('Caçada concluída: +' + b.gold + ' de ouro');
    save();
    return true;
  }

  G.prog = {
    bounties: bounties, claimBounty: claimBounty,
    xpForNext: xpForNext, addXp: addXp, addItem: addItem, removeItem: removeItem,
    useItem: useItem, recalcStats: recalcStats, canLevel: canLevel, tryLevelUp: tryLevelUp,
    questProgress: questProgress, claimQuest: claimQuest
  };
})();
