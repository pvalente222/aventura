/* missions.js: missões com mecânica própria, pesca, mineração, golpes dos chefes e o capítulo 2 */
(function () {
  'use strict';
  var G = window.G, spots = {}, zones = [], run = null, timers = new WeakMap(), game = null;

  function el(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function S() { return G.state; }
  function F(k) { return !!(S() && S().flags[k]); }
  function set(k) { S().flags[k] = true; G.save(); G.ui.refresh(); }
  function toast(m) { G.ui.toast(m); }
  function say(title, lines, then) {
    G.engine.pause();
    G.ui.dialog(title, lines, function () { G.engine.resume(); if (then) then(); });
  }
  function pay(gold, xp) { S().gold += gold; G.prog.addXp(xp); toast('+' + gold + ' de ouro, +' + xp + ' XP'); }

  /* piso alcançável mais próximo de um ponto */
  function spot(map, x, y) {
    var key = map + x + ',' + y;
    if (spots[key]) return spots[key];
    var m = G.data.maps[map], s = m.start, seen = {}, q = [[s.x, s.y]], best = [s.x, s.y], bd = 1e9;
    seen[s.x + ',' + s.y] = 1;
    while (q.length) {
      var c = q.shift(), d = Math.hypot(c[0] - x, c[1] - y);
      var busy = m.portals.concat(m.npcs, m.chests).some(function (o) { return Math.abs(o.x - c[0]) < 2 && Math.abs(o.y - c[1]) < 2; });
      if (d < bd && !busy) { bd = d; best = c; }
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (k) {
        var nx = c[0] + k[0], ny = c[1] + k[1], id = nx + ',' + ny;
        if (!seen[id] && '.,d'.indexOf((m.tiles[ny] || '').charAt(nx) || '#') >= 0) { seen[id] = 1; q.push([nx, ny]); }
      });
    }
    return (spots[key] = { x: best[0], y: best[1] });
  }
  function obj(map, x, y, o) { var p = spot(map, x, y); o.x = p.x; o.y = p.y; return o; }

  /* ---------- inimigos das missões ---------- */
  function foe(id, x, y, extra) {
    var d = Object.assign({}, G.data.monsters[id], extra || {});
    var e = G.combat.spawnCustom(id, d, x, y);
    e.temp = true;
    return e;
  }
  function around(id, cx, cy, n) {
    var made = 0, tries = 0;
    while (made < n && tries++ < 200) {
      var a = Math.random() * 6.28, r = 3 + Math.random() * 3, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (G.engine.walkable(x, y)) { foe(id, x, y); made++; }
    }
  }
  function temps() { return G.combat.enemies.filter(function (e) { return e.temp; }).length; }
  function near(x, y, d) { return Math.hypot(S().x - x - 0.5, S().y - y - 0.5) < d; }

  /* ---------- 1º chefe: os cristais que cantam ---------- */
  var SONG = ['#4aa8ff', '#4fd36a', '#ff5066', '#ffd23f'], SONG_AT = [[14, 9], [38, 10], [12, 26], [40, 27]], sung = 0;
  function crystals() {
    var order = [1, 3, 0, 2];
    var list = order.map(function (c, i) {
      return obj('caverna', SONG_AT[i][0], SONG_AT[i][1], { type: 'crystal', color: SONG[c], label: 'Cristal cantor', on: F('key_golem_pedra') || c < sung, use: function () {
        if (F('key_golem_pedra')) return toast('O cristal canta baixinho.');
        if (c === sung) {
          sung++; G.sound.play('mission'); G.render.burst(S().x, S().y, SONG[c]);
          if (sung === 4) { set('key_golem_pedra'); pay(150, 400); say('A canção se completa', ['Os quatro cristais cantam juntos e o selo do covil se desfaz.', 'O portal vermelho agora está aberto. Baruk espera.']); }
          else toast('Nota ' + sung + ' de 4. Qual vem depois?');
        } else { sung = 0; toast('Nota errada! Os morcegos acordaram.'); around('morcego', S().x, S().y, 3); G.sound.play('hurt'); }
      } });
    });
    list.push(obj('caverna', 25, 14, { type: 'stone', label: 'Inscrição antiga', use: function () {
      say('Inscrição antiga', ['"Para abrir a porta do guardião, cante o mundo na ordem em que ele acorda:"', '"Primeiro o céu azul. Depois a folha verde. Então o fogo vermelho. Por fim, o sol dourado."']);
    } }));
    return list;
  }

  /* ---------- 2º chefe: escolta da montanhista perdida ---------- */
  var NINA = { body: 'f', outfit: 0, skin: '#c98d65', cloth: '#e0a23a', hair: '#2a1a14', style: 2 };
  function escortStart() {
    var from = spot('neve', 42, 29);
    say('Nina, perdida na neve', ['Socorro! Torci o pé e os lobos estão me seguindo.', 'Me leve até o abrigo, no centro dos picos. Não se afaste de mim!'], function () {
      run = { kind: 'escort', map: 'neve', x: from.x + 0.5, y: from.y + 0.5, hp: 100, t: 3, goal: spot('neve', 25, 17), w: 0, yaw: 0, trail: [] };
      toast('Proteja a Nina até a fogueira.');
    });
  }
  function escortStep(dt) {
    var s = S(), dx = s.x - run.x, dy = s.y - run.y, d = Math.hypot(dx, dy);
    var last = run.trail[run.trail.length - 1];
    if (!last || Math.hypot(last.x - s.x, last.y - s.y) > 0.5) run.trail.push({ x: s.x, y: s.y });
    if (run.trail.length > 80) run.trail.shift();
    var to = run.trail[0];
    if (to && d > 1.1 && d < 7) {
      var tx = to.x - run.x, ty = to.y - run.y, l = Math.hypot(tx, ty);
      if (l < 0.3) run.trail.shift();
      else { run.x += tx / l * 2.8 * dt; run.y += ty / l * 2.8 * dt; run.yaw = Math.atan2(tx, ty); run.w += dt * 9; }
    }
    var biting = G.combat.enemies.filter(function (e) { return Math.hypot(e.x - run.x, e.y - run.y) < 1.2; }).length;
    run.hp -= biting * 7 * dt;
    run.t -= dt;
    if (run.t <= 0) { run.t = 9; if (temps() < 5) around('lobo_gelo', run.x, run.y, 3); }
    if (run.hp <= 0) { fail('Nina não aguentou o frio e voltou a se esconder. Fale com ela de novo.'); return; }
    if (Math.hypot(run.goal.x + 0.5 - run.x, run.goal.y + 0.5 - run.y) < 1.8) {
      run = null; set('key_yeti'); pay(400, 1500);
      say('Nina está a salvo', ['Obrigada! Eu vi o ninho do Yeti: ele dorme abraçado a um espelho.', 'Tome o meu mapa. O portal vermelho agora está aberto para você.']);
    }
  }

  /* ---------- 3º chefe: defender a forja ---------- */
  function defendStep(dt) {
    var c = run.center;
    if (!near(c.x, c.y, 11)) { fail('Você se afastou demais. A missão recomeça.'); return; }
    run.t -= dt;
    if (temps() === 0 && run.t <= 0) {
      if (run.wave === run.waves.length) { var done = run.done; run = null; done(); return; }
      var w = run.waves[run.wave++];
      toast('Onda ' + run.wave + ' de ' + run.waves.length + '!'); G.sound.play('boss');
      w.forEach(function (g) { around(g[0], c.x + 0.5, c.y + 0.5, g[1]); });
      run.t = 2;
    }
  }
  function defend(map, center, waves, done) {
    run = { kind: 'defend', map: map, center: center, waves: waves, wave: 0, t: 2, done: done };
  }
  function forge() {
    return obj('vulcao', 14, 12, { type: 'anvil', label: F('key_dragao') ? 'Forja antiga' : 'Acender a forja', use: function () {
      if (F('key_dragao') || run) return toast(run ? 'Resista! A marreta está quase pronta.' : 'A forja descansa.');
      var at = forge();
      say('A forja antiga', ['Só uma marreta forjada aqui quebra a corrente de Ignar.', 'O metal leva tempo para esquentar. Defenda a forja contra três ondas!'], function () {
        defend('vulcao', at, [[['salamandra', 5]], [['salamandra', 4], ['elemental_fogo', 3]], [['draco', 3], ['elemental_fogo', 3]]], function () {
          set('key_dragao'); pay(700, 3000);
          say('A marreta está pronta', ['A marreta da aurora brilha nas suas mãos.', 'O caminho para a cratera de Ignar está aberto.']);
        });
      });
    } });
  }

  /* ---------- 4º chefe: os desenhos da Lia, espalhados pelo reino ---------- */
  var DRAWINGS = [
    ['vila', 8, 29, 'Um desenho de uma menina e um garoto pequeno: "Eu e o Tico".', 'Há outro onde os lobos uivam, no canto norte.'],
    ['floresta', 9, 7, 'Um sol sorridente: "Para o papai acordar feliz".', 'Há outro onde a bruxa mora, bem ao sul.'],
    ['pantano', 40, 29, 'Um rei de coroa torta segurando uma menina: "Meu pai".', 'O último está no castelo dele.'],
    ['castelo', 10, 8, 'Uma menina dentro de um espelho: "Se eu sumir, me procure".', 'Agora o rei vai acreditar.']
  ];
  function drawingCount() { return DRAWINGS.filter(function (d, i) { return F('draw' + i); }).length; }
  function drawing(i) {
    var d = DRAWINGS[i];
    return obj(d[0], d[1], d[2], { type: 'paper', label: 'Desenho da Lia', use: function () {
      set('draw' + i);
      var n = drawingCount();
      say('Desenho ' + n + ' de 4', [d[3], n < 4 ? d[4] : 'Com os quatro desenhos, o rei poderá lembrar da filha. A sala do trono está aberta.'], function () {
        if (n === 4) { set('key_rei_sombrio'); pay(900, 4000); }
      });
    } });
  }

  /* ---------- 5º chefe: os quatro braseiros contra o relógio ---------- */
  var FIRE_AT = [[9, 8], [42, 8], [9, 28], [42, 28]], fires = [], fireT = 0, fireMap = 'torre';
  function braziers() {
    return FIRE_AT.map(function (p, i) {
      return obj('torre', p[0], p[1], { type: 'brazier', label: 'Braseiro', on: F('key_morvan') || fires[i], use: function () {
        if (F('key_morvan') || fires[i]) return;
        if (fireT <= 0) { fireT = 75; fireMap = 'torre'; toast('Acenda os 4 braseiros em 75 segundos!'); }
        fires[i] = true; G.sound.play('mission'); around('sombra', S().x, S().y, 2);
        if (fires.filter(Boolean).length === 4) { fireT = 0; set('key_morvan'); pay(1500, 5000); say('A luz vence a sombra', ['Os quatro braseiros ardem. A barreira de Morvan se apaga.', 'O topo da torre está aberto.']); }
      } });
    });
  }

  /* ---------- capítulo 2: A Lua Partida ---------- */
  var MOON = [[10, 8], [40, 8], [25, 29], [10, 27], [42, 25]], moon = 0;
  function liaNpc() {
    return obj('vila', 29, 20, { type: 'person', look: G.data.lore.npcs.lia.look, label: 'Lia', use: function () {
      if (!F('a2_lia')) say('Lia', ['Eu ouvi uma voz dentro do espelho. Morvan só obedecia a ela.', 'É Nyx, a Rainha Sem Rosto. Ela partiu a lua para que a noite volte para sempre.', 'As cinco pedras da lua estão no Pântano Sussurrante. Toque nelas da menor para a maior.'], function () { set('a2_lia'); });
      else if (!F('a2_moon')) say('Lia', ['As pedras da lua estão no pântano. Comece pela menor.']);
      else if (!F('key_nyx')) say('Lia', ['O seu sino está tremendo... As sombras vêm para a vila esta noite!', 'Vá para o centro da praça e toque o sino quando estiver pronto.']);
      else if (!F('boss_nyx')) say('Lia', ['O portal da Lua Partida abriu aqui na vila. Leve muitas poções.']);
      else say('Lia', ['O sino ainda toca sozinho, às vezes. Do outro lado do mar... alguém está chamando.', 'Capítulo 3 em breve. Enquanto isso, complete seus pets e vença o Colosso nos eventos!']);
    } });
  }
  function moonStones() {
    var size = [3, 1, 5, 2, 4];
    return size.map(function (n, i) {
      return obj('pantano', MOON[i][0], MOON[i][1], { type: 'moon', size: n, label: 'Pedra da lua', on: F('a2_moon') || n <= moon, use: function () {
        if (F('a2_moon')) return;
        if (n === moon + 1) {
          moon = n; G.sound.play('mission'); around('sombra', S().x, S().y, 2);
          if (moon === 5) { set('a2_moon'); pay(2000, 6000); say('As pedras se acendem', ['A lua responde com um brilho frio. Volte para a vila: Lia está assustada.']); }
          else toast('Pedra ' + moon + ' de 5.');
        } else { moon = 0; toast('Fora de ordem! Do menor para o maior.'); around('sombra', S().x, S().y, 4); }
      } });
    });
  }
  function bell() {
    return obj('vila', 25, 17, { type: 'bell', label: 'Tocar o sino', use: function () {
      if (run) return;
      var at = bell();
      defend('vila', at, [[['sombra', 5]], [['sombra', 4], ['cavaleiro_sombrio', 3]], [['sombra', 6], ['cavaleiro_sombrio', 3]], [['rei_sombrio', 0], ['sombra', 8]]], function () {
        set('key_nyx'); pay(3000, 8000);
        say('A vila resistiu', ['Alvorim está de pé. No chão da praça, um portal vermelho se abre.', 'Do outro lado, Nyx espera.']);
      });
    } });
  }

  /* ---------- atividades que se repetem ---------- */
  function fishing() {
    if (game) return;
    G.engine.pause();
    var box = el('div', 'card mini', null, document.getElementById('app'));
    el('h3', null, '🎣 Pescaria', box);
    var info = el('p', null, 'Espere a boia afundar e puxe na hora certa.', box);
    var pull = el('button', 'btn', 'Puxar!', box), quit = el('button', 'btn', 'Parar', box);
    var bite = 0, timer;
    function cast() {
      bite = 0; box.classList.remove('bite');
      timer = setTimeout(function () {
        bite = Date.now(); box.classList.add('bite'); info.textContent = '❗ FISGOU! Puxe agora!'; G.sound.play('coin');
        timer = setTimeout(function () { info.textContent = 'O peixe escapou. Lançando de novo…'; cast(); }, 800);
      }, 1500 + Math.random() * 3500);
    }
    function close() { clearTimeout(timer); box.remove(); game = null; G.engine.resume(); }
    pull.onclick = function () {
      if (!bite) { clearTimeout(timer); info.textContent = 'Cedo demais! Os peixes fugiram.'; cast(); return; }
      clearTimeout(timer);
      var s = S(), fish = [['Sardinha prateada', 25], ['Peixe-lua', 60], ['Dourado da aurora', 150], ['Bota velha', 2]][Math.random() < 0.08 ? 2 : Math.random() < 0.1 ? 3 : Math.random() < 0.35 ? 1 : 0];
      s.fish = (s.fish || 0) + 1; s.gold += fish[1];
      info.textContent = fish[0] + '! +' + fish[1] + ' de ouro (' + s.fish + ' pescados)';
      if (s.fish % 8 === 0) G.loot.open(1);
      G.save(); G.ui.refresh(); cast();
    };
    quit.onclick = close;
    game = { close: close };
    cast();
  }
  var veins = {};
  function vein(map, x, y, i) {
    var key = map + i, v = veins[key] = veins[key] || { hits: 0, back: 0 }, empty = v.back > Date.now();
    return obj(map, x, y, { type: 'vein', on: !empty, label: empty ? 'Veio esgotado' : 'Minerar (' + (5 - v.hits) + ')', use: function () {
      if (v.back > Date.now()) return toast('Os cristais voltam a crescer em instantes.');
      v.hits++; G.sound.play('hit'); G.render.burst(S().x, S().y, '#7fe9ff');
      if (v.hits < 5) return;
      v.hits = 0; v.back = Date.now() + 90000;
      var s = S(), gold = 60 + Math.floor(Math.random() * 90);
      s.mined = (s.mined || 0) + 1; s.gold += gold; G.prog.addItem('crystal', 1);
      toast('+1 Cristal e +' + gold + ' de ouro');
      if (s.mined % 6 === 0) G.loot.open(1);
      G.save(); G.ui.refresh();
    } });
  }

  /* ---------- missões dos capítulos 3 a 7 ---------- */
  var TASK_AT = [[12, 9], [40, 9], [25, 28], [9, 27], [43, 26]], step2 = {};
  function keyOf(c) { return 'key_' + c.boss[0]; }
  function chapterDone(c) { set(keyOf(c)); pay(c.boss[3][4], Math.round(c.boss[3][3] * 0.15)); say(c.task.title, c.task.end); }
  function tabletCount(c) { return c.task.at.filter(function (a, i) { return F('tab' + c.n + '_' + i); }).length; }
  function chapterObjects(map) {
    var list = [];
    if (!G.chapters) return list;
    G.chapters.list.forEach(function (c) {
      var t = c.task, open = F(c.gate) && !F(keyOf(c)) && !F('boss_' + c.boss[0]);
      if (!open) return;
      if (t.type === 'collect') return t.at.forEach(function (a, i) {
        if (a[0] !== map || F('tab' + c.n + '_' + i)) return;
        list.push(obj(a[0], a[1], a[2], { type: t.obj, label: t.label, use: function () {
          set('tab' + c.n + '_' + i);
          var n = tabletCount(c);
          say('Tábua ' + n + ' de ' + t.at.length, [t.texts[i]], function () { if (n === t.at.length) chapterDone(c); });
        } }));
      });
      if (map !== c.id) return;
      if (t.type === 'defend') list.push(obj(map, 14, 12, { type: t.obj, label: t.label, on: !!run, use: function () {
        if (run) return;
        var at = obj(map, 14, 12, {});
        say(t.title, t.intro, function () {
          var waves = [];
          for (var w = 0; w < t.waves; w++) waves.push([[c.mobs[w % 3][0], 3 + Math.floor(w / 2)], [c.mobs[(w + 1) % 3][0], 2 + Math.floor(w / 3)]]);
          defend(map, at, waves, function () { chapterDone(c); });
        });
      } }));
      if (t.type === 'order') [3, 1, 5, 2, 4].forEach(function (n, i) {
        list.push(obj(map, TASK_AT[i][0], TASK_AT[i][1], { type: t.obj, size: n, label: t.label, on: n <= (step2[c.n] || 0), use: function () {
          if (n === (step2[c.n] || 0) + 1) {
            step2[c.n] = n; G.sound.play('mission'); around(c.mobs[n % 3][0], S().x, S().y, 2);
            if (n === 5) chapterDone(c); else toast('Nota ' + n + ' de 5.');
          } else { step2[c.n] = 0; toast('Nota errada! Do menor para o maior.'); around(c.mobs[0][0], S().x, S().y, 3); }
        } }));
      });
      if (t.type === 'timed') FIRE_AT.forEach(function (p, i) {
        list.push(obj(map, p[0], p[1], { type: t.obj, label: t.label, on: fires[i], use: function () {
          if (fires[i]) return;
          if (fireT <= 0) { fireT = 90; fireMap = map; toast('Toque os 4 em 90 segundos!'); }
          fires[i] = true; G.sound.play('mission'); around(c.mobs[i % 3][0], S().x, S().y, 2);
          if (fires.filter(Boolean).length === 4) { fireT = 0; fires = []; chapterDone(c); }
        } }));
      });
    });
    return list;
  }

  /* ---------- o que existe em cada mapa ---------- */
  function ready(level, boss) { return S().level >= level && !F('boss_' + boss); }
  function objects(map) {
    var s = S(), list = [];
    if (!s) return list;
    if (map === 'caverna') { if (!F('boss_golem_pedra')) list = list.concat(crystals()); list.push(vein('caverna', 8, 8, 0), vein('caverna', 44, 26, 1), vein('caverna', 30, 6, 2)); }
    if (map === 'neve' && ready(9, 'yeti') && !F('key_yeti') && !run) list.push(obj('neve', 42, 29, { type: 'person', look: NINA, label: 'Nina (perdida)', use: escortStart }));
    if (map === 'vulcao' && ready(12, 'dragao')) list.push(forge());
    DRAWINGS.forEach(function (d, i) { if (d[0] === map && F('boss_dragao') && !F('draw' + i) && !F('boss_rei_sombrio')) list.push(drawing(i)); });
    if (map === 'torre' && !F('boss_morvan')) list = list.concat(braziers());
    if (map === 'praia') list.push(obj('praia', 6, 30, { type: 'rod', label: 'Pescar', use: fishing }));
    if (F('boss_morvan')) {
      if (map === 'vila') { list.push(liaNpc()); if (F('a2_moon') && !F('key_nyx') && !run) list.push(bell()); }
      if (map === 'pantano' && F('a2_lia') && !F('a2_moon')) list = list.concat(moonStones());
    }
    return list.concat(chapterObjects(map));
  }

  /* ---------- golpes especiais dos chefes ---------- */
  var BOSS_MOVES = {
    golem_pedra: { slam: 6 }, yeti: { slam: 6, rain: 7 }, dragao: { slam: 7, rain: 5 },
    rei_sombrio: { slam: 7, rain: 6, call: ['esqueleto', 14] }, morvan: { slam: 6, rain: 5, call: ['sombra', 13] }, nyx: { slam: 5, rain: 4, call: ['sombra', 10] },
    kraken: { slam: 4.5, rain: 3.5, call: ['siri', 12] }, farao: { slam: 4.5, rain: 3.5, call: ['mumia', 12] }, rainha: { slam: 4, rain: 3.2, call: ['tecela', 11] },
    fenix_negra: { slam: 4, rain: 2.8, call: ['harpia', 11] }, devorador: { slam: 3.5, rain: 2.4, call: ['vazio', 9] }
  };
  function zone(x, y, r, wait, frac) { zones.push({ x: x, y: y, r: r, t: 0, wait: wait, frac: frac }); }
  function bosses(dt) {
    var s = S();
    G.combat.enemies.slice().forEach(function (e) {
      var m = BOSS_MOVES[e.id];
      if (!m || Math.hypot(e.x - s.x, e.y - s.y) > 8) return;
      var t = timers.get(e) || { slam: 3, rain: 5, call: 8 };
      timers.set(e, t);
      var rage = e.hp < e.maxHp * 0.4 ? 0.65 : 1;
      t.slam -= dt; t.rain -= dt; t.call -= dt;
      if (m.slam && t.slam <= 0) { t.slam = m.slam * rage; zone(e.x, e.y, 3, 1.1, 0.42); }
      if (m.rain && t.rain <= 0) {
        t.rain = m.rain * rage;
        zone(s.x, s.y, 1.5, 1.1, 0.3);
        for (var i = 0; i < 5; i++) zone(s.x + Math.random() * 8 - 4, s.y + Math.random() * 7 - 3.5, 1.3, 1.2 + i * 0.22, 0.3);
      }
      if (m.call && t.call <= 0) { t.call = m.call[1] * rage; if (temps() < 3) around(m.call[0], e.x, e.y, 2); }
    });
  }

  function fail(msg) { run = null; G.combat.enemies.filter(function (e) { return e.temp; }).forEach(G.combat.remove); toast(msg); }
  function step(dt) {
    var s = S();
    if (run && run.map !== s.mapId) run = null;
    if (run) { if (run.kind === 'escort') escortStep(dt); else defendStep(dt); }
    if (fireT > 0) {
      fireT -= dt;
      if (fireT <= 0 || s.mapId !== fireMap) { fireT = 0; fires = []; toast('O tempo acabou. Tente de novo.'); }
    }
    bosses(dt);
    for (var i = zones.length - 1; i >= 0; i--) {
      var z = zones[i];
      z.t += dt;
      if (z.t < z.wait) continue;
      G.combat.ring(z.x, z.y, z.r, '#ff5a5a', 0.45);
      if (Math.hypot(s.x - z.x, s.y - z.y) <= z.r) G.combat.strike(z.frac);
      zones.splice(i, 1);
    }
  }
  /* avanço da missão atual, mostrado no alto da tela */
  function status() {
    if (run && run.kind === 'escort') return 'Proteja a Nina: ' + Math.ceil(run.hp) + '% · leve até o centro';
    if (run) return 'Resista! Onda ' + Math.max(1, run.wave) + ' de ' + run.waves.length;
    if (fireT > 0) return (fireMap === 'torre' ? 'Braseiros ' : 'Sinos ') + fires.filter(Boolean).length + '/4 · ' + Math.ceil(fireT) + 's';
    return null;
  }
  G.bus.on('map', function () {
    zones = []; run = null; sung = 0; moon = 0; step2 = {};
    var s = S();
    ['golem_pedra', 'yeti', 'dragao', 'rei_sombrio', 'morvan', 'nyx'].concat(G.chapters ? G.chapters.list.map(function (c) { return c.boss[0]; }) : []).forEach(function (b) { if (s.flags['boss_' + b]) s.flags['key_' + b] = true; });
    if (game) game.close();
  });
  G.bus.on('death', function () { zones = []; run = null; fireT = 0; fires = []; });

  G.mission = {
    step: step, objects: function () { return S() ? objects(S().mapId) : []; }, status: status, zones: function () { return zones; },
    escort: function () { return run && run.kind === 'escort' ? { x: run.x, y: run.y, w: run.w, yaw: run.yaw, look: NINA, hp: run.hp, goal: run.goal } : null; },
    night: function () { return !!(run && S().mapId === 'vila'); },
    drawings: drawingCount,
    place: function (id) {
      var c = G.chapters && G.chapters.byId(id);
      if (c) {
        var t = c.task;
        if (t.type === 'collect') { var k = 0; while (k < t.at.length - 1 && F('tab' + c.n + '_' + k)) k++; return { map: t.at[k][0], at: spot(t.at[k][0], t.at[k][1], t.at[k][2]) }; }
        var p = t.type === 'order' ? TASK_AT[1] : t.type === 'timed' ? FIRE_AT[0] : [14, 12];
        return { map: id, at: spot(id, p[0], p[1]) };
      }
      if (id === 'golem') return { map: 'caverna', at: spot('caverna', 25, 14) };
      if (id === 'yeti') return { map: 'neve', at: spot('neve', 42, 29) };
      if (id === 'dragao') return { map: 'vulcao', at: spot('vulcao', 14, 12) };
      if (id === 'rei') { var i = 0; while (i < 3 && F('draw' + i)) i++; return { map: DRAWINGS[i][0], at: spot(DRAWINGS[i][0], DRAWINGS[i][1], DRAWINGS[i][2]) }; }
      if (id === 'torre') return { map: 'torre', at: spot('torre', 9, 8) };
      if (id === 'lia') return { map: 'vila', at: spot('vila', 29, 20) };
      if (id === 'lua') return { map: 'pantano', at: spot('pantano', 40, 8) };
      return { map: 'vila', at: spot('vila', 25, 17) };
    }
  };
})();
