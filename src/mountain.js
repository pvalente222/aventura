/* mountain.js: Montanha do Trovão, uma região de missões aberta depois do Yeti */
(function () {
  'use strict';
  var G = window.G, D = G.data;

  function mon(name, hp, atk, def, xp, gold, speed, boss) {
    var o = { name: name, hp: hp, atk: atk, def: def, xp: xp, gold: gold, speed: speed, drops: [{ item: boss ? 'elixir' : 'superpotion', chance: boss ? 1 : 0.09 }] };
    if (boss) o.boss = true;
    return o;
  }
  D.monsters.cabra = mon('Bode Montanhês', 420, 58, 17, 170, 60, 2.2);
  D.monsters.aguia = mon('Águia de Ferro', 340, 64, 12, 185, 66, 2.6);
  D.monsters.troll = mon('Troll das Pedras', 720, 66, 26, 240, 90, 1.0);
  D.monsters.roc = mon('Roc, o Pássaro do Trovão', 6800, 78, 24, 5200, 2600, 1.6, true);

  var LAND = {
    id: 'montanha', from: 'neve', gate: 'boss_yeti', lairName: 'Pico do Trovão',
    gen: { seed: 131, blobs: [['R', 56, 3], ['#', 22, 2], ['T', 18, 2], [',', 12, 2]], edge: '#' },
    mobs: [['cabra'], ['aguia'], ['troll']], boss: ['roc'], npc: ['alpinista']
  };
  D.lore.areas.montanha = { name: 'Montanha do Trovão' };
  D.lore.npcs.alpinista = { name: 'Rosa, a Alpinista', emoji: '🧗', look: { body: 'f', outfit: 3, skin: '#a5673f', cloth: '#c2592f', hair: '#2a1a14', style: 2, hat: '#3a5a3a' }, lines: [
    'Cuidado com o vento! Meus três companheiros sumiram na trilha quando o trovão começou.',
    'É o Roc. Desde que o sol sumiu, ele faz ninho no pico e chama raios em quem sobe.',
    'Ache os três alpinistas. Depois acendemos os três faróis de pedra para abrir o caminho do pico.'] };
  D.levels.montanha = { spawns: [{ monster: 'cabra', count: 8 }, { monster: 'aguia', count: 7 }, { monster: 'troll', count: 5 }, { monster: 'roc', count: 1 }] };
  D.lore.bossScenes.roc = ['O trovão se cala. O Roc pousa, sem raiva nenhuma nos olhos.'];
  G.addLand(LAND);

  [['cabra', 20], ['aguia', 20], ['troll', 15]].forEach(function (m) {
    D.progression.quests.push({ id: 'mont_' + m[0], name: 'Montanha: ' + D.monsters[m[0]].name, desc: 'Derrote ' + m[1] + '× ' + D.monsters[m[0]].name + ' na Montanha do Trovão.', type: 'kill', target: m[0], count: m[1], reward: { xp: 2400, gold: 900, item: 'superpotion', itemN: 3 } });
  });
  D.progression.quests.push({ id: 'mont_roc', name: 'O dono do trovão', desc: 'Derrote o Roc no Pico do Trovão.', type: 'kill', target: 'roc', count: 1, reward: { xp: 4000, gold: 3000, item: 'elixir', itemN: 4 } });

  var LOST = [['Beto, o alpinista', 9, 8, '"Quebrei a bota, mas estou inteiro. A Lena foi para o leste."'],
    ['Lena, a alpinista', 43, 9, '"Um bode me empurrou morro abaixo! O Davi ficou perto do precipício."'],
    ['Davi, o alpinista', 41, 28, '"Vi o ninho lá em cima. Só dá para chegar com os faróis acesos."']];
  var BEACONS = [[10, 27], [26, 6], [44, 17]];
  var LOOK = { body: 'm', outfit: 3, skin: '#f0c4a0', cloth: '#3a6ab0', hair: '#5a3218', style: 0, hat: '#c2592f' };

  /* montanhas grandes dentro da região: ocupam o chão sem fechar nenhum caminho */
  (function () {
    var M = D.maps.montanha, g = M.tiles.map(function (r) { return r.split(''); }), andar = { '.': 1, ',': 1, d: 1 };
    var guardar = [[M.start.x, M.start.y]].concat((M.portals || []).map(function (p) { return [p.x, p.y]; }), (M.chests || []).map(function (c) { return [c.x, c.y]; }),
      (M.npcs || []).map(function (n) { return [n.x, n.y]; }), LOST.map(function (l) { return [l[1], l[2]]; }), BEACONS);
    function alcance() {
      var fila = [[Math.floor(M.start.x), Math.floor(M.start.y)]], visto = {};
      visto[fila[0]] = 1;
      for (var i = 0; i < fila.length; i++) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var x = fila[i][0] + d[0], y = fila[i][1] + d[1];
        if (!visto[[x, y]] && g[y] && andar[g[y][x]]) { visto[[x, y]] = 1; fila.push([x, y]); }
      });
      return visto;
    }
    var antes = alcance();
    M.peaks = [];
    for (var y = 5; y < M.h - 4 && M.peaks.length < 9; y += 3) for (var x = 5; x < M.w - 4 && M.peaks.length < 9; x += 3) {
      if (guardar.some(function (p) { return Math.hypot(p[0] - x, p[1] - y) < 5; })) continue;
      if (M.peaks.some(function (p) { return Math.hypot(p[0] - x - 0.5, p[1] - y - 0.5) < 10; })) continue;
      var mudou = [];
      for (var j = -2; j <= 2; j++) for (var i = -2; i <= 2; i++) if (i * i + j * j <= 5 && g[y + j][x + i] !== '#') { mudou.push([x + i, y + j, g[y + j][x + i]]); g[y + j][x + i] = '#'; }
      var depois = alcance();
      var fechou = Object.keys(antes).some(function (k) { var p = k.split(','); return g[p[1]][p[0]] !== '#' && !depois[k]; }) || guardar.some(function (p) { return antes[p] && !depois[p]; });
      if (fechou) mudou.forEach(function (c) { g[c[1]][c[0]] = c[2]; });
      else { M.peaks.push([x + 0.5, y + 0.5, 5 + (x * 7 + y * 3) % 3]); antes = depois; }
    }
    M.tiles = g.map(function (r) { return r.join(''); });
  })();

  function F(k) { return !!(G.state && G.state.flags[k]); }
  function count(p, n) { var c = 0; for (var i = 0; i < n; i++) if (F(p + i)) c++; return c; }
  function objects(map) {
    var h = G.mission.helpers, list = [];
    if (map !== 'montanha' || F('boss_roc')) return list;
    LOST.forEach(function (l, i) {
      if (F('mt_p' + i)) return;
      list.push(h.obj(map, l[1], l[2], { type: 'person', look: LOOK, label: l[0], use: function () {
        h.set('mt_p' + i);
        h.say(l[0], [l[3]], function () { if (count('mt_p', 3) === 3) { h.pay(1500, 3000); h.say('Resgate completo', ['Os três estão a salvo. Agora acenda os três faróis de pedra para abrir o pico.']); } });
      } }));
    });
    if (count('mt_p', 3) === 3) BEACONS.forEach(function (b, i) {
      list.push(h.obj(map, b[0], b[1], { type: 'brazier', label: F('mt_b' + i) ? 'Farol aceso' : 'Acender o farol', on: F('mt_b' + i), use: function () {
        if (F('mt_b' + i)) return;
        h.set('mt_b' + i);
        G.sound.play('mission');
        h.around(['cabra', 'aguia', 'troll'][i], G.state.x, G.state.y, 3);
        if (count('mt_b', 3) === 3) { h.set('key_roc'); h.pay(2000, 4000); h.say('O pico se abre', ['Os três faróis brilham. O portal vermelho do Pico do Trovão apareceu. O Roc está esperando.']); }
        else h.toast('Farol ' + count('mt_b', 3) + ' de 3 aceso. Defenda-se!');
      } }));
    });
    return list;
  }
  /* avisa uma vez que a trilha abriu */
  G.bus.on('map', function (id) {
    if (!G.state || G.state.flags.mt_aviso || !F('boss_yeti') || (id !== 'neve' && id !== 'vila')) return;
    G.state.flags.mt_aviso = true;
    setTimeout(function () { G.mission.helpers.toast('Nova trilha: Montanha do Trovão. O portal fica nos Picos Gelados.'); }, 900);
  });

  G.mountain = {
    objects: objects,
    theme: { g: ['#8f9a7a', '#849070'], path: '#b8a488', sky: '#5a6f9a', fog: '#8796b4', sun: [0.62, 0.58, 0.55], amb: [0.62, 0.66, 0.8], mote: '#dfe8ff' },
    boss: { n: 0, side: true, title: 'Roc, o Pássaro do Trovão', pre: [['Narrador', 'No alto do pico, o céu escurece. Asas enormes apagam as nuvens, e um raio cai ao lado do ninho.'], ['boss', 'KRIIIAAA! Esta montanha é o que me resta. Ninguém sobe!'], ['hero', 'Eu não quero a sua montanha. Quero que o trovão pare de machucar as pessoas.']] },
    end: [['narr', 'O trovão se cala. O Roc pousa, sem raiva nenhuma nos olhos.'], ['boss', 'O sol sumiu e eu fiquei com medo. Obrigado por me lembrar quem eu sou.'], ['alpinista', 'A montanha está aberta de novo! Você tem um lugar na nossa equipe.']]
  };
})();
