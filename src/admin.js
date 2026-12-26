/* admin.js: poderes de ADM. O código não fica no jogo, só a impressão digital (PBKDF2). */
(function () {
  'use strict';
  var G = window.G, HASH = 'ecd70e4fa4257bd5090ce04c84ec4c121fc750e2be1787393a6b269e53161a29';
  var god = false;

  function el(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function done(msg) { G.save(); G.ui.refresh(); G.ui.toast(msg); }
  function setLevel(n) {
    var s = G.state;
    s.level = Math.max(1, Math.min(G.data.progression.maxLevel, n));
    s.xp = 0;
    G.prog.recalcStats();
    s.hp = s.maxHp; s.mp = s.maxMp;
    G.bus.emit('levelup', s.level);
    done('Nível ' + s.level);
  }
  function items() {
    Object.keys(G.data.progression.items).forEach(function (id) { G.prog.addItem(id, 50); });
    done('+50 de cada item');
  }
  function pets() {
    var s = G.state;
    Object.keys(G.pets.species).forEach(function (id) {
      while (G.pets.count(id) < 4 && G.pets.give(id)) { /* cópias para evoluir */ }
    });
    G.pets.list().forEach(function (p) {
      p.xp = 60 * 19 * 19;
    });
    done('Todos os pets no nível 20');
  }
  function panel(c) {
    c.textContent = '';
    function group(title, list, note) {
      var card = el('div', 'card', null, c);
      el('h3', null, title, card);
      if (note) el('p', null, note, card);
      var row = el('div', 'row', null, card);
      list.forEach(function (a) {
        var b = el('button', 'btn', a[0], row);
        b.type = 'button';
        b.onclick = function () { a[1](); setTimeout(function () { if (c.isConnected) panel(c); }, 300); };
      });
      return card;
    }
    group('🎁 Presentes', [], 'Dar ouro, pets, armas, armaduras, poções e classes para você ou para os jogadores.');
    var doar = el('button', 'btn buy', '🎁 Doar coisas', c.lastChild);
    doar.type = 'button';
    doar.onclick = function () { G.gifts.panel(c, function () { panel(c); }); };
    var ev = G.event.info(), logged = !!G.cloud.user;
    if (ev) group('🔥 Evento em andamento', [['⚔️ Entrar', G.event.join], ['Encerrar evento', G.event.stop]], 'Vida do Colosso: ' + Math.ceil(ev.left) + ' de ' + ev.hp);
    else group('🔥 Evento global: Colosso do Eclipse', [
      ['Forte (1 a 3 jogadores)', function () { G.event.start(60000, 15); }],
      ['Muito forte (4 a 10)', function () { G.event.start(300000, 20); }],
      ['Impossível (10+)', function () { G.event.start(1500000, 30); }],
      ['Testar sozinho', function () { G.event.start(25000, 10, true); }]
    ], logged ? 'Chama todos que estiverem no jogo para a arena.' : 'Entre com o Google para chamar todos. Sem login, só o teste sozinho funciona.');
    var note = group('📣 Aviso para todos', [], null), input = el('input', null, null, note);
    input.maxLength = 120; input.placeholder = 'Mensagem';
    var send = el('button', 'btn', 'Enviar', note);
    send.type = 'button';
    send.onclick = function () { if (input.value.trim()) { G.event.notice(input.value.trim()); input.value = ''; } };
    group('Ouro e XP', [
      ['+1.000 🪙', function () { G.state.gold += 1000; done('+1.000 de ouro'); }],
      ['+100.000 🪙', function () { G.state.gold += 100000; done('+100.000 de ouro'); }],
      ['+1.000 XP', function () { G.prog.addXp(1000); done('XP adicionado (níveis com itens pedem os itens)'); }]
    ]);
    group('Nível', [
      ['+1 nível', function () { setLevel(G.state.level + 1); }],
      ['Nível máximo', function () { setLevel(G.data.progression.maxLevel); }]
    ]);
    group('Coleção', [
      ['+50 de cada item', items],
      ['Todos os pets', pets],
      ['Todos os poderes', function () { G.state.powers = Object.keys(G.data.powers); done('Todos os poderes liberados (veja os níveis mínimos)'); }]
    ]);
    group('Batalha', [
      ['Curar tudo', function () { G.state.hp = G.state.maxHp; G.state.mp = G.state.maxMp; done('Curado'); }],
      [god ? 'Modo imortal: LIGADO' : 'Modo imortal: desligado', function () { god = !god; }]
    ]);
    group('Teleporte', Object.keys(G.data.maps).filter(function (m) { return m !== 'arena' && m !== 'evento'; }).map(function (m) {
      return [G.data.lore.areas[m].name, function () { G.engine.changeMap(m); G.ui.closePanel(); }];
    }));
  }
  /* prova ao servidor que este aparelho sabe o código (as regras do Firebase conferem) */
  function register() {
    var code = null;
    try { code = localStorage.getItem('aventura.adm'); } catch (e) { /* sem armazenamento */ }
    if (code && G.cloud.user) G.cloud.db.ref('adminKeys/' + G.cloud.user.uid).set(code).catch(function () {});
  }
  G.cloud.onUser(function () { if (G.state && G.state.admin) register(); });
  function show() {
    if (G.state && G.state.admin) { G.ui.addPanel('adm', '🛠️ ADM', panel); register(); }
  }
  setInterval(function () {
    var s = G.state;
    if (god && s && s.admin) { s.hp = s.maxHp; s.mp = s.maxMp; }
  }, 100);
  G.bus.on('map', show);

  G.admin = {
    unlock: async function (code) {
      if (!window.crypto || !crypto.subtle) return 'Este navegador não permite validar o código.';
      var enc = new TextEncoder();
      var key = await crypto.subtle.importKey('raw', enc.encode(String(code).trim().toUpperCase()), 'PBKDF2', false, ['deriveBits']);
      var bytes = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('aurora-adm'), iterations: 200000 }, key, 256);
      var hex = Array.from(new Uint8Array(bytes)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      if (hex !== HASH) return 'Código inválido.';
      try { localStorage.setItem('aventura.adm', String(code).trim().toUpperCase()); } catch (e) { /* sem armazenamento */ }
      G.state.admin = true;
      G.save();
      show();
      return 'Poderes de ADM liberados! Feche a loja e toque em 🛠️ ADM.';
    }
  };
})();
