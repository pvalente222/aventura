/* ui.js: telas, HUD, controles de toque e painéis */
(function () {
  'use strict';
  var G = window.G;
  var app, hud, stage, goal, controls, menu, toasts, actions, layer = null, dialogEl = null;
  var panels = {}, els = {}, powerSig = '';

  function el(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function btn(text, fn, parent, cls) {
    var b = el('button', cls || 'btn', text, parent);
    b.type = 'button';
    b.onclick = fn;
    return b;
  }

  function bar(name, color) {
    var w = el('div', 'bar', null, hud), i = el('i', null, null, w), s = el('span', null, '', w);
    i.style.background = color;
    els[name] = { i: i, s: s };
  }
  function fill(name, v, max, label) {
    els[name].i.style.width = Math.max(0, Math.min(100, max ? v / max * 100 : 0)) + '%';
    els[name].s.textContent = label + ' ' + Math.ceil(v) + '/' + max;
  }

  function learnPowers() {
    var s = G.state, all = G.data.powers || {};
    Object.keys(all).forEach(function (id) {
      if (s.level >= all[id].minLevel && s.powers.indexOf(id) < 0) {
        s.powers.push(id);
        toast('Novo poder: ' + all[id].name);
      }
    });
  }

  function refresh() {
    var s = G.state;
    if (!s || !hud) return;
    fill('hp', s.hp, s.maxHp, 'HP');
    fill('mp', s.mp, s.maxMp, 'MP');
    var need = G.prog.xpForNext(s.level);
    fill('xp', Math.min(s.xp, need), need, 'XP');
    els.lvl.textContent = s.name + ' · Nível ' + s.level;
    var area = G.data.lore.areas[s.mapId];
    els.area.textContent = area ? area.name : '';
    if (els.gold._v !== s.gold) els.gold.textContent = '🪙 ' + (els.gold._v = s.gold);
    var g = '🎯 ' + objective();
    if (goal._v !== g) goal.textContent = goal._v = g;
    drawPowers();
  }

  /* guia didático: sempre diz o próximo passo */
  function objective() {
    var s = G.state, f = s.flags, items = G.data.progression.items;
    var ready = G.data.progression.quests.filter(function (q) { return !f['quest_' + q.id] && G.prog.questProgress(q) >= q.count; })[0];
    if (ready) return 'Recompensa pronta em Missões: ' + ready.name;
    var gate = G.data.progression.levelGates[s.level + 1];
    if (gate && s.xp >= G.prog.xpForNext(s.level)) {
      return 'Para subir de nível: ' + Object.keys(gate).map(function (k) { return items[k].name + ' ' + (s.inventory[k] || 0) + '/' + gate[k]; }).join(', ');
    }
    if (!f.talk_anciao) return 'Fale com o Ancião Teodoro na vila';
    if (f.boss_morvan) return 'Alvorim está salvo! Faça caçadas e complete a coleção de pets';
    if (f.boss_rei_sombrio) return s.level < 22 ? 'Treine até o nível 22 para subir a torre' : 'Derrote Morvan na Torre do Eclipse';
    if (f.boss_dragao) return s.level < 18 ? 'Treine até o nível 18 para o castelo' : 'Enfrente o Rei Sombrio no castelo';
    if (f.boss_golem_pedra) return s.level < 11 ? 'Treine até o nível 11 para o vulcão' : 'Derrote o dragão no Monte Ignar';
    if (s.level < 5) return 'Treine nos campos (oeste) ou na floresta (leste) até o nível 5';
    return 'Derrote o Golem de Pedra: entre no portal vermelho da caverna';
  }

  function drawPowers() {
    var s = G.state, sig = s.powers.join();
    if (sig !== powerSig) {
      powerSig = sig;
      actions.querySelectorAll('.pw').forEach(function (b) { b.remove(); });
      s.powers.slice(0, 5).forEach(function (id) {
        var p = G.data.powers[id];
        if (!p) return;
        var b = action(p.emoji, p.name.split(' ')[0], function () { if (G.combat.cast(id)) G.sound.play('spell'); });
        b.classList.add('pw');
        b.dataset.id = id;
      });
    }
    actions.querySelectorAll('.pw').forEach(function (b) {
      var cd = G.combat.cooldowns[b.dataset.id] || 0;
      b.style.opacity = cd > 0 || s.mp < G.data.powers[b.dataset.id].mp ? 0.45 : 1;
    });
  }

  function action(icon, name, fn) {
    var b = el('button', 'btn round', icon, actions);
    b.type = 'button';
    b.setAttribute('aria-label', name);
    el('small', null, name, b);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); fn(); });
    b.addEventListener('click', function (e) { if (e.detail === 0) fn(); });
    return b;
  }

  function joystick(parent) {
    var pad = el('div', 'pad', null, parent), knob = el('b', null, null, pad), pid = null;
    function move(e) {
      if (e.pointerId !== pid) return;
      var r = pad.getBoundingClientRect();
      var dx = (e.clientX - r.left - r.width / 2) / 45, dy = (e.clientY - r.top - r.height / 2) / 45;
      var len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      G.engine.input.dx = len < 0.2 ? 0 : dx;
      G.engine.input.dy = len < 0.2 ? 0 : dy;
      knob.style.transform = 'translate(' + dx * 40 + 'px,' + dy * 40 + 'px)';
    }
    function end(e) {
      if (e.pointerId !== pid) return;
      pid = null;
      G.engine.input.dx = G.engine.input.dy = 0;
      knob.style.transform = '';
    }
    pad.addEventListener('pointerdown', function (e) {
      pid = e.pointerId;
      try { pad.setPointerCapture(pid); } catch (x) { /* ponteiro já solto */ }
      move(e);
    });
    pad.addEventListener('pointermove', move);
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
  }

  function toast(msg) {
    if (!toasts) return;
    var t = el('div', null, String(msg), toasts);
    while (toasts.children.length > 3) toasts.firstChild.remove();
    setTimeout(function () { t.remove(); }, 2800);
  }

  function dialog(title, lines, done) {
    G.sound.play('talk');
    if (dialogEl) dialogEl.remove();
    var i = 0, d = dialogEl = el('div', 'card dialog', null, app);
    el('h3', null, title, d);
    var p = el('p', null, lines[0] || '', d), voz = G.voice.npc(title);
    G.voice.say(lines[0] || '', voz);
    var b = btn('Continuar ▶', function () {
      if (++i < lines.length) { p.textContent = lines[i]; G.voice.say(lines[i], voz); return; }
      G.voice.stop();
      d.remove();
      dialogEl = null;
      if (done) done();
    }, d);
    b.focus({ preventScroll: true });
  }

  function addPanel(id, label, render) {
    if (panels[id]) return;
    panels[id] = { label: label, render: render };
    var mb = btn('', function () { menu.hidden = true; openPanel(id); }, menu), cut = label.indexOf(' ');
    el('span', null, label.slice(0, cut), mb);
    el('small', null, label.slice(cut + 1), mb);
  }
  function closePanel() {
    if (layer) layer.remove();
    layer = null;
    if (!dialogEl) G.engine.resume();
    if (menu) menu.hidden = true;
    refresh();
    G.save();
  }
  function openPanel(id) {
    G.sound.play('open');
    var p = panels[id];
    if (!p || !G.state) return;
    if (layer) layer.remove();
    G.engine.pause();
    layer = el('div', 'layer', null, app);
    var head = el('header', null, null, layer);
    el('strong', null, p.label, head);
    btn('✕ Fechar', closePanel, head);
    p.render(el('div', 'body', null, layer));
  }

  function bag(c) {
    var items = G.data.progression.items, inv = G.state.inventory, any = false;
    c.textContent = '';
    var gate = G.data.progression.levelGates[G.state.level + 1];
    if (gate) {
      el('div', 'card', 'Para o nível ' + (G.state.level + 1) + ' é preciso: ' + Object.keys(gate).map(function (k) {
        return items[k].emoji + ' ' + items[k].name + ' ' + (inv[k] || 0) + '/' + gate[k];
      }).join(', '), c);
    }
    Object.keys(inv).forEach(function (id) {
      var it = items[id];
      if (!it) return;
      any = true;
      var card = el('div', 'card', null, c);
      el('h3', null, it.emoji + ' ' + it.name + ' × ' + inv[id], card);
      el('p', null, it.desc, card);
      if (it.heal || it.mana) btn('Usar', function () { G.prog.useItem(id); bag(c); refresh(); }, card);
    });
    if (!any) el('div', 'card', 'Sua mochila está vazia.', c);
  }

  function quests(c) {
    c.textContent = '';
    var hunt = el('div', 'card gold', null, c);
    el('h3', null, '🏹 Caçadas (sempre aparecem novas)', hunt);
    G.prog.bounties().forEach(function (b) {
      var row = el('div', 'line', null, hunt);
      el('span', null, 'Derrote ' + b.need + '× ' + b.name + ' (' + b.have + '/' + b.need + ') · 🪙 ' + b.gold, row);
      var x = btn('Receber', function () { G.prog.claimBounty(b.slot); quests(c); refresh(); }, row);
      x.disabled = b.have < b.need;
    });
    var chapter = '', done = 0;
    G.data.progression.quests.forEach(function (q) {
      if (G.state.flags['quest_' + q.id]) { done++; return; }
      if (q.chapter !== chapter) el('h2', null, chapter = q.chapter, c);
      var card = el('div', 'card', null, c), n = G.prog.questProgress(q);
      el('h3', null, q.name, card);
      el('p', null, q.desc + ' (' + n + '/' + q.count + ') · ' + q.reward.xp + ' XP, ' + q.reward.gold + ' de ouro', card);
      el('i', null, null, el('div', 'prog', null, card)).style.width = (n / q.count * 100) + '%';
      if (n >= q.count) btn('Receber recompensa', function () { G.prog.claimQuest(q.id); quests(c); refresh(); }, card);
    });
    el('div', 'card', '✔ Missões concluídas: ' + done + ' de ' + G.data.progression.quests.length, c);
  }

  function travel(c) {
    el('div', 'card', 'Viagem rápida para áreas que você já visitou. No mapa pequeno: roxo é portal, amarelo é baú, azul é personagem.', c);
    var grid = el('div', 'grid', null, c);
    Object.keys(G.data.maps).forEach(function (id) {
      if (id === 'arena' || G.data.maps[id].lair) return;
      var seen = id === 'vila' || G.state.flags['visit_' + id];
      var b = btn((G.state.mapId === id ? '📍 ' : seen ? '' : '🔒 ') + (seen ? G.data.lore.areas[id].name : 'Não descoberto'), function () {
        closePanel(); G.engine.changeMap(id);
      }, grid, 'btn tile');
      b.disabled = !seen || G.state.mapId === id;
    });
  }

  function petShop(c) {
    c.textContent = '';
    el('div', 'card gold', '🪙 Seu ouro: ' + G.state.gold + ' · Squad: ' + G.state.squad.length + '/' + G.pets.max, c);
    var egg = el('div', 'card', null, c);
    el('h3', null, '🥚 Ovo misterioso', egg);
    el('p', null, 'Choca um pet ao acaso. Chance de lendário. Pet repetido vira 200 de ouro.', egg);
    var eb = btn('Chocar por 1200 🪙 (ouro do jogo)', function () { var m = G.pets.egg(); if (m) toast(m); petShop(c); refresh(); }, egg);
    eb.disabled = G.state.gold < 1200;
    var grid = el('div', 'grid', null, c);
    Object.keys(G.pets.species).forEach(function (id) {
      var p = G.pets.species[id];
      if (!p.price) return;
      var card = el('div', 'card', null, grid), mine = G.pets.owns(id);
      el('div', 'big-emoji', p.emoji, card);
      el('h3', null, p.name, card);
      el('p', null, p.desc, card);
      var b = btn(mine ? 'Já é seu ✔' : p.price + ' 🪙', function () { if (G.pets.adopt(id)) { toast('Você adotou ' + p.name + '!'); if (G.state.squad.length < G.pets.max) G.pets.toggle(id); } petShop(c); refresh(); }, card);
      b.disabled = mine || G.state.gold < p.price;
    });
  }

  /* janela de prêmio ao abrir baús */
  function reward(title, list) {
    var old = app.querySelector('.reward');
    if (old) old.remove();
    G.sound.play('chest');
    var box = el('div', 'card reward', null, app);
    el('div', 'big-emoji', '🎁', box);
    el('h3', null, title, box);
    list.forEach(function (t) { el('div', null, t, box); });
    setTimeout(function () { box.remove(); }, 3500);
    box.onclick = function () { box.remove(); };
  }

  function fullscreen() {
    var d = document.documentElement;
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (!d.requestFullscreen) { toast('Vire o celular. No iPhone, use Compartilhar > Adicionar à Tela de Início.'); return; }
    d.requestFullscreen().then(function () {
      if (screen.orientation && screen.orientation.lock) return screen.orientation.lock('landscape');
    }).catch(function () { toast('Vire o celular para jogar deitado.'); });
  }

  var installEvent = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvent = e; });
  function standalone() { return window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches && !document.fullscreenElement || navigator.standalone; }
  function install() {
    if (installEvent) { installEvent.prompt(); installEvent = null; return; }
    var ios = /iphone|ipad/i.test(navigator.userAgent);
    dialog('Instalar no celular', [ios ? 'No Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".'
      : 'No Chrome, toque nos três pontinhos ⋮ e depois em "Instalar app" ou "Adicionar à tela inicial".']);
  }

  /* levar o progresso de um endereço para outro */
  function transfer(c) {
    var card = el('div', 'card', null, c);
    el('h3', null, '💾 Transferir progresso', card);
    var t = el('textarea', null, null, card);
    t.placeholder = 'Para trazer um progresso, cole o texto aqui';
    var row = el('div', 'row', null, card);
    btn('Gerar texto', function () {
      G.save(); t.value = JSON.stringify(G.state); t.select();
      if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(function () { toast('Copiado!'); }, function () {});
    }, row);
    btn('Carregar texto', function () {
      try {
        var d = JSON.parse(t.value);
        if (!d || !d.hero || !d.level) throw 0;
        G.engine.stop();
        localStorage.setItem('aventura.v1', JSON.stringify(d));
        location.reload();
      } catch (e) { toast('Texto inválido.'); }
    }, row);
  }

  function powers(c) {
    var all = G.data.powers;
    Object.keys(all).forEach(function (id) {
      var p = all[id], card = el('div', 'card', null, c);
      var has = G.state.powers.indexOf(id) >= 0;
      el('h3', null, p.emoji + ' ' + p.name + (has ? '' : ' 🔒 nível ' + p.minLevel), card);
      el('p', null, p.desc + ' (' + p.mp + ' MP)', card);
    });
  }

  function petsPanel(c) {
    c.textContent = '';
    el('div', 'card', 'Seu squad: ' + G.state.squad.length + '/' + G.pets.max + ' pets. Todos lutam juntos e ganham experiência. Com o squad cheio, retire um para colocar outro.', c);
    Object.keys(G.pets.species).forEach(function (id) {
      var p = G.pets.species[id], mine = G.pets.owns(id), card = el('div', 'card', null, c);
      el('h3', null, p.emoji + ' ' + p.name + (mine ? ' · nível ' + G.pets.level(id) : ' 🔒'), card);
      el('p', null, p.desc, card);
      var b;
      if (mine) {
        var on = G.pets.inSquad(id);
        b = btn(on ? 'Tirar do squad' : 'Colocar no squad', function () { G.pets.toggle(id); petsPanel(c); }, card);
        b.disabled = on ? G.state.squad.length === 1 : G.state.squad.length >= G.pets.max;
      } else if (p.price) {
        btn('Comprar na Loja de Pets (' + p.price + ' 🪙)', function () { openPanel('petshop'); }, card);
      } else el('p', null, 'Como ganhar: ' + p.how, card);
    });
  }

  /* ---------- criação do personagem ---------- */
  function creator(done, name) {
    var s = G.state, h = s.hero;
    var pet = G.pets.owns(s.pet) ? s.pet : 'lume';
    var scr = el('div', 'creator', null, app);
    app.classList.add('creating');
    el('h2', null, 'Crie seu herói', scr);
    var spacer = el('div', 'spacer', null, scr);
    var form = el('div', 'form card', null, scr);
    function group(title, options, key, swatch) {
      var g = el('div', 'group', null, form);
      el('b', null, title, g);
      var row = el('div', 'row', null, g);
      options.forEach(function (o) {
        var b = btn(swatch ? '' : o[0], function () { if (key === 'pet') pet = o[1]; else h[key] = o[1]; mark(); }, row, swatch ? 'sw' : 'btn opt');
        if (swatch) { b.style.background = o[1]; b.setAttribute('aria-label', title + ' ' + o[0]); }
        b.dataset.k = key; b.dataset.v = o[1];
      });
    }
    group('Personagem', [['Masculino', 'm'], ['Feminino', 'f']], 'body');
    group('Roupa', [['Aventura', 0], ['Armadura', 1], ['Mago', 2], ['Ninja', 3], ['Realeza', 4]], 'outfit');
    group('Acessório', [['Nenhum', 0], ['👑 Coroa', 1], ['🎩 Chapéu', 2], ['🐱 Orelhas', 3], ['🎀 Faixa', 4], ['👓 Óculos', 5], ['🦋 Asas', 6], ['😇 Auréola', 7]], 'acc');
    group('Cor dos olhos', [['castanho', '#2a1d18'], ['azul', '#1f6fd4'], ['verde', '#1f8a4a'], ['mel', '#a86a18'], ['roxo', '#7a3fd0'], ['vermelho', '#c2203a']], 'eyes', true);
    group('Cabelo', [['Curto', 0], ['Longo', 1], ['Rabo', 2], ['Cacheado', 3], ['Moicano', 4]], 'style');
    group('Cor do cabelo', [['preto', '#17120f'], ['castanho', '#4a2c1a'], ['loiro', '#e3b64f'], ['ruivo', '#b8431f'], ['branco', '#e9e9ee'], ['azul', '#3b7ee0'], ['rosa', '#e968a8'], ['verde', '#3fbf6a'], ['roxo', '#8a4fe0'], ['turquesa', '#2fd0c4']], 'hair', true);
    group('Cor da pele', [['1', '#ffdfc4'], ['2', '#f0c4a0'], ['3', '#e8b791'], ['4', '#c98d65'], ['5', '#a5673f'], ['6', '#7a4a2c'], ['7', '#4f2f1f']], 'skin', true);
    group('Cor da roupa', [['azul', '#3b6fd4'], ['vermelho', '#c23b4e'], ['verde', '#2f9a62'], ['roxo', '#7b4fc9'], ['preto', '#2b2b38'], ['rosa', '#e06aa0'], ['amarelo', '#e0a828'], ['branco', '#d8dbe8'], ['turquesa', '#1f9a9a'], ['laranja', '#e0702a']], 'cloth', true);
    if (!G.pets.owns(s.pet)) group('Seu primeiro pet', [['🦊 Lume', 'lume'], ['🐢 Tuga', 'tuga'], ['🦉 Nix', 'coruja']], 'pet');
    function mark() {
      form.querySelectorAll('[data-k]').forEach(function (b) {
        var v = b.dataset.k === 'pet' ? pet : String(h[b.dataset.k]);
        b.classList.toggle('on', b.dataset.v === v);
      });
    }
    mark();
    var raf = 0;
    (function loop() { raf = requestAnimationFrame(loop); G.render.preview(h, pet); })();
    btn('Começar aventura ▶', function () {
      cancelAnimationFrame(raf);
      if (!G.pets.owns(s.pet)) { if (!G.pets.owns(pet)) s.petsOwned.push(pet); s.pet = pet; }
      scr.remove();
      app.classList.remove('creating');
      done();
    }, scr, 'btn big');
  }

  function help(c) {
    ['Andar: controle redondo (ou WASD / setas).',
      'Atacar: ⚔️ (ou espaço). Falar e abrir baús: ✋ (ou E). Poderes: botões (ou 1 a 5).',
      'Alguns níveis pedem itens: veja na Mochila.',
      'Os portais roxos levam a outras áreas. Os chefes abrem o caminho.',
      'Siga o objetivo 🎯 no topo: ele sempre diz o próximo passo.',
      'Leve até 3 pets no squad. Monte em Pets.'
    ].forEach(function (t) { el('div', 'card', t, c); });
    var snd = el('div', 'card row', null, c);
    [['sfx', '🔊 Efeitos'], ['music', '🎵 Música'], ['voz', '🗣️ Voz']].forEach(function (x) {
      var b = btn(x[1] + (G.sound.prefs[x[0]] ? ': sim' : ': não'), function () { b.textContent = x[1] + (G.sound.toggle(x[0]) ? ': sim' : ': não'); }, snd);
    });
    btn('📲 Instalar no celular', install, c);
    if (G.cloud.user) btn('Sair da conta Google', G.cloud.logout, c);
    transfer(c);
    btn('⛶ Tela cheia / deitar', fullscreen, c);
    btn('Mudar aparência', function () { closePanel(); G.engine.stop(); creator(function () { G.save(); play(); }); }, c);
    btn('Voltar ao título', function () { closePanel(); G.save(); G.engine.stop(); showTitle(); }, c);
  }

  function play() {
    learnPowers();
    powerSig = '';
    G.pets.unlock();
    G.engine.start();
    refresh();
  }

  function showTitle() {
    var t = el('div', 'layer title', null, app);
    el('h1', null, G.data.lore.title, t);
    el('p', null, 'Uma aventura 3D', t);
    var extra = el('div', 'row center', null, t);
    btn('⛶ Tela cheia', fullscreen, extra, 'btn ghost');
    if (!standalone()) btn('📲 Instalar', install, extra, 'btn ghost');
    var wait = el('p', null, 'Carregando seu progresso…', t);
    G.cloud.ready.then(function () {
      var saved = G.load();
      wait.textContent = G.cloud.status === 'conta' ? '☁️ Conectado: ' + (G.cloud.user.displayName || 'conta Google') : '💾 Progresso salvo só neste aparelho';
      if (G.cloud.configured && !G.cloud.user) btn('🔐 Entrar com Google', function () {
        G.cloud.login().then(function () { t.remove(); showTitle(); }).catch(function () { toast('Não foi possível entrar.'); });
      }, t, 'btn google');
      if (saved) btn('Continuar: ' + G.state.name + ' (nível ' + G.state.level + ')', function () {
        t.remove();
        if (G.pets.owns(G.state.pet)) play(); else creator(function () { G.save(); play(); });
      }, t, 'btn big');
      var name = el('input', null, null, t);
      name.placeholder = 'Nome do herói';
      name.maxLength = 20;
      var armed = false;
      var nb = btn('Novo jogo', function () {
        if (saved && !armed) { armed = true; nb.textContent = 'Toque de novo para apagar o jogo salvo'; return; }
        G.newState(name.value);
        t.remove();
        creator(function () {
          G.save();
          play();
          G.engine.pause();
          G.cut.intro(G.engine.resume);
        });
      }, t);
    });
  }

  function init() {
    app = document.getElementById('app');
    hud = el('div', 'hud', null, app);
    var info = el('div', 'info', null, hud);
    els.lvl = el('span', null, '', info);
    els.area = el('span', null, '', info);
    els.gold = el('span', null, '', info);
    bar('hp', '#c0392b'); bar('mp', '#2e6fd1');
    bar('xp', '#8e6b10');
    els.xp.i.parentNode.style.gridColumn = '1/-1';
    stage = el('div', 'stage', null, app);
    el('canvas', null, null, stage).id = 'screen';
    el('canvas', null, null, stage).id = 'overlay';
    goal = el('div', 'goal', null, app);
    controls = el('div', 'controls', null, app);
    joystick(controls);
    actions = el('div', 'actions', null, controls);
    action('⚔️', 'Atacar', function () { if (G.combat.attack()) G.sound.play('attack'); }).classList.add('main');
    action('✋', 'Usar', function () { G.engine.interact(); });
    action('🧪', 'Poção', function () {
      var inv = G.state.inventory;
      G.prog.useItem(inv.potion ? 'potion' : inv.superpotion ? 'superpotion' : inv.elixir ? 'elixir' : 'potion');
    });
    var open = btn('☰', function () { menu.hidden = !menu.hidden; if (menu.hidden) G.engine.resume(); else G.engine.pause(); }, app, 'btn burger');
    open.setAttribute('aria-label', 'Menu');
    menu = el('nav', 'menu', null, app);
    menu.hidden = true;
    toasts = el('div', 'toasts', null, app);
    // botão de fechar fica sempre no fim do menu
    var fechar = btn('✕ Voltar ao jogo', function () { menu.hidden = true; G.engine.resume(); }, menu, 'btn close');
    new MutationObserver(function () { if (menu.lastChild !== fechar) menu.appendChild(fechar); }).observe(menu, { childList: true });
    addPanel('mochila', '🎒 Mochila', bag);
    addPanel('atributos', '💪 Atributos', G.gear.attrPanel);
    addPanel('equip', '🗡️ Equipamento', G.gear.gearPanel);
    addPanel('missoes', '📜 Missões', quests);
    addPanel('mapa', '🗺️ Mapa', travel);
    addPanel('petshop', '🏪 Loja de Pets', petShop);
    addPanel('pets', '🐾 Pets', petsPanel);
    addPanel('poderes', '✨ Poderes', powers);
    addPanel('loja', '🛒 Loja', function (c) { G.shop.render(c); });
    addPanel('ajuda', '❔ Ajuda', help);
    G.bus.on('toast', toast);
    var hpWas = 0, goldWas = 0, veil = el('div', 'hurt', null, app);
    G.bus.on('stats', function () {
      var s = G.state;
      if (!s) return;
      if (s.hp < hpWas) { G.sound.play('hurt'); veil.classList.remove('on'); void veil.offsetWidth; veil.classList.add('on'); }
      else if (s.gold > goldWas) G.sound.play('coin');
      hpWas = s.hp; goldWas = s.gold;
    });
    G.bus.on('death', function () { G.sound.play('death'); });
    G.bus.on('boss', function () { G.sound.play('boss'); });
    var mapWas = null;
    G.bus.on('map', function (id) { if (mapWas && mapWas !== id) G.sound.play('portal'); mapWas = id; });
    G.bus.on('kill', function () { G.sound.play('hit'); });
    G.bus.on('levelup', function (n) {
      G.sound.play('level');
      var b = el('div', 'levelup', 'NÍVEL ' + n + '!', app);
      setTimeout(function () { b.remove(); }, 2000);
    });
    G.bus.on('map', function (id) { G.state.flags['visit_' + id] = true; });
    G.bus.on('stats', refresh);
    G.bus.on('levelup', function () { learnPowers(); refresh(); G.render.burst(G.state.x, G.state.y, '#ffe36b'); });
    setInterval(refresh, 250);
  }

  G.ui = { reward: reward, init: init, showTitle: showTitle, dialog: dialog, toast: toast, openPanel: openPanel,
    closePanel: closePanel, addPanel: addPanel, refresh: refresh };
})();
