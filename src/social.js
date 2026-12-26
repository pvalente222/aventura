/* social.js: salas privadas (jogar junto com código) e mercado de pets */
(function () {
  'use strict';
  var G = window.G;
  var ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var room = null, players = {}, ghosts = {}, ref = null, box = null, chatEl = null;

  function el(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function btn(text, fn, parent, off) { var b = el('button', 'btn', text, parent); b.type = 'button'; b.disabled = !!off; b.onclick = fn; return b; }
  function toast(m) { G.ui.toast(m); }
  function db(p) { return G.cloud.db.ref(p); }
  function uid() { return G.cloud.user && G.cloud.user.uid; }
  function clean(t, n) { return String(t == null ? '' : t).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n); }
  function fail() { toast('O servidor recusou. Confira a internet e se as regras novas estão no Firebase.'); }
  function where(id) { var a = G.data.lore.areas[id]; return (a && a.name) || 'outra região'; }

  /* só aceita pets que existem, venham de onde vierem */
  function safePets(list) {
    if (typeof list === 'string') { try { list = JSON.parse(list); } catch (e) { return []; } }
    if (!Array.isArray(list)) return [];
    return list.filter(function (p) { return p && Object.prototype.hasOwnProperty.call(G.pets.species, p.id); }).slice(0, 3)
      .map(function (p) { return { id: p.id, st: Math.max(1, Math.min(3, Math.round(Number(p.st)) || 1)), lv: Math.max(1, Math.min(20, Math.round(Number(p.lv)) || 1)) }; });
  }
  function myLook() { return JSON.stringify(G.gear.look(Object.assign({ sword: true }, G.state.hero))).slice(0, 500); }

  /* ---------- salas privadas ---------- */
  function send() {
    var s = G.state;
    if (!room || !uid() || !s) return;
    db('rooms/' + room + '/players/' + uid()).set({ name: clean(s.name, 20) || 'Herói', level: s.level, map: String(s.mapId).slice(0, 30), x: Math.round(s.x * 100) / 100, y: Math.round(s.y * 100) / 100,
      t: firebase.database.ServerValue.TIMESTAMP, hero: myLook(), pets: JSON.stringify(G.pets.squad()).slice(0, 200) }).catch(function () {});
  }
  var offset = 0;
  function enter(code) {
    leave();
    room = code; players = {}; ghosts = {};
    db('.info/serverTimeOffset').once('value', function (s) { offset = s.val() || 0; });
    var mine = db('rooms/' + code + '/players/' + uid());
    mine.onDisconnect().remove();
    ref = db('rooms/' + code + '/players');
    var first = true;
    ref.on('value', function (s) {
      var v = s.val() || {}, names = Object.keys(players).join();
      players = v;
      if (first || Object.keys(v).join() !== names) { first = false; redraw(); }
    }, function () { fail(); leave(); redraw(); });
    send();
  }
  function leave() {
    if (ref) { ref.off(); ref = null; }
    if (room && uid()) db('rooms/' + room + '/players/' + uid()).remove().catch(function () {});
    room = null; players = {}; ghosts = {};
  }
  function fresh(p) { return p && Date.now() + offset - p.t < 15000; }
  /* amigos na mesma região, com posição suavizada */
  function others() {
    var s = G.state;
    if (!room || !s) return [];
    var list = [];
    Object.keys(players).forEach(function (k) {
      var p = players[k];
      if (k === uid() || !fresh(p) || p.map !== s.mapId || !isFinite(p.x) || !isFinite(p.y)) return;
      var g = ghosts[k] = ghosts[k] || { x: p.x, y: p.y, w: 0, yaw: 0 };
      var dx = p.x - g.x, dy = p.y - g.y;
      if (Math.hypot(dx, dy) > 6) { g.x = p.x; g.y = p.y; }
      else { g.x += dx * 0.09; g.y += dy * 0.09; }
      if (Math.hypot(dx, dy) > 0.12) { g.yaw = Math.atan2(dx, dy); g.w += 0.2; } else g.w *= 0.8;
      if (g.json !== p.hero) { g.json = p.hero; g.hero = G.event.safeHero(p.hero); }
      if (g.pj !== p.pets) { g.pj = p.pets; g.pets = safePets(p.pets); }
      g.name = clean(p.name, 20);
      if (g.hero) list.push(g);
    });
    return list.slice(0, 8);
  }
  function redraw() { if (box && box.isConnected) roomPanel(box); }
  function roomPanel(c) {
    box = c;
    c.textContent = '';
    if (!G.online.gate(c)) return;
    if (!room) {
      var a = el('div', 'card gold', null, c);
      el('h3', null, '🏠 Criar sala privada', a);
      el('p', null, 'Você recebe um código. Só quem tiver o código entra.', a);
      btn('Criar sala', function () {
        var code = '';
        for (var i = 0; i < 6; i++) code += ABC.charAt(Math.floor(Math.random() * ABC.length));
        enter(code); redraw();
      }, a).classList.add('buy');
      var b = el('div', 'card', null, c);
      el('h3', null, '🔑 Entrar com um código', b);
      var input = el('input', null, null, b);
      input.maxLength = 6; input.placeholder = 'Código de 6 letras'; input.autocapitalize = 'characters'; input.autocomplete = 'off';
      btn('Entrar', function () {
        var code = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (code.length !== 6) return toast('O código tem 6 letras ou números.');
        db('rooms/' + code + '/players').get().then(function (s) {
          var v = s.val() || {};
          if (!Object.keys(v).length) return toast('Não achei ninguém nessa sala. Confira o código.');
          if (Object.keys(v).length >= 6) return toast('A sala está cheia.');
          enter(code); redraw();
        }, fail);
      }, b);
      return;
    }
    var head = el('div', 'card gold', null, c);
    el('h3', null, '🏠 Sua sala', head);
    el('div', 'roomcode', room, head);
    el('p', null, 'Passe esse código para os amigos. Quem estiver na mesma região aparece no jogo com os pets. Cada amigo perto dá +10% de XP (até +30%).', head);
    var row = el('div', 'row center', null, head);
    btn('Copiar código', function () { if (navigator.clipboard) navigator.clipboard.writeText(room).then(function () { toast('Código copiado.'); }, function () {}); }, row);
    btn('Sair da sala', function () { leave(); redraw(); }, row);
    var who = el('div', 'card', null, c);
    el('h3', null, 'Na sala', who);
    fill(el('div', 'wholist', null, who));
    el('h2', null, 'Chat da sala', c);
    G.online.chatBox(c, 'rooms/' + room + '/chat');
  }
  function fill(who) {
    who.textContent = '';
    Object.keys(players).forEach(function (k) {
      var p = players[k];
      if (k !== uid() && !fresh(p)) return;
      var line = el('div', 'line', null, who);
      el('span', null, (k === uid() ? 'Você' : clean(p.name, 20)) + ' · nível ' + Number(p.level || 1) + ' · ' + where(p.map), line);
      if (k !== uid()) btn('⚔️ Duelar', function () { if (G.arena._.desafiar(k)) G.ui.openPanel('arena'); else toast('Não deu para desafiar agora.'); }, line);
    });
  }
  var killXp = false;
  G.bus.on('kill', function (e) {
    var s = G.state;
    if (killXp || !room || !e.xp) return;
    var near = others().length;
    if (!near) return;
    killXp = true;
    G.prog.addXp(Math.round(e.xp * 0.1 * Math.min(3, near)));
    killXp = false;
  });
  setInterval(send, 700);
  setInterval(function () {
    var s = G.state, list = box && box.isConnected && room && box.querySelector('.wholist');
    if (list && s) fill(list);
  }, 3000);

  /* ---------- mercado de pets ---------- */
  var mbox = null, selling = null, MAXADS = 5;
  function listing(id, v) {
    if (!v || !Object.prototype.hasOwnProperty.call(G.pets.species, v.pet)) return null;
    var price = Math.round(Number(v.price));
    if (!(price >= 50 && price <= 1000000)) return null;
    var xp = Math.max(0, Math.min(100000, Number(v.xp) || 0));
    return { id: id, pet: v.pet, st: Math.max(1, Math.min(3, Math.round(Number(v.st)) || 1)), xp: xp, price: price, seller: v.seller, name: clean(v.sellerName, 20), buyer: v.buyer || '', ts: v.ts || 0 };
  }
  function rows(snap) { var out = []; snap.forEach(function (s) { var l = listing(s.key, s.val()); if (l) out.push(l); }); return out; }
  function redrawMarket() { if (mbox && mbox.isConnected) marketPanel(mbox); }
  /* a vaga de comprador só pode ser ocupada uma vez: é isso que impede vender o mesmo pet duas vezes */
  function claim(id) { return db('market/' + id + '/buyer').set(uid()); }
  function publish(u, price) {
    var P = G.pets, p = P.byU(u);
    if (!p) return;
    price = Math.round(Number(price));
    if (!(price >= 50 && price <= 1000000)) return toast('O preço vai de 50 a 1.000.000 de ouro.');
    db('market').orderByChild('seller').equalTo(uid()).get().then(function (snap) {
      if (rows(snap).length >= MAXADS) return toast('Você já tem ' + MAXADS + ' anúncios.');
      var taken = P.take(u);
      if (!taken) return toast('Você precisa ficar com pelo menos um pet.');
      G.save();
      selling = null;
      db('market').push({ seller: uid(), sellerName: clean(G.state.name, 20) || 'Herói', pet: taken.id, st: taken.st, xp: Math.round(taken.xp), price: price, ts: firebase.database.ServerValue.TIMESTAMP })
        .then(function () { toast('Anúncio publicado!'); redrawMarket(); }, function () { P.give(taken.id, taken.xp, taken.st); G.save(); fail(); redrawMarket(); });
    }, fail);
  }
  function buy(l) {
    var s = G.state;
    if (s.gold < l.price) return toast('Ouro insuficiente.');
    if (G.pets.list().length >= G.pets.box) return toast('Sua mochila de pets está cheia.');
    claim(l.id).then(function () {
      s.gold -= l.price;
      G.pets.give(l.pet, l.xp, l.st);
      G.save();
      G.sound.play('coin');
      toast('Você comprou ' + G.pets.species[l.pet].name + '!');
      redrawMarket();
    }, function () { toast('Alguém comprou antes ou o anúncio saiu.'); redrawMarket(); });
  }
  function cancel(l) {
    if (G.pets.list().length >= G.pets.box) return toast('Sua mochila de pets está cheia.');
    claim(l.id).then(function () { return db('market/' + l.id).remove(); }).then(function () {
      G.pets.give(l.pet, l.xp, l.st); G.save(); toast('Anúncio retirado.'); redrawMarket();
    }, function () { toast('Não deu: talvez o pet já tenha sido vendido.'); redrawMarket(); });
  }
  function collect(l) {
    db('market/' + l.id).remove().then(function () {
      /* quem retirou o próprio anúncio e ficou sem internet no meio recebe o pet de volta */
      if (l.buyer === uid()) G.pets.give(l.pet, l.xp, l.st);
      else G.state.gold += l.price;
      G.save(); G.sound.play('coin'); redrawMarket();
    }, function () { redrawMarket(); });
  }
  var view = 'comprar';
  function marketPanel(c) {
    mbox = c;
    var top = c.scrollTop;
    c.textContent = '';
    if (!G.online.gate(c)) return;
    var head = el('div', 'card gold', null, c);
    el('h3', null, '🛒 Mercado de pets', head);
    el('p', null, 'Seu ouro: ' + G.state.gold + ' 🪙', head);
    var row = el('div', 'row', null, head);
    [['comprar', 'Comprar'], ['meus', 'Meus anúncios'], ['vender', 'Vender']].forEach(function (t) {
      var b = btn(t[1], function () { view = t[0]; selling = null; redrawMarket(); }, row); if (view === t[0]) b.classList.add('buy');
    });
    if (view === 'vender') return sellView(c);
    var wait = el('div', 'card', 'Carregando…', c);
    var q = view === 'meus' ? db('market').orderByChild('seller').equalTo(uid()) : db('market').orderByChild('ts').limitToLast(100);
    var mode = view;
    q.get().then(function (snap) {
      if (!wait.isConnected || mode !== view) return;
      var list = rows(snap).reverse();
      if (mode === 'comprar') list = list.filter(function (l) { return !l.buyer && l.seller !== uid(); });
      wait.remove();
      if (!list.length) el('div', 'card', mode === 'meus' ? 'Você não tem anúncios.' : 'Nenhum pet à venda agora.', c);
      var grid = el('div', 'grid petlist', null, c);
      list.forEach(function (l) {
        var k = G.petCard(grid, l.pet, l.st);
        el('p', 'hint', 'Nível ' + G.pets.lv(l) + ' · ' + G.petRole(G.pets.species[l.pet]), k);
        el('p', null, l.price + ' 🪙', k);
        if (mode === 'comprar') {
          el('p', 'hint', 'Vendedor: ' + l.name, k);
          btn('Comprar', function () { this.disabled = true; buy(l); }, k, G.state.gold < l.price).classList.add('buy');
        } else if (l.buyer && l.buyer !== uid()) btn('Vendido! Receber ouro', function () { this.disabled = true; collect(l); }, k).classList.add('buy');
        else btn('Retirar anúncio', function () { this.disabled = true; if (l.buyer === uid()) collect(l); else cancel(l); }, k);
      });
      c.scrollTop = top;
    }, function () { wait.textContent = 'Não foi possível abrir o mercado. Confira se as regras novas estão no Firebase.'; });
  }
  function sellView(c) {
    var P = G.pets;
    if (selling && P.byU(selling)) {
      var p = P.byU(selling), a = el('div', 'card gold', null, c);
      el('h3', null, 'Vender ' + P.species[p.id].name + P.stars(p.st) + ' (nível ' + P.lv(p) + ')', a);
      var input = el('input', null, null, a);
      input.type = 'number'; input.inputMode = 'numeric'; input.min = 50; input.max = 1000000; input.placeholder = 'Preço em ouro';
      var r = el('div', 'row', null, a);
      btn('Anunciar', function () { this.disabled = true; publish(p.u, input.value); var b = this; setTimeout(function () { b.disabled = false; }, 1500); }, r).classList.add('buy');
      btn('Cancelar', function () { selling = null; redrawMarket(); }, r);
      return;
    }
    el('p', 'hint', 'Escolha um pet que não está no squad.', c);
    var grid = el('div', 'grid petlist', null, c), n = 0;
    P.list().forEach(function (p) {
      if (P.inSquad(p.u) || P.list().length <= 1) return;
      n++;
      var k = G.petCard(grid, p.id, p.st);
      el('p', 'hint', 'Nível ' + P.lv(p), k);
      if (P.species[p.id].adm) el('p', 'hint', 'Exclusivo: não pode ser vendido', k);
      else btn('Vender', function () { selling = p.u; redrawMarket(); }, k);
    });
    if (!n) el('div', 'card', 'Todos os seus pets estão no squad. Consiga mais um para vender.', c);
  }

  G.rooms = { others: others, safePets: safePets, code: function () { return room; }, leave: leave };
  G.market = { sell: function (u) { view = 'vender'; selling = u; G.ui.openPanel('mercado'); }, _: { publish: publish, buy: buy, cancel: cancel, collect: collect } };
  G.social = {
    init: function () {
      G.ui.addPanel('sala', '🏠 Sala', roomPanel);
      G.ui.addPanel('mercado', '🛒 Mercado', marketPanel);
    }
  };
})();
