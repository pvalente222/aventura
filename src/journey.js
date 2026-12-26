/* journey.js: a história em passos claros e o rastro dourado até o próximo */
(function () {
  'use strict';
  var G = window.G, on = true, cache = { key: '', value: null };
  try { on = localStorage.getItem('aurora.rastro') !== 'nao'; } catch (e) { /* padrão: ligado */ }

  function talk(id, map, title, why) { return { title: title, why: why, done: function (s) { return !!s.flags['talk_' + id]; }, to: function () { return { map: map, npc: id }; } }; }
  function train(level, boss, where) {
    return { title: 'Treine até o nível ' + level, why: 'Derrote monstros, abra baús e complete missões para ficar mais forte.',
      done: function (s) { return s.level >= level || !!s.flags['boss_' + boss]; }, to: function (s) { return { map: where(s), train: true }; } };
  }
  function boss(id, title, why) { return { title: title, why: why, boss: id, done: function (s) { return !!s.flags['boss_' + id]; }, to: function () { return { map: 'covil_' + id, boss: true }; } }; }
  function fixed(map) { return function () { return map; }; }

  function task(title, why, flag, boss, place) {
    return { title: title, why: why, done: function (s) { return !!s.flags[flag] || !!(boss && s.flags['boss_' + boss]); }, to: function () { return G.mission.place(place); } };
  }
  var STEPS = [
    talk('anciao', 'vila', 'Fale com o Ancião Teodoro', 'Ele sabe o que aconteceu com o sol.'),
    train(5, 'golem_pedra', function (s) { return s.level < 3 ? 'campos' : 'floresta'; }),
    task('A canção dos cristais', 'Leia a inscrição na Caverna dos Ecos e toque os 4 cristais na ordem certa.', 'key_golem_pedra', 'golem_pedra', 'golem'),
    boss('golem_pedra', '1º Fragmento: liberte o Golem', 'Vá à Caverna dos Ecos e entre no portal vermelho.'),
    train(11, 'yeti', function (s) { return s.level < 8 ? 'caverna' : 'pantano'; }),
    task('Resgate na neve', 'Ache a Nina, no sudeste dos picos, e leve-a viva até o centro.', 'key_yeti', 'yeti', 'yeti'),
    boss('yeti', '2º Fragmento: vença o Yeti', 'Nos Picos Gelados, ao norte da caverna.'),
    train(14, 'dragao', fixed('neve')),
    task('A forja sob cerco', 'Acenda a forja no Monte Ignar e sobreviva a 3 ondas.', 'key_dragao', 'dragao', 'dragao'),
    boss('dragao', '3º Fragmento: liberte o dragão', 'No Monte Ignar, a leste da caverna.'),
    train(18, 'rei_sombrio', fixed('vulcao')),
    task('As lembranças da princesa', 'Encontre 4 desenhos da Lia: vila, floresta, pântano e castelo.', 'key_rei_sombrio', 'rei_sombrio', 'rei'),
    boss('rei_sombrio', '4º Fragmento: quebre a coroa do rei', 'No castelo, depois do Monte Ignar.'),
    train(22, 'morvan', fixed('castelo')),
    task('Os quatro braseiros', 'Acenda os 4 braseiros da torre em menos de 75 segundos.', 'key_morvan', 'morvan', 'torre'),
    boss('morvan', '5º Fragmento: derrote Morvan', 'Na Torre do Eclipse, a leste do castelo.'),
    task('Capítulo 2: a voz no espelho', 'Fale com a Lia na vila.', 'a2_lia', 'nyx', 'lia'),
    task('As pedras da lua', 'No pântano, toque as 5 pedras da menor para a maior.', 'a2_moon', 'nyx', 'lua'),
    train(26, 'nyx', fixed('torre')),
    task('A noite ataca a vila', 'Toque o sino na praça e resista a 4 ondas.', 'key_nyx', 'nyx', 'sino'),
    boss('nyx', 'Nyx, a Rainha Sem Rosto', 'O portal vermelho está na própria vila.')
  ];
  G.chapters.list.forEach(function (c) {
    var b = c.boss[0];
    STEPS.push(train(c.level, b, fixed(c.from)));
    STEPS.push({ title: c.chapter + ': fale com ' + c.npc[1], why: 'Entre no portal novo e conheça a nova terra.', done: function (s) { return !!s.flags['talk_' + c.npc[0]] || !!s.flags['boss_' + b]; }, to: function () { return { map: c.id, npc: c.npc[0] }; } });
    STEPS.push(task(c.task.title, c.task.why, 'key_' + b, b, c.id));
    STEPS.push(train(c.level + 10, b, fixed(c.id)));
    STEPS.push(boss(b, c.boss[1], 'Entre no portal vermelho: ' + c.lairName + '.'));
  });
  STEPS.push({ title: 'Lenda: chegue ao nível 100', why: 'Cace campeões, faça caçadas e vença os eventos.', done: function (s) { return s.level >= 100; }, to: function () { return { map: 'abismo', train: true }; } });
  var SOURCE = { herb: 'floresta', crystal: 'caverna', ember: 'vulcao', scale: 'vulcao' };

  function current() {
    var s = G.state;
    for (var i = 0; i < STEPS.length; i++) if (!STEPS[i].done(s)) return i;
    return STEPS.length;
  }
  /* itens que estão impedindo o próximo nível */
  function lacking() {
    var s = G.state, gate = G.data.progression.levelGates[s.level + 1];
    if (!gate || s.xp < G.prog.xpForNext(s.level)) return null;
    for (var id in gate) if ((s.inventory[id] || 0) < gate[id]) return { id: id, have: s.inventory[id] || 0, need: gate[id] };
    return null;
  }
  function goal() {
    var s = G.state, l = lacking();
    var pend = STEPS[current()];
    if (l && (!pend || pend.to(s).train)) return { text: 'Para subir de nível, junte ' + G.data.progression.items[l.id].name + ' ' + l.have + '/' + l.need + ' (' + G.data.lore.areas[SOURCE[l.id]].name + ')', to: { map: SOURCE[l.id], train: true } };
    var live = G.mission && G.mission.status();
    if (live) return { text: live, to: null };
    var i = current(), st = STEPS[i];
    if (!st) return { text: 'Você é a Lenda da Aurora!', to: null };
    var to = st.to(s), text = st.title;
    if (to.train) text += s.mapId === to.map ? ' (você está no lugar certo)' : ' em ' + G.data.lore.areas[to.map].name;
    return { text: text, to: to };
  }

  /* primeiro portal do caminho entre duas áreas */
  function portalTo(from, to) {
    var seen = {}, queue = [[from, null]];
    seen[from] = true;
    while (queue.length) {
      var c = queue.shift();
      var list = G.data.maps[c[0]].portals;
      for (var i = 0; i < list.length; i++) {
        var p = list[i], first = c[1] || p;
        if (p.to === to) return first;
        if (!seen[p.to]) { seen[p.to] = true; queue.push([p.to, first]); }
      }
    }
    return null;
  }
  /* menor caminho pelos pisos, desviando de paredes */
  function walk(map, sx, sy, tx, ty) {
    var prev = {}, queue = [[tx, ty]], i = 0;
    prev[tx + ',' + ty] = [tx, ty];
    while (i < queue.length) {
      var c = queue[i++];
      if (c[0] === sx && c[1] === sy) break;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var x = c[0] + d[0], y = c[1] + d[1], k = x + ',' + y;
        if (!prev[k] && ((x === sx && y === sy) || '.,d'.indexOf((map.tiles[y] || '').charAt(x)) >= 0 && (map.tiles[y] || '').charAt(x))) { prev[k] = c; queue.push([x, y]); }
      });
    }
    var out = [], at = [sx, sy];
    while (out.length < 12 && prev[at[0] + ',' + at[1]] && (at[0] !== tx || at[1] !== ty)) {
      at = prev[at[0] + ',' + at[1]];
      out.push([at[0] + 0.5, at[1] + 0.5]);
    }
    return out;
  }
  function guide() {
    var s = G.state;
    if (!on || !s) return null;
    var g = goal(), to = g.to;
    if (!to) return null;
    var key = [s.mapId, Math.floor(s.x), Math.floor(s.y), g.text].join();
    if (key === cache.key) return cache.value;
    cache.key = key;
    cache.value = null;
    var map = G.data.maps[s.mapId], end = null;
    if (s.mapId !== to.map) end = portalTo(s.mapId, to.map);
    else if (to.boss) end = map.bossAt;
    else if (to.at) end = to.at;
    else if (to.npc) end = map.npcs.filter(function (n) { return n.id === to.npc; })[0];
    if (!end) return null;
    cache.value = { path: walk(map, Math.floor(s.x), Math.floor(s.y), end.x, end.y).slice(1), end: [end.x + 0.5, end.y + 0.5] };
    return cache.value;
  }
  function fragments() {
    return ['golem_pedra', 'yeti', 'dragao', 'rei_sombrio', 'morvan'].filter(function (b) { return G.state.flags['boss_' + b]; }).length;
  }

  function el(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function panel(c) {
    c.textContent = '';
    var s = G.state, now = current(), n = fragments();
    var top = el('div', 'card gold', null, c);
    el('h3', null, '✨ Fragmentos da Brasa: ' + n + ' de 5', top);
    var row = el('div', 'frags', null, top);
    for (var i = 0; i < 5; i++) el('span', 'frag' + (i < n ? ' got' : ''), '🔥', row);
    el('p', null, 'Morvan quebrou o sol de Alvorim em cinco pedaços. Recupere todos para amanhecer e libertar a princesa Lia.', top);
    var b = el('button', 'btn', 'Rastro dourado: ' + (on ? 'ligado' : 'desligado'), c);
    b.type = 'button';
    b.onclick = function () {
      on = !on; cache.key = '';
      try { localStorage.setItem('aurora.rastro', on ? 'sim' : 'nao'); } catch (e) { /* sem armazenamento */ }
      panel(c);
    };
    el('h2', null, 'Seu caminho', c);
    STEPS.forEach(function (st, k) {
      if (k < now - 2 || k > now + 6) return; /* só o trecho perto de onde você está */
      var card = el('div', 'card step' + (k < now ? ' done' : k === now ? ' now' : ''), null, c);
      el('h3', null, (k < now ? '✔ ' : k === now ? '➜ ' : '🔒 ') + st.title, card);
      if (k === now) el('p', null, goal().text + '. ' + st.why, card);
    });
    if (now === STEPS.length) el('div', 'card gold', goal().text, c);
  }

  G.journey = { text: function () { return goal().text; }, guide: guide, panel: panel, fragments: fragments, steps: STEPS };
})();
