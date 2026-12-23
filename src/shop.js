(function () {
  'use strict';
  var G = window.G = window.G || {};

  var PASSES = [
    { id: 'xp2', name: 'XP em Dobro', emoji: '⚡', desc: 'Todo XP recebido vale o dobro.', price: 'R$ 9,90 (simulado)' },
    { id: 'gold2', name: 'Ouro em Dobro', emoji: '💰', desc: 'Monstros deixam o dobro de ouro.', price: 'R$ 9,90 (simulado)' },
    { id: 'vip', name: 'VIP', emoji: '👑', desc: 'Nome dourado no chat e +10% de HP máximo.', price: 'R$ 14,90 (simulado)' },
    { id: 'pet', name: 'Treinador de Pets', emoji: '🐾', desc: 'Seu pet causa +50% de dano e você ganha +10% de ataque.', price: 'R$ 7,90 (simulado)' }
  ];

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
    NATAL2026: { gold: 250, xp: 100, items: { potion: 5 }, pass: 'pet' }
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

  function has(id) {
    var s = G.state;
    return !!(s && s.passes && s.passes.indexOf(id) >= 0);
  }

  function addPass(id) {
    if (!G.state.passes) G.state.passes = [];
    G.state.passes.push(id);
    if (G.prog && G.prog.recalcStats) G.prog.recalcStats();
  }

  // Entrega uma recompensa e devolve o texto do que foi dado.
  function grant(r) {
    var parts = [];
    // O passe entra antes, para o recálculo de atributos já valer.
    if (r.pass) {
      var p = find(PASSES, r.pass);
      if (!has(r.pass)) {
        addPass(r.pass);
        parts.push('Game Pass ' + p.name);
      } else {
        G.state.gold += 100;
        parts.push('100 de ouro extra (você já tinha o ' + p.name + ')');
      }
    }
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
  function xpMult() { return (has('xp2') ? 2 : 1) * buff('xp'); }
  function goldMult() { return (has('gold2') ? 2 : 1) * buff('gold'); }

  // Compra SIMULADA: nenhum dinheiro e nenhum dado de pagamento.
  function buy(id) {
    var p = find(PASSES, id);
    if (!p || !G.state || has(id)) return false;
    addPass(id);
    commit();
    emit('toast', p.emoji + ' ' + p.name + ' ativado! (compra simulada, nada foi cobrado)');
    return true;
  }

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

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function button(label, disabled, onClick) {
    var b = el('button', 'btn', label);
    b.type = 'button';
    b.disabled = disabled;
    b.addEventListener('click', onClick);
    return b;
  }

  function row(parent, title, desc, btn) {
    var r = el('div', 'row');
    r.style.cssText = 'display:flex;gap:8px;align-items:center;justify-content:space-between;margin:6px 0';
    var info = el('div');
    info.appendChild(el('strong', null, title));
    info.appendChild(el('div', null, desc));
    r.appendChild(info);
    r.appendChild(btn);
    parent.appendChild(r);
  }

  function card(parent, title) {
    var c = el('div', 'card');
    c.appendChild(el('h3', null, title));
    parent.appendChild(c);
    return c;
  }

  function render(container, message) {
    if (!container) return;
    container.textContent = '';
    if (!G.state) {
      container.appendChild(el('p', null, 'Comece um jogo para abrir a loja.'));
      return;
    }
    var status = el('p', null, message || '');
    status.setAttribute('role', 'status');
    container.appendChild(status);
    container.appendChild(el('p', null, '🪙 Seu ouro: ' + G.state.gold));

    var daily = card(container, '🎁 Recompensa diária');
    var st = dailyStatus();
    row(daily, 'Dia ' + (st.next + 1) + ' de ' + DAILY.length,
      st.claimed ? 'Já recebida. Volte amanhã.' : 'Entre todos os dias para prêmios melhores.',
      button(st.claimed ? 'Recebida' : 'Receber', st.claimed, function () {
        render(container, dailyReward().msg);
      }));

    var codes = card(container, '🔑 Código');
    var form = el('div', 'row');
    var input = el('input');
    input.type = 'text';
    input.maxLength = 40;
    input.placeholder = 'Digite o código';
    input.setAttribute('aria-label', 'Código de recompensa');
    input.autocomplete = 'off';
    function send() {
      var v = input.value;
      if (/^\s*adm-/i.test(v)) { G.admin.unlock(v).then(function (m) { render(container, m); }); return; }
      render(container, redeem(v).msg);
    }
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') send(); });
    form.appendChild(input);
    form.appendChild(button('Resgatar', false, send));
    codes.appendChild(form);

    var shop = card(container, '🧪 Itens (pagos com ouro do jogo)');
    ITEMS.forEach(function (it) {
      var info = itemInfo(it.id);
      var owned = (G.state.inventory && G.state.inventory[it.id]) || 0;
      row(shop, info.emoji + ' ' + info.name + ' (você tem ' + owned + ')', info.desc || '',
        button(it.price + ' 🪙', G.state.gold < it.price, function () {
          buyItem(it.id);
          render(container);
        }));
    });

    var passes = card(container, '🎫 Game Passes');
    passes.appendChild(el('p', null,
      'COMPRA SIMULADA: os preços são de brincadeira. Nenhum dinheiro real é cobrado e nenhum dado de cartão é pedido.'));
    PASSES.forEach(function (p) {
      var owned = has(p.id);
      var armed = false;
      var b = button(owned ? 'Ativo ✔' : p.price, owned, function () {
        // Confirmação em dois toques (sem confirm()).
        if (!armed) {
          armed = true;
          b.textContent = 'Confirmar (grátis)';
          return;
        }
        buy(p.id);
        render(container, p.name + ' ativado. Nada foi cobrado.');
      });
      row(passes, p.emoji + ' ' + p.name, p.desc, b);
    });
  }

  G.shop = {
    init: function () {
      if (G.state && !G.state.passes) G.state.passes = [];
    },
    passes: PASSES,
    items: ITEMS,
    has: has,
    buy: buy,
    redeem: redeem,
    xpMult: xpMult,
    goldMult: goldMult,
    buyItem: buyItem,
    dailyReward: dailyReward,
    render: render
  };
})();
