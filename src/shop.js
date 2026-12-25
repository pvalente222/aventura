(function () {
  'use strict';
  var G = window.G = window.G || {};

  // Preços em ouro. Cristal, brasa e escama não são vendidos: precisam ser conquistados.
  var ITEMS = [
    { id: 'potion', price: 25 },
    { id: 'ether', price: 35 },
    { id: 'herb', price: 40 },
    { id: 'superpotion', price: 90 },
    { id: 'pocao_ouro', price: 300 },
    { id: 'pocao_xp', price: 300 }
  ];

  var CODES = {
    BEMVINDO: { gold: 100, items: { potion: 3, ether: 1 } },
    AVENTURA: { gold: 150, xp: 60, items: { herb: 2 } },
    DRAGAO: { gold: 200, items: { ember: 2, ether: 3 } },
    NATAL2026: { gold: 250, xp: 100, items: { potion: 5, elixir: 1 } }
  };

  // Recompensa diária: ciclo de 7 dias seguidos; pular um dia recomeça do 1º.
  var DAILY = [
    { gold: 30 },
    { gold: 40, items: { potion: 1 } },
    { gold: 50, items: { ether: 1 } },
    { gold: 60, xp: 40 },
    { gold: 70, items: { potion: 2 } },
    { gold: 80, items: { ether: 2 } },
    { gold: 150, xp: 100, items: { potion: 3 } }
  ];

  function find(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function itemInfo(id) {
    var items = G.data && G.data.progression && G.data.progression.items;
    return (items && items[id]) || { name: id, emoji: '🎁', desc: '' };
  }

  function emit(ev, payload) { if (G.bus) G.bus.emit(ev, payload); }

  function commit() {
    if (G.save) G.save();
    emit('stats');
    if (G.ui && G.ui.refresh) G.ui.refresh();
  }

  // Entrega uma recompensa e devolve o texto do que foi dado.
  function grant(r) {
    var parts = [];
    if (r.gold) {
      G.state.gold += r.gold;
      parts.push(r.gold + ' de ouro');
    }
    Object.keys(r.items || {}).forEach(function (id) {
      G.prog.addItem(id, r.items[id]);
      parts.push(r.items[id] + 'x ' + itemInfo(id).name);
    });
    // XP por último: os itens recebidos podem liberar a subida de nível.
    if (r.xp) {
      var total = r.xp * xpMult();
      G.prog.addXp(r.xp); // addXp já aplica o multiplicador
      parts.push(total + ' de XP');
    }
    return parts.join(', ');
  }

  function buff(k) { return G.state && G.state.buffs && G.state.buffs[k] > 0 ? 2 : 1; }
  function xpMult() { return buff('xp'); }
  function goldMult() { return buff('gold'); }

  function redeem(code) {
    if (!G.state) return { ok: false, msg: 'Comece um jogo para usar códigos.' };
    var key = String(code == null ? '' : code).trim().toUpperCase();
    if (!key) return { ok: false, msg: 'Digite um código.' };
    if (!Object.prototype.hasOwnProperty.call(CODES, key)) return { ok: false, msg: 'Código inválido.' };
    if (!G.state.codes) G.state.codes = [];
    if (G.state.codes.indexOf(key) >= 0) return { ok: false, msg: 'Você já usou esse código.' };
    G.state.codes.push(key); // marca antes de entregar, para não repetir
    var msg = 'Código ' + key + ' resgatado: ' + grant(CODES[key]) + '.';
    commit();
    return { ok: true, msg: msg };
  }

  function buyItem(itemId) {
    var it = find(ITEMS, itemId);
    if (!it || !G.state) return false;
    if (G.state.gold < it.price) {
      emit('toast', 'Ouro insuficiente.');
      return false;
    }
    G.state.gold -= it.price;
    G.prog.addItem(it.id, 1);
    commit();
    emit('toast', 'Você comprou: ' + itemInfo(it.id).name + '.');
    return true;
  }

  // Número do dia no calendário local (imune a horário de verão).
  function today() {
    var d = new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }

  function dailyStatus() {
    var saved = (G.state && G.state.flags && G.state.flags.daily) || null;
    var now = today();
    // "<=" impede novo resgate se o relógio for atrasado.
    var claimed = !!saved && now <= saved.day;
    var streak = saved && (claimed || now - saved.day === 1) ? saved.streak : 0;
    return { claimed: claimed, streak: streak, next: (claimed ? streak - 1 : streak) % DAILY.length };
  }

  function dailyReward() {
    if (!G.state) return { ok: false, msg: 'Comece um jogo para receber a recompensa.' };
    var st = dailyStatus();
    if (st.claimed) return { ok: false, msg: 'Você já recebeu hoje. Volte amanhã!' };
    if (!G.state.flags) G.state.flags = {};
    G.state.flags.daily = { day: today(), streak: st.streak + 1 };
    var msg = 'Recompensa do dia ' + (st.next + 1) + ': ' + grant(DAILY[st.next]) + '.';
    commit();
    return { ok: true, msg: msg };
  }

  /* ---------- tela da loja ---------- */
  function el(tag, cls, text, parent) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function button(label, disabled, onClick, parent) {
    var b = el('button', 'btn', label, parent);
    b.type = 'button';
    b.disabled = disabled;
    b.addEventListener('click', onClick);
    return b;
  }
  var TABS = [['itens', '🧪', 'Poções'], ['pets', '🐾', 'Pets'], ['equip', '🗡️', 'Armas'], ['ovo', '🥚', 'Ovo'], ['premios', '🎁', 'Prêmios']];
  var tab = 'itens';

  function price(n) { return n + ' 🪙'; }
  /* cartão de produto: desenho grande, nome, descrição e botão de compra */
  function product(grid, icon, name, desc, label, off, buyFn, extra) {
    var c = el('div', 'card product', null, grid);
    el('div', 'big-emoji', icon, c);
    el('h3', null, name, c);
    if (extra) { var r = el('span', 'rank', extra[0], c); r.style.background = extra[1]; }
    el('p', null, desc, c);
    var b = button(label, off, buyFn, c);
    b.classList.add('buy');
    return c;
  }

  var TAB = {
    itens: function (body, redraw) {
      var grid = el('div', 'grid shopgrid', null, body);
      ITEMS.forEach(function (it) {
        var info = itemInfo(it.id), owned = G.state.inventory[it.id] || 0;
        product(grid, info.emoji, info.name, info.desc + ' Na mochila: ' + owned + '.', price(it.price), G.state.gold < it.price, function () { buyItem(it.id); G.sound.play('coin'); redraw(); });
      });
    },
    pets: function (body, redraw) {
      el('p', 'hint', 'Pets de rank S, SS e SSS só saem do Baú lendário.', body);
      var grid = el('div', 'grid shopgrid', null, body), P = G.pets;
      Object.keys(P.species).forEach(function (id) {
        var p = P.species[id];
        if (!p.price) return;
        var mine = P.count(id);
        var card = product(grid, p.emoji, p.name, p.desc + (mine ? ' Você tem ' + mine + '.' : ''), price(p.price), G.state.gold < p.price, function () {
          if (P.adopt(id)) emit('toast', 'Você adotou ' + p.name + '!');
          redraw();
        }, ['Rank ' + p.rank, P.color[p.rank]]);
        G.petPicture(card.firstChild, id, 1);
      });
    },
    equip: function (body) { G.gear.gearPanel(el('div', null, null, body)); },
    ovo: function (body, redraw, say) {
      var c = el('div', 'card gold ovo', null, body);
      el('div', 'egg', '🥚', c);
      el('h3', null, 'Ovo místico', c);
      el('p', null, 'Choca um pet ao acaso. Repetidos servem para evoluir.', c);
      var row = el('div', 'row center', null, c), odds = G.pets.eggOdds;
      Object.keys(odds).forEach(function (k) { el('span', 'rank', k + ' ' + odds[k] + '%', row).style.background = G.pets.color[k]; });
      button('Chocar por ' + price(1500), G.state.gold < 1500, function () { var m = G.pets.egg(); redraw(); if (m) say(m); }, c).classList.add('buy');
    },
    premios: function (body, redraw, say) {
      var st = dailyStatus();
      var daily = el('div', 'card', null, body);
      el('h3', null, '🎁 Presente diário', daily);
      var days = el('div', 'days', null, daily);
      DAILY.forEach(function (d, i) {
        var done = st.claimed ? i <= st.next : i < st.next;
        el('span', (done ? 'done' : '') + (!st.claimed && i === st.next ? ' now' : ''), done ? '✔' : String(i + 1), days);
      });
      button(st.claimed ? 'Volte amanhã' : 'Receber presente', st.claimed, function () { var m = dailyReward().msg; redraw(); say(m); }, daily).classList.add('buy');

      var codes = el('div', 'card', null, body);
      el('h3', null, '🔑 Tem um código?', codes);
      var form = el('div', 'row', null, codes), input = el('input', null, null, form);
      input.type = 'text';
      input.maxLength = 40;
      input.placeholder = 'Digite o código';
      input.setAttribute('aria-label', 'Código de recompensa');
      input.autocomplete = 'off';
      function send() {
        var v = input.value;
        var r = redeem(v);
        if (r.ok || !/^\s*[a-z-]{8,}\s*$/i.test(v)) { redraw(); say(r.msg); return; }
        /* não é código de presente: confere se é o código de ADM (só a impressão digital fica no jogo) */
        G.admin.unlock(v).then(function (m) { redraw(); say(/^Código inválido/.test(m) ? r.msg : m); });
      }
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') send(); });
      button('Resgatar', false, send, form);
    }
  };

  function render(container) {
    if (!container || !G.state) return;
    var top = container.scrollTop;
    container.textContent = '';
    var bar = el('div', 'shopbar', null, container);
    el('div', 'wallet', '🪙 ' + G.state.gold, bar);
    var tabs = el('div', 'tabs', null, bar);
    TABS.forEach(function (t) {
      var b = button('', false, function () { tab = t[0]; container.scrollTop = 0; render(container); }, tabs);
      b.className = 'tab' + (tab === t[0] ? ' on' : '');
      el('span', null, t[1], b);
      el('small', null, t[2], b);
    });
    var status = el('p', 'status', '', container);
    status.setAttribute('role', 'status');
    TAB[tab](el('div', null, null, container), function () { render(container); }, function (m) { container.querySelector('.status').textContent = m; });
    container.scrollTop = top;
  }

  G.shop = {
    items: ITEMS,
    redeem: redeem,
    xpMult: xpMult,
    goldMult: goldMult,
    buyItem: buyItem,
    dailyReward: dailyReward,
    render: render,
    open: function (t) { tab = t; G.ui.openPanel('loja'); }
  };
})();
