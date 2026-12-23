/* cutscene.js: cenas com câmera de cinema, legendas e voz */
(function () {
  'use strict';
  var G = window.G, cur = null, lastBoss = null;

  var BOSS = {
    golem_pedra: { n: 1, title: 'Baruk, o Guardião de Pedra', pre: [['Narrador', 'No fundo da caverna, as pedras começam a se mexer. No peito do gigante brilha um pedaço de sol.'], ['boss', 'NINGUÉM... LEVA... A LUZ. O MANTO VERDE MANDOU.'], ['hero', 'Esse não é você, Baruk. Vou quebrar o feitiço!']] },
    yeti: { n: 2, title: 'O Yeti Ancião', pre: [['Narrador', 'O vento para de repente. Abraçado a um espelho, algo enorme abre os olhos.'], ['boss', 'GRRRAAA! O brilho é meu. Vá embora, pequenino!'], ['Lia', 'Aqui, no espelho! Não desista, por favor!'], ['hero', 'Eu não vou desistir, Lia.']] },
    dragao: { n: 3, title: 'Ignar, o Dragão Acorrentado', pre: [['Narrador', 'A cratera treme. Uma sombra enorme abre as asas, presa por uma corrente verde.'], ['boss', 'Fuja! A corrente me obriga a queimar quem chega perto!'], ['hero', 'Então é a corrente que eu vou quebrar.']] },
    rei_sombrio: { n: 4, title: 'O Rei Sombrio', pre: [['Narrador', 'No trono frio, o rei Aldemar ergue os olhos sem brilho. A coroa pulsa como um coração.'], ['boss', 'Sem a minha filha, não haverá manhã para ninguém.'], ['hero', 'Sua filha está viva, majestade. Acorde!']] },
    morvan: { n: 5, title: 'Morvan, o Manto Verde', pre: [['Narrador', 'No topo da torre, o último Fragmento arde ao lado de um espelho negro.'], ['boss', 'Quatro pedaços! Que gentileza trazê-los até mim.'], ['Lia', 'Não dê ouvidos a ele! Você chegou até aqui!'], ['hero', 'Acabou, Morvan. O sol vai nascer hoje.']] }
  };
  var AREA = {
    campos: 'Os Campos Dourados. Sem sol, o trigo quase não cresce. Bom lugar para treinar.',
    praia: 'A Costa das Marés. Foi daqui que o barco de Morvan partiu.',
    floresta: 'A Floresta do Crepúsculo. A leste fica a caverna onde está o primeiro Fragmento.',
    pantano: 'O Pântano Sussurrante. Uma bruxa que disse não a Morvan vive aqui.',
    caverna: 'A Caverna dos Ecos. Procure o portal vermelho: o primeiro Fragmento está do outro lado.',
    neve: 'Os Picos Gelados. O segundo Fragmento dorme com o Yeti.',
    vulcao: 'O Monte Ignar. O calor aqui é o choro de um dragão acorrentado.',
    castelo: 'O Castelo Sem Manhã. O quarto Fragmento está na coroa do rei.',
    torre: 'A Torre do Eclipse. O último Fragmento. É aqui que tudo termina.'
  };

  function el(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function ease(k) { return k * k * (3 - 2 * k); }
  /* posição da câmera no instante atual (usada pelo render) */
  function cam() {
    if (!cur) return null;
    var c = cur.shot, k = ease(Math.min(1, (performance.now() - cur.t0) / (c.time || 4500)));
    function mix(a, b) { return a + (b - a) * k; }
    return { x: mix(c.from.x, c.to.x), z: mix(c.from.z, c.to.z), y: mix(c.from.y || 0.8, c.to.y || 0.8), dist: mix(c.from.d, c.to.d), yaw: mix(c.from.a || 0, c.to.a || 0) + Math.sin((performance.now() - cur.t0) / 2600) * 0.06 };
  }

  function show() {
    var s = cur.shots[cur.i], mine = cur;
    cur.shot = s.cam; cur.t0 = performance.now();
    cur.name.textContent = s.name;
    cur.face.textContent = s.face || (s.kind === 'hero' ? '🧝' : s.name === 'Lia' ? '👧' : '📜');
    cur.card.textContent = '';
    if (s.card) {
      var card = el('div', 'cine-card', null, cur.card);
      el('small', null, s.card[0], card);
      el('h2', null, s.card[1], card);
      if (s.frags != null) {
        var row = el('div', 'frags', null, card);
        for (var f = 0; f < 5; f++) el('span', 'frag' + (f < s.frags ? ' got' : '') + (f === s.frags - 1 ? ' novo' : ''), '🔥', row);
      }
    }
    cur.layer.classList.remove('tremor'); void cur.layer.offsetWidth;
    if (s.kind === 'boss') cur.layer.classList.add('tremor');
    cur.box.className = 'cine-text ' + (s.kind || '');
    var n = 0;
    clearInterval(cur.typing); clearTimeout(cur.auto);
    cur.full = false;
    cur.line.textContent = '';
    cur.typing = setInterval(function () {
      cur.line.textContent = s.text.slice(0, n += 2);
      if (n >= s.text.length) { clearInterval(mine.typing); mine.full = true; }
    }, 34);
    G.voice.say(s.text, s.voice, function () { if (cur === mine) mine.auto = setTimeout(next, 1100); });
    if (s.sound) G.sound.play(s.sound);
    if (s.burst) G.render.burst(s.burst.x, s.burst.z, s.burst.c);
  }
  function next() {
    if (!cur) return;
    if (++cur.i < cur.shots.length) show(); else end();
  }
  function tap() {
    if (!cur) return;
    if (!cur.full) { clearInterval(cur.typing); cur.full = true; cur.line.textContent = cur.shots[cur.i].text; return; }
    next();
  }
  function end() {
    var c = cur;
    if (!c) return;
    cur = null;
    clearInterval(c.typing); clearTimeout(c.auto);
    G.voice.stop();
    c.layer.remove();
    c.app.classList.remove('cine');
    if (c.done) c.done();
  }
  function play(shots, done) {
    if (cur) end();
    var app = document.getElementById('app'), layer = el('div', 'cinema', null, app);
    el('div', 'bar top', null, layer); el('div', 'bar bottom', null, layer);
    el('div', 'vinheta', null, layer);
    var brasas = el('div', 'brasas', null, layer);
    for (var k = 0; k < 18; k++) {
      var i = el('i', null, null, brasas);
      i.style.cssText = 'left:' + (k * 37 % 100) + '%;animation-delay:-' + (k * 53 % 70) / 10 + 's;animation-duration:' + (5 + k % 5) + 's';
    }
    var holder = el('div', 'cine-cards', null, layer);
    var box = el('div', 'cine-text', null, layer);
    var face = el('span', 'face', '📜', box);
    cur = { shots: shots, i: 0, done: done, app: app, layer: layer, box: box, face: face, card: holder, name: el('b', null, '', box), line: el('p', null, '', box) };
    el('small', null, 'toque para continuar', box);
    var skip = el('button', 'btn skip', 'Pular', layer);
    skip.onclick = function (e) { e.stopPropagation(); end(); };
    layer.onclick = tap;
    app.classList.add('cine');
    show();
  }

  /* ---------- cenas ---------- */
  function shot(name, text, voice, from, to, extra) {
    var s = { name: name, text: text, voice: voice, cam: { from: from, to: to } };
    for (var k in extra || {}) s[k] = extra[k];
    return s;
  }
  function at(x, z, d, a, y) { return { x: x, z: z, d: d, a: a || 0, y: y }; }
  function heroVoice() { return G.state.hero && G.state.hero.body === 'f' ? 'heroi_f' : 'heroi_m'; }
  function bossName(id) { return (G.data.monsters[id] || {}).name || id; }

  function intro(done) {
    var s = G.state, m = G.data.maps.vila, lines = G.data.lore.intro, c = m.start;
    var views = [
      [at(c.x, c.y - 8, 24, -0.7), at(c.x, c.y - 4, 20, 0)], [at(14, 12, 12, 0.6), at(34, 12, 12, -0.4)],
      [at(c.x, c.y, 18, -0.5), at(c.x, c.y, 11, 0.3)], [at(s.x, s.y, 10, 0.9), at(s.x, s.y, 5.5, 0)]];
    var shots = lines.map(function (t, i) {
      var v = views[Math.min(views.length - 1, Math.floor(i * views.length / lines.length))];
      return shot('Narrador', t, 'narrador', v[0], v[1], { time: 7000 });
    });
    shots[0].card = ['Uma aventura em Alvorim', G.data.lore.title];
    play(shots, done);
  }
  function arrive(id, done) {
    var m = G.data.maps[id], boss = m.lair, b = m.bossAt, s = G.state, name = bossName(boss);
    var faces = { golem_pedra: '🗿', yeti: '👾', dragao: '🐲', rei_sombrio: '👑', morvan: '💀' };
    var shots = BOSS[boss].pre.map(function (l, i) {
      if (l[0] === 'hero') return shot(s.name, l[1], heroVoice(), at(s.x, s.y, 7, -0.6, 1), at(s.x, s.y, 4.8, -0.2, 1), { kind: 'hero' });
      if (l[0] === 'boss') return shot(name, l[1], boss,
        at(b.x, b.y, 9, 0.5, 1.4), at(b.x, b.y, 6, 0, 1.4), { kind: 'boss', face: faces[boss], sound: 'boss', burst: { x: b.x, z: b.y, c: '#ff4d6e' } });
      return shot(l[0], l[1], l[0] === 'Lia' ? 'lia' : 'narrador', i ? at(b.x, b.y, 7, -0.6) : at(s.x, s.y, 12, 0), at(b.x, b.y, 11, i ? 0.4 : 0));
    });
    shots[0].card = [BOSS[boss].n + 'º Fragmento', BOSS[boss].title];
    play(shots, done);
  }
  function defeat(id, done) {
    var s = G.state, p = lastBoss && lastBoss.id === id ? lastBoss : { x: s.x, y: s.y };
    var lines = G.data.lore.bossScenes[id];
    var shots = [shot('Vitória!', bossName(id) + ' foi derrotado!', 'narrador', at(p.x, p.y, 5, 0, 1), at(p.x, p.y, 11, 1.6, 1),
      { kind: 'win', face: '🏆', sound: 'mission', burst: { x: p.x, z: p.y, c: '#ffd166' }, card: ['Fragmento recuperado', BOSS[id].n + ' de 5'], frags: BOSS[id].n })];
    lines.forEach(function (t, i) {
      var f = i % 2 ? at(s.x, s.y, 6, -0.5, 1) : at(p.x, p.y, 10, 1.6 + i), to = i % 2 ? at(s.x, s.y, 8, 0.5, 1) : at(p.x, p.y, 13, 2.4 + i);
      shots.push(shot('Narrador', t, 'narrador', f, to, { time: 7000, burst: { x: f.x, z: f.z, c: i % 2 ? '#7ad7ff' : '#ffd166' } }));
    });
    play(shots, done);
  }
  function area(id, done) {
    var m = G.data.maps[id], s = G.state, c = m.start;
    play([shot(G.data.lore.areas[id].name, AREA[id], 'narrador', at((s.x + c.x) / 2, (s.y + c.y) / 2, 24, -0.6), at(s.x, s.y, 12, 0), { time: 5500, kind: 'win', face: '🗺️', card: ['Nova área', G.data.lore.areas[id].name] })], done);
  }

  function onMap(id) {
    // espera o jogo terminar de carregar a área antes de começar a cena
    setTimeout(function () {
      var s = G.state, m = G.data.maps[id];
      if (!s || !m || s.mapId !== id || cur || !document.querySelector('.stage') || document.querySelector('.layer, .dialog')) return;
      var flag = m.lair ? 'cut_boss_' + m.lair : 'cut_area_' + id;
      if (s.flags[flag] || (m.lair ? s.flags['boss_' + m.lair] : !AREA[id])) return;
      s.flags[flag] = true;
      G.engine.pause();
      (m.lair ? arrive : area)(id, function () { G.engine.resume(); G.save(); });
    }, 60);
  }
  G.bus.on('map', onMap);
  G.bus.on('kill', function (e) { if (e.boss) lastBoss = { id: e.id, x: e.x, y: e.y }; });
  window.addEventListener('keydown', function (e) {
    if (!cur) return;
    if (e.code === 'Escape') end(); else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); tap(); }
  }, true);

  G.cut = { play: play, end: end, cam: cam, intro: intro, defeat: defeat, active: function () { return !!cur; } };
})();
