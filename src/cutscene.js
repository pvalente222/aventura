/* cutscene.js: cenas com câmera de cinema, legendas e voz */
(function () {
  'use strict';
  var G = window.G, cur = null, lastBoss = null;

  var BOSS = {
    golem_pedra: { n: 1, title: 'Baruk, o Guardião de Pedra', pre: [['Narrador', 'No fundo da caverna, as pedras começam a se mexer. No peito do gigante brilha um pedaço de sol.'], ['boss', 'NINGUÉM... LEVA... A LUZ. O MANTO VERDE MANDOU.'], ['hero', 'Esse não é você, Baruk. Vou quebrar o feitiço!']] },
    yeti: { n: 2, title: 'O Yeti Ancião', pre: [['Narrador', 'O vento para de repente. Abraçado a um espelho, algo enorme abre os olhos.'], ['boss', 'GRRRAAA! O brilho é meu. Vá embora, pequenino!'], ['Lia', 'Aqui, no espelho! Não desista, por favor!'], ['hero', 'Eu não vou desistir, Lia.']] },
    dragao: { n: 3, title: 'Ignar, o Dragão Acorrentado', pre: [['Narrador', 'A cratera treme. Uma sombra enorme abre as asas, presa por uma corrente verde.'], ['boss', 'Fuja! A corrente me obriga a queimar quem chega perto!'], ['hero', 'Então é a corrente que eu vou quebrar.']] },
    rei_sombrio: { n: 4, title: 'O Rei Sombrio', pre: [['Narrador', 'No trono frio, o rei Aldemar ergue os olhos sem brilho. A coroa pulsa como um coração.'], ['boss', 'Sem a minha filha, não haverá manhã para ninguém.'], ['hero', 'Sua filha está viva, majestade. Acorde!']] },
    morvan: { n: 5, title: 'Morvan, o Manto Verde', pre: [['Narrador', 'No topo da torre, o último Fragmento arde ao lado de um espelho negro.'], ['boss', 'Quatro pedaços! Que gentileza trazê-los até mim.'], ['Lia', 'Não dê ouvidos a ele! Você chegou até aqui!'], ['hero', 'Acabou, Morvan. O sol vai nascer hoje.']] },
    nyx: { n: 6, title: 'Nyx, a Rainha Sem Rosto', pre: [['Narrador', 'Sob uma lua partida ao meio, uma figura sem rosto se levanta do trono.'], ['boss', 'Vocês acenderam um sol. Que graça. Toda chama um dia se apaga.'], ['Lia', 'O sino! Ela tem medo do sino!'], ['hero', 'Então escute bem, Nyx. Esta noite acaba agora.']] }
  };
  if (G.chapters) G.chapters.list.forEach(function (c) { BOSS[c.boss[0]] = { n: c.n, chapter: true, title: c.boss[1], pre: c.pre }; });
  if (G.mountain) BOSS.roc = G.mountain.boss;
  var AREA = {
    campos: 'Os Campos Dourados. Sem sol, o trigo quase não cresce. Bom lugar para treinar.',
    praia: 'A Costa das Marés. Foi daqui que o barco de Morvan partiu.',
    floresta: 'A Floresta do Crepúsculo. A leste fica a caverna onde está o primeiro Fragmento.',
    pantano: 'O Pântano Sussurrante. Uma bruxa que disse não a Morvan vive aqui.',
    caverna: 'A Caverna dos Ecos. Procure o portal vermelho: o primeiro Fragmento está do outro lado.',
    neve: 'Os Picos Gelados. O segundo Fragmento dorme com o Yeti.',
    vulcao: 'O Monte Ignar. O calor aqui é o choro de um dragão acorrentado.',
    castelo: 'O Castelo Sem Manhã. O quarto Fragmento está na coroa do rei.',
    torre: 'A Torre do Eclipse. O último Fragmento. É aqui que tudo termina.',
    montanha: 'A Montanha do Trovão. O vento grita, e lá no pico alguma coisa responde.'
  };

  if (G.chapters) for (var area_ in G.chapters.area) AREA[area_] = G.chapters.area[area_];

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
    return { x: mix(c.from.x, c.to.x), z: mix(c.from.z, c.to.z), y: mix(c.from.y || 0.8, c.to.y || 0.8), dist: mix(c.from.d, c.to.d), yaw: mix(c.from.a || 0, c.to.a || 0) + Math.sin((performance.now() - cur.t0) / 2600) * 0.06,
      h: mix(c.from.h || 0.55, c.to.h || 0.55), stage: cur.stage, k: k };
  }

  function show() {
    var s = cur.shots[cur.i], mine = cur;
    cur.shot = s.cam; cur.t0 = performance.now(); cur.stage = s.stage || null;
    if (s.sunrise && !cur.layer.querySelector('.sunrise')) cur.layer.insertBefore(el('div', 'sunrise'), cur.layer.firstChild);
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
    var faces = { golem_pedra: '🗿', yeti: '👾', dragao: '🐲', rei_sombrio: '👑', morvan: '💀', nyx: '🌙' };
    var shots = BOSS[boss].pre.map(function (l, i) {
      if (l[0] === 'hero') return shot(s.name, l[1], heroVoice(), at(s.x, s.y, 7, -0.6, 1), at(s.x, s.y, 4.8, -0.2, 1), { kind: 'hero' });
      if (l[0] === 'boss') return shot(name, l[1], boss,
        at(b.x, b.y, 9, 0.5, 1.4), at(b.x, b.y, 6, 0, 1.4), { kind: 'boss', face: faces[boss], sound: 'boss', burst: { x: b.x, z: b.y, c: '#ff4d6e' } });
      if (l[0] === 'Lia') {
        var lx = b.x + 2.6, ly = b.y + 1.5;
        return shot('Lia', l[1], 'lia', at(lx, ly, 6, -0.3, 1), at(lx, ly, 4, 0, 1), { stage: { actors: [person('lia', lx, ly, { mirror: true })] } });
      }
      return shot(l[0], l[1], 'narrador', i ? at(b.x, b.y, 7, -0.6) : at(s.x, s.y, 12, 0), at(b.x, b.y, 11, i ? 0.4 : 0));
    });
    shots[0].card = [BOSS[boss].chapter ? 'Capítulo ' + BOSS[boss].n : boss === 'nyx' ? 'Capítulo 2' : BOSS[boss].side ? 'Missão da montanha' : BOSS[boss].n + 'º Fragmento', BOSS[boss].title];
    play(shots, done);
  }
  /* ---------- derrota dos chefes: quem fala aparece em cena ---------- */
  function person(id, x, y, extra) {
    var a = { look: G.data.lore.npcs[id].look, x: x, y: y, name: id === 'lia' ? 'Lia' : G.data.lore.npcs[id].name };
    for (var k in extra || {}) a[k] = extra[k];
    return a;
  }
  function defeat(id, done) {
    var s = G.state, p = lastBoss && lastBoss.id === id ? lastBoss : { x: s.x, y: s.y }, n = BOSS[id].n;
    var boss = bossName(id), hero = { look: s.hero, x: p.x - 0.2, y: p.y + 2.6, yaw: Math.PI, sword: true, name: s.name };
    var down = { monster: id, x: p.x, y: p.y, kneel: true };
    var gem = { gem: true, x: p.x, y: p.y + 1.1 };
    function near(d, a) { return [at(p.x, p.y + 0.4, d, a || 0, 1), at(p.x, p.y + 0.4, d * 0.8, (a || 0) * 0.3, 1)]; }
    function say(who, voice, text, cams, actors, extra) {
      var o = { time: 7000, stage: { actors: actors } };
      for (var k in extra || {}) o[k] = extra[k];
      return shot(who, text, voice, cams[0], cams[1], o);
    }
    function narr(text, cams, actors, extra) { return say('Narrador', 'narrador', text, cams, actors, extra); }
    function talkBoss(text, a) { return say(boss, id, text, near(6, a || 0.4), [down, hero], { kind: 'boss', face: '🏆' }); }
    var shots = [shot('Vitória!', boss + ' foi derrotado!', 'narrador', at(p.x, p.y, 6, -0.5, 1), at(p.x, p.y, 9, 0.6, 1),
      { kind: 'win', face: '🏆', sound: 'mission', burst: { x: p.x, z: p.y, c: '#ffd166' }, card: BOSS[id].side ? ['Montanha conquistada', boss] : BOSS[id].chapter ? ['Capítulo ' + n + ' completo', boss] : n > 5 ? ['Capítulo 2 completo', 'A Lua Partida'] : ['Fragmento recuperado', n + ' de 5'], frags: BOSS[id].side || BOSS[id].chapter || n > 5 ? null : n, stage: { actors: [down, hero, gem] } })];
    var lia = person('lia', p.x + 2.2, p.y + 0.4, { mirror: true });
    var liaCam = [at(p.x + 2.2, p.y + 0.4, 6, -0.3, 1), at(p.x + 2.2, p.y + 0.4, 4, 0, 1)];
    if (id === 'golem_pedra') shots.push(
      narr('O feitiço se quebra. Os olhos de Baruk voltam a ser azuis.', near(7, -0.4), [down, hero]),
      talkBoss('Obrigado, pequeno. Leve a luz que escondi no meu peito.'),
      narr('Você recupera o primeiro Fragmento. Ao norte, uma nevasca se abre: o Yeti guarda o segundo.', near(10, 0.8), [down, hero, gem]));
    else if (id === 'yeti') shots.push(
      narr('O Yeti solta o espelho e adormece em paz.', near(7, -0.4), [down, hero]),
      say('Lia', 'lia', 'Sou a Lia! Ele acorrentou o dragão. Depressa, por favor!', liaCam, [down, hero, lia]),
      narr('Segundo Fragmento recuperado. O caminho do Monte Ignar está livre.', near(10, 0.8), [down, hero, gem, lia]));
    else if (id === 'dragao') shots.push(
      narr('A corrente se parte. Ignar está livre pela primeira vez em um ano.', near(8, -0.5), [down, hero]),
      talkBoss('A luz é sua, Portador do Sino. O portão do castelo eu mesmo abro.'),
      narr('Terceiro Fragmento recuperado. O rei espera lá dentro.', near(11, 0.8), [down, hero, gem]));
    else if (id === 'rei_sombrio') shots.push(
      narr('A coroa de sombras cai no chão. O feitiço sobre Aldemar acabou.', near(7, -0.4), [down, hero]),
      talkBoss('Morvan me disse que minha filha tinha morrido... Ela está viva?'),
      say(s.name, heroVoice(), 'Está viva. E eu vou trazê-la de volta.', [at(hero.x, hero.y, 6, 0.9, 1), at(hero.x, hero.y, 4.5, 0.6, 1)], [down, hero], { kind: 'hero' }),
      talkBoss('Então vá à Torre do Eclipse. Traga a minha Lia para casa.', -0.4));
    else if (BOSS[id].chapter || BOSS[id].side) {
      var ch = BOSS[id].side ? { npc: ['alpinista'], end: G.mountain.end } : G.chapters.byBoss(id), friend = person('lia', p.x + 2.8, p.y + 2), guide = person(ch.npc[0], p.x - 2.9, p.y + 1.8);
      ch.end.forEach(function (l, i) {
        if (l[0] === 'boss') return shots.push(talkBoss(l[1]));
        if (l[0] === 'narr') return shots.push(narr(l[1], near(9 + i, i % 2 ? 0.7 : -0.6), [down, hero, gem]));
        var a = l[0] === 'lia' ? friend : guide;
        shots.push(say(a.name, l[0], l[1], [at(a.x, a.y, 6, -0.3, 1), at(a.x, a.y, 4, 0, 1)], [down, hero, a]));
      });
    }
    else if (id === 'nyx') shots.push(
      talkBoss('Impossível... um sino... uma criança... e você.'),
      narr('Nyx se desfaz em poeira prateada, e a lua volta a ficar inteira.', near(9, -0.6), [hero, { gem: true, big: true, x: p.x, y: p.y }]),
      say('Lia', 'lia', 'Acabou. Mas escute... o sino está tocando sozinho.', [at(p.x + 1.3, p.y + 1.6, 6, -0.3, 1), at(p.x + 1.3, p.y + 1.6, 4, 0, 1)], [hero, person('lia', p.x + 1.3, p.y + 1.6)]),
      narr('Do outro lado do mar, uma voz responde: "Portador do Sino... a segunda aurora precisa de você."', near(12, 0.8), [hero], { card: ['Continua...', 'Capítulo 3: Além do Mar'] }));
    else {
      var free = person('lia', p.x + 1.3, p.y + 1.6), brasa = { gem: true, big: true, x: p.x, y: p.y };
      var vx = 25.5, vy = 18, village = [
        person('lia', vx, vy), person('anciao', vx - 1.6, vy - 0.5), person('crianca', vx + 1.1, vy + 0.3, { cheer: true, small: true }),
        { monster: 'rei_sombrio', x: vx + 2.3, y: vy - 0.6, small: true, freed: true }, person('ferreira', vx - 3, vy + 0.6, { cheer: true }),
        person('pipa', vx + 3.6, vy + 0.8, { cheer: true }), person('mercador', vx - 2.2, vy - 2, { cheer: true }), person('guarda', vx + 1.8, vy - 2.2, { cheer: true }),
        { look: s.hero, x: vx - 0.9, y: vy + 0.9, sword: true, name: s.name }];
      var town = function (actors, a, b) { return { map: 'vila', actors: actors, dawn: [a, b] }; };
      var line = function (who, voice, text, from, to, stage, extra) {
        var o = { time: 7500, stage: stage, sunrise: stage.map === 'vila' };
        for (var k in extra || {}) o[k] = extra[k];
        return shot(who, text, voice, from, to, o);
      };
      var close = function (x, y, d) { return [at(x, y, d + 1.5, 0.3, 1), at(x, y, d, 0, 1)]; };
      var c1 = close(free.x, free.y, 4), c2 = close(vx - 1.6, vy, 5), c3 = close(vx + 1.1, vy, 4.5), c4 = close(vx + 2.3, vy, 5.5);
      shots.push(
        line(boss, id, 'Não... a noite era minha!', near(7, 0.5)[0], near(7, 0.5)[1], { actors: [down, hero] }, { kind: 'boss' }),
        line('Narrador', 'narrador', 'Os cinco Fragmentos giram e se unem. A Brasa da Aurora acende outra vez.', at(p.x, p.y, 7, -0.8, 1.4), at(p.x, p.y, 10, 0.8, 1.4), { actors: [hero, brasa] }, { burst: { x: p.x, z: p.y, c: '#ffd166' }, sound: 'mission' }),
        line('Narrador', 'narrador', 'O espelho se parte em mil pedaços de luz. Lia está de volta.', at(free.x, free.y, 8, -0.4, 1), at(free.x, free.y, 5, 0, 1), { actors: [free, hero, brasa] }, { burst: { x: free.x, z: free.y, c: '#9ff3ff' } }),
        line('Lia', 'lia', 'Você conseguiu. Obrigada por não desistir. Vamos para casa?', c1[0], c1[1], { actors: [free, hero, brasa] }),
        line('Narrador', 'narrador', 'Sobre a Vila das Lanternas, o céu fica roxo, depois rosa, depois dourado.', { x: vx, z: vy - 2, d: 20, a: -0.5, h: 0.5 }, { x: vx, z: vy - 1, d: 13, a: 0.2, h: 0.3 }, town(village, 0, 0.6), { time: 9000 }),
        line('Ancião Teodoro', 'anciao', 'Olhem! Depois de um ano inteiro... é o sol!', c2[0], c2[1], town(village, 0.6, 0.85)),
        line('Tico', 'crianca', 'Lia! Você voltou! Eu guardei o seu lugar.', c3[0], c3[1], town(village, 0.85, 0.95)),
        line('Rei Aldemar', 'rei_sombrio', 'Minha filha... Perdoe-me por ter deixado de acreditar.', c4[0], c4[1], town(village, 0.95, 1)),
        line('Narrador', 'narrador', 'Alguém apaga a primeira lanterna. Alvorim amanheceu, graças a você.', at(vx, vy, 9, 0, 1), { x: vx, z: vy - 2, d: 22, a: 0.6, h: 0.45 }, town(village, 1, 1), { time: 9000, card: ['Fim do primeiro capítulo', 'A Última Aurora'] }));
    }
    play(shots, done);
  }
  function area(id, done) {
    var m = G.data.maps[id], s = G.state, c = m.start;
    if (id === 'montanha') {
      /* panorama: a câmera de longe, subindo pela encosta até o pico */
      var W = m.w / 2;
      play([shot(G.data.lore.areas[id].name, AREA[id] || 'A montanha se ergue acima das nuvens.', 'narrador', { x: W, z: m.h - 8, d: 30, a: 0.35, h: 0.22, y: 1 }, { x: W, z: 8, d: 34, a: -0.2, h: 0.2, y: 3 }, { time: 7000, kind: 'win', face: '🗺️', card: ['Nova área', G.data.lore.areas[id].name] }),
        shot('Rosa, a Alpinista', 'O pico fica lá em cima. Suba com cuidado!', 'alpinista', at(W, 10, 24, 0.2), at(s.x, s.y, 12, 0), { time: 4000 })], done);
      return;
    }
    play([shot(G.data.lore.areas[id].name, AREA[id], 'narrador', at((s.x + c.x) / 2, (s.y + c.y) / 2, 24, -0.6), at(s.x, s.y, 12, 0), { time: 5500, kind: 'win', face: '🗺️', card: ['Nova área', G.data.lore.areas[id].name] })], done);
  }

  function onMap(id) {
    // espera o jogo terminar de carregar a área antes de começar a cena
    setTimeout(function () {
      var s = G.state, m = G.data.maps[id];
      if (!s || !m || s.mapId !== id || cur || !document.querySelector('.stage') || document.querySelector('.layer, .dialog')) return;
      if (id === 'evento') return;
      var flag = m.lair ? 'cut_boss_' + m.lair : 'cut_area_' + id;
      if (s.flags[flag] || (m.lair ? s.flags['boss_' + m.lair] : !AREA[id] && id !== 'montanha')) return;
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
