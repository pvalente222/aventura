/* cutscene.js: cenas com câmera de cinema, legendas e voz */
(function () {
  'use strict';
  var G = window.G, cur = null, lastBoss = null;

  var BOSS = {
    golem_pedra: { pre: [['Narrador', 'No fundo da caverna, as pedras começam a se mexer.'], ['boss', 'NINGUÉM... PASSA... PARA O CASTELO.'], ['hero', 'Então vou ter que passar por cima de você!']] },
    yeti: { pre: [['Narrador', 'No alto da montanha, o vento para de repente.'], ['boss', 'GRRRAAA! O espelho é meu. Vá embora, pequenino!'], ['hero', 'Só saio daqui com a verdade.']] },
    dragao: { pre: [['Narrador', 'A cratera treme. Uma sombra enorme abre as asas.'], ['boss', 'Uma corrente me prende, e um manto verde me comanda. Fuja enquanto pode!'], ['hero', 'Eu não vou fugir. Vou quebrar essa corrente.']] },
    rei_sombrio: { pre: [['Narrador', 'No trono frio, o rei Aldemar ergue os olhos sem brilho.'], ['boss', 'Sem a minha filha, não haverá manhã para ninguém.'], ['hero', 'Sua filha está viva, majestade. Acorde!']] },
    morvan: { pre: [['Narrador', 'No topo da torre, a Brasa da Aurora arde dentro de um espelho.'], ['boss', 'Chegou tarde. O eclipse é meu, e a noite será eterna.'], ['Lia', 'Não acredite nele! Ainda dá tempo!'], ['hero', 'Acabou, Morvan. O sol vai nascer hoje.']] }
  };
  var AREA = {
    campos: 'Os Campos Dourados. O trigo cresce alto, e algo se esconde nele.',
    praia: 'A Costa das Marés, onde o mar traz segredos de muito longe.',
    floresta: 'A Floresta do Crepúsculo. Os lobos não dormem desde que o sol sumiu.',
    pantano: 'O Pântano Sussurrante. Cuidado com o que ele sussurra.',
    caverna: 'A Caverna dos Ecos. Lá no fundo, um guardião vigia os caminhos antigos.',
    neve: 'Os Picos Gelados, frios e silenciosos.',
    vulcao: 'O Monte Ignar. O calor aqui é o fôlego de um dragão.',
    castelo: 'O Castelo Sem Manhã. O lar de um rei que esqueceu a luz.',
    torre: 'A Torre do Eclipse. É aqui que tudo termina.'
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
    return { x: mix(c.from.x, c.to.x), z: mix(c.from.z, c.to.z), y: mix(c.from.y || 0.8, c.to.y || 0.8), dist: mix(c.from.d, c.to.d), yaw: mix(c.from.a || 0, c.to.a || 0) };
  }

  function show() {
    var s = cur.shots[cur.i], mine = cur;
    cur.shot = s.cam; cur.t0 = performance.now();
    cur.name.textContent = s.name;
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
    var box = el('div', 'cine-text', null, layer);
    cur = { shots: shots, i: 0, done: done, app: app, layer: layer, box: box, name: el('b', null, '', box), line: el('p', null, '', box) };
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
    play(lines.map(function (t, i) {
      var v = views[Math.min(views.length - 1, Math.floor(i * views.length / lines.length))];
      return shot('Narrador', t, 'narrador', v[0], v[1], { time: 7000 });
    }), done);
  }
  function arrive(id, done) {
    var m = G.data.maps[id], boss = m.lair, b = m.bossAt, s = G.state, name = bossName(boss);
    var shots = BOSS[boss].pre.map(function (l, i) {
      if (l[0] === 'hero') return shot(s.name, l[1], heroVoice(), at(s.x, s.y, 7, -0.6, 1), at(s.x, s.y, 4.8, -0.2, 1), { kind: 'hero' });
      if (l[0] === 'boss') return shot(name, l[1], boss === 'morvan' ? 'vilao' : boss === 'rei_sombrio' ? 'velho' : 'monstro',
        at(b.x, b.y, 9, 0.5, 1.4), at(b.x, b.y, 6, 0, 1.4), { kind: 'boss', sound: 'boss', burst: { x: b.x, z: b.y, c: '#ff4d6e' } });
      return shot(l[0], l[1], l[0] === 'Lia' ? 'lia' : 'narrador', i ? at(b.x, b.y, 7, -0.6) : at(s.x, s.y, 12, 0), at(b.x, b.y, 11, i ? 0.4 : 0));
    });
    play(shots, done);
  }
  function defeat(id, done) {
    var s = G.state, p = lastBoss && lastBoss.id === id ? lastBoss : { x: s.x, y: s.y };
    var lines = G.data.lore.bossScenes[id];
    var shots = [shot('Vitória!', bossName(id) + ' foi derrotado!', 'narrador', at(p.x, p.y, 5, 0, 1), at(p.x, p.y, 11, 1.6, 1),
      { kind: 'win', sound: 'mission', burst: { x: p.x, z: p.y, c: '#ffd166' } })];
    lines.forEach(function (t, i) {
      var f = i % 2 ? at(s.x, s.y, 6, -0.5, 1) : at(p.x, p.y, 10, 1.6 + i), to = i % 2 ? at(s.x, s.y, 8, 0.5, 1) : at(p.x, p.y, 13, 2.4 + i);
      shots.push(shot('Narrador', t, 'narrador', f, to, { time: 7000, burst: { x: f.x, z: f.z, c: i % 2 ? '#7ad7ff' : '#ffd166' } }));
    });
    play(shots, done);
  }
  function area(id, done) {
    var m = G.data.maps[id], s = G.state, c = m.start;
    play([shot(G.data.lore.areas[id].name, AREA[id], 'narrador', at((s.x + c.x) / 2, (s.y + c.y) / 2, 24, -0.6), at(s.x, s.y, 12, 0), { time: 5500, kind: 'win' })], done);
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
