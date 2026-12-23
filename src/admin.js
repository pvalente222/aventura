/* admin.js: poderes de ADM. O código não fica no jogo, só a impressão digital (PBKDF2). */
(function () {
  'use strict';
  var G = window.G, HASH = 'bcbc65fb14f1ae69928e04b6a201e1fd13f33c60d6b3ef4b738553bb71b4fb37';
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
      if (!G.pets.owns(id)) s.petsOwned.push(id);
      s.petXp[id] = 60 * 19 * 19;
    });
    done('Todos os pets no nível 20');
  }
  function panel(c) {
    c.textContent = '';
    function group(title, list) {
      var card = el('div', 'card', null, c);
      el('h3', null, title, card);
      var row = el('div', 'row', null, card);
      list.forEach(function (a) {
        var b = el('button', 'btn', a[0], row);
        b.type = 'button';
        b.onclick = function () { a[1](); panel(c); };
      });
    }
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
      ['Todos os poderes', function () { G.state.powers = Object.keys(G.data.powers); done('Todos os poderes liberados (veja os níveis mínimos)'); }],
      ['Todos os Game Passes', function () { G.shop.passes.forEach(function (p) { G.shop.buy(p.id); }); done('Passes ativos'); }]
    ]);
    group('Batalha', [
      ['Curar tudo', function () { G.state.hp = G.state.maxHp; G.state.mp = G.state.maxMp; done('Curado'); }],
      [god ? 'Modo imortal: LIGADO' : 'Modo imortal: desligado', function () { god = !god; }]
    ]);
    group('Teleporte', Object.keys(G.data.maps).filter(function (m) { return m !== 'arena'; }).map(function (m) {
      return [G.data.lore.areas[m].name, function () { G.engine.changeMap(m); G.ui.closePanel(); }];
    }));
  }
  function show() {
    if (G.state && G.state.admin) G.ui.addPanel('adm', '🛠️ ADM', panel);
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
      G.state.admin = true;
      G.save();
      show();
      return 'Poderes de ADM liberados! Feche a loja e toque em 🛠️ ADM.';
    }
  };
})();
