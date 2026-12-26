/* gear.js: atributos por nível, armas e armaduras com melhorias */
(function () {
  'use strict';
  var G = window.G, POINTS = 3, MAX_ATTR = 60, MAX_PLUS = 10;

  var ATTR = [
    ['forca', '💪', 'Força', '+2 de ataque'], ['vida', '💚', 'Vitalidade', '+12 de HP'], ['defesa', '🛡️', 'Resistência', '+1 de defesa'],
    ['energia', '🔷', 'Energia', '+5 de MP'], ['agilidade', '💨', 'Agilidade', '+1,5% de velocidade'], ['sorte', '🍀', 'Sorte', '+1,5% de golpe crítico e +2% de ouro']
  ];
  function w(id, name, atk, level, price, kind, color, crit, boss, desc) { return { id: id, name: name, atk: atk, level: level, price: price, kind: kind, color: color, crit: crit || 0, boss: boss, desc: desc }; }
  var WEAPONS = [
    w('madeira', 'Espada de Treino', 0, 1, 0, 'espada', '#c9975a', 0, null, 'Simples, mas é sua.'),
    w('ferro', 'Espada de Ferro', 7, 3, 150, 'espada', '#dfe8f5', 0, null, 'Forjada por Bruna.'),
    w('machado', 'Machado do Lenhador', 13, 6, 400, 'machado', '#b8c4d8', 0.03, null, 'Pesado e certeiro.'),
    w('lanca', 'Lança da Maré', 19, 9, 900, 'lanca', '#6fe3ff', 0.05, null, 'Presente do mar.'),
    w('cristal', 'Lâmina de Cristal', 28, 12, 1800, 'espada', '#8fd8ff', 0.08, null, 'Corta como gelo.'),
    w('brasa', 'Espada em Brasa', 40, 15, 3000, 'espada', '#ff8a3c', 0.1, null, 'Nunca esfria.'),
    w('martelo', 'Martelo de Baruk', 16, 1, 0, 'martelo', '#9a97ad', 0.02, 'golem_pedra', 'Prêmio por libertar o Golem.'),
    w('gelo', 'Lança do Yeti', 33, 1, 0, 'lanca', '#dff6ff', 0.1, 'yeti', 'Prêmio por vencer o Yeti.'),
    w('presa', 'Presa de Ignar', 52, 1, 0, 'machado', '#ff5468', 0.12, 'dragao', 'Prêmio por libertar o dragão.'),
    w('aurora', 'Lâmina da Aurora', 75, 1, 0, 'espada', '#ffd95a', 0.18, 'rei_sombrio', 'A espada dos reis de Alvorim.'),
    w('coral', 'Tridente de Coral', 130, 32, 10000, 'lanca', '#ff7a8a', 0.12, null, 'Três pontas do fundo do mar.'),
    w('vidro', 'Cimitarra de Vidro', 260, 46, 25000, 'espada', '#9ff0ff', 0.16, null, 'Curva e afiadíssima.'),
    w('prisma', 'Machado Prisma', 480, 60, 55000, 'machado', '#d07aff', 0.18, null, 'Quebra a luz em cores.'),
    w('celeste', 'Martelo Celeste', 820, 74, 110000, 'martelo', '#fff3b0', 0.2, null, 'Pesa como um trovão.'),
    w('infinito', 'Lâmina das Mil Auroras', 1500, 86, 200000, 'espada', '#ff9ae0', 0.25, null, 'A arma de uma lenda.')
    ,
    admin(w('criador', 'Espada do Criador', 2600, 1, 0, 'espada', '#ff3ad0', 0.35, null, 'Forjada antes da primeira aurora.')),
    admin(w('juizo', 'Martelo do Juízo', 2400, 1, 0, 'martelo', '#3affe0', 0.3, null, 'Só os guardiões do mundo o erguem.'))
  ];
  function admin(x) { x.adm = true; return x; }
  function a(id, name, def, hp, level, price, color) { return { id: id, name: name, def: def, hp: hp, level: level, price: price, color: color }; }
  var ARMORS = [
    a('tecido', 'Roupa de Viagem', 0, 0, 1, 0, null), a('couro', 'Colete de Couro', 3, 20, 3, 120, '#a8692f'),
    a('ferro', 'Cota de Ferro', 7, 50, 7, 600, '#b8c0d4'), a('cristal', 'Armadura de Cristal', 12, 100, 12, 1600, '#6fd0ff'),
    a('brasa', 'Armadura de Brasa', 18, 170, 16, 3000, '#e8542c'), a('escama', 'Armadura de Escamas', 26, 260, 20, 4500, '#2fa86a'),
    a('coral', 'Couraça de Coral', 60, 800, 32, 9000, '#e8607a'), a('areia', 'Manto do Faraó', 120, 1800, 46, 22000, '#e3b64f'),
    a('celeste', 'Armadura Celeste', 260, 4200, 66, 80000, '#cfe4ff'), a('vazio', 'Armadura do Abismo', 520, 9500, 86, 180000, '#4a1a7a'),
    admin(a('divina', 'Armadura do Criador', 950, 18000, 1, 0, '#ffd700'))
  ];

  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return list[0]; }
  function bag() {
    var s = G.state;
    s.attr = s.attr || {};
    s.gear = s.gear || {};
    s.gear.owned = s.gear.owned || {};
    s.gear.arms = s.gear.arms || {};
    if (s.gear.owned.madeira == null) s.gear.owned.madeira = 0;
    if (s.gear.arms.tecido == null) s.gear.arms.tecido = 0;
    // armas de chefes já vencidos entram na coleção
    WEAPONS.forEach(function (x) { if (x.boss && s.flags['boss_' + x.boss] && s.gear.owned[x.id] == null) s.gear.owned[x.id] = 0; });
    return s.gear;
  }
  function spent() { var t = 0, at = G.state.attr || {}; ATTR.forEach(function (x) { t += at[x[0]] || 0; }); return t; }
  function free() { return Math.max(0, (G.state.level - 1) * POINTS - spent()); }
  function factor(plus) { return 1 + 0.12 * (plus || 0); }
  function wAtk(x, plus) { return Math.round(x.atk * factor(plus) + 2 * (plus || 0)); }
  function aDef(x, plus) { return Math.round(x.def * factor(plus) + (plus || 0)); }
  function aHp(x, plus) { return Math.round(x.hp * factor(plus) + 8 * (plus || 0)); }
  function upCost(x, plus) { return Math.round(Math.max(60, x.price * 0.05, x.atk * 4 || 0) * (plus + 1)); }

  /* somado aos atributos base em recalcStats */
  function apply(s) {
    var g = bag(), at = s.attr, wp = find(WEAPONS, g.weapon), ar = find(ARMORS, g.armor);
    s.atk += Math.round((wAtk(wp, g.owned[wp.id]) + 2 * (at.forca || 0)));
    s.def += aDef(ar, g.arms[ar.id]) + (at.defesa || 0);
    s.maxHp += aHp(ar, g.arms[ar.id]) + 12 * (at.vida || 0);
    s.maxMp += 5 * (at.energia || 0);
    s.speed = 1 + 0.015 * (at.agilidade || 0);
    s.crit = 0.03 + wp.crit + 0.015 * (at.sorte || 0);
    s.luck = 0.02 * (at.sorte || 0);
  }
  function changed() { G.prog.recalcStats(); G.save(); }
  function add(id) {
    var s = G.state;
    if ((s.attr[id] || 0) >= MAX_ATTR || free() < 1) return false;
    s.attr[id] = (s.attr[id] || 0) + 1;
    changed();
    return true;
  }
  function reset() {
    var s = G.state, cost = s.level * 50;
    if (!spent() || s.gold < cost) return false;
    s.gold -= cost; s.attr = {}; changed();
    return true;
  }
  function info(type) { var g = bag(); return type === 'arm' ? { list: ARMORS, own: g.arms, key: 'armor' } : { list: WEAPONS, own: g.owned, key: 'weapon' }; }
  function buy(type, id) {
    var t = info(type), x = find(t.list, id), s = G.state;
    if (t.own[x.id] != null || x.boss || x.adm || s.level < x.level || s.gold < x.price) return false;
    s.gold -= x.price; t.own[x.id] = 0; s.gear[t.key] = x.id;
    G.sound.play('chest'); changed();
    return true;
  }
  function equip(type, id) {
    var t = info(type);
    if (t.own[id] == null) return false;
    G.state.gear[t.key] = id; G.sound.play('open'); changed();
    return true;
  }
  function upgrade(type, id) {
    var t = info(type), x = find(t.list, id), s = G.state, plus = t.own[id];
    if (plus == null || plus >= MAX_PLUS || s.gold < upCost(x, plus)) return false;
    s.gold -= upCost(x, plus); t.own[id] = plus + 1;
    G.sound.play('level'); changed();
    return true;
  }
  /* aparência do herói com o equipamento atual */
  function look(o) {
    var g = G.state && G.state.gear;
    if (!g) return o;
    var wp = find(WEAPONS, g.weapon), ar = find(ARMORS, g.armor);
    o.wpn = { id: wp.id, kind: wp.kind, color: wp.color, glow: wp.level >= 12 || !!wp.boss };
    o.arm = ar.color; o.armor = ar.id;
    return o;
  }

  /* ---------- telas ---------- */
  function el(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function btn(text, fn, parent) { var b = el('button', 'btn', text, parent); b.type = 'button'; b.onclick = fn; return b; }

  function attrPanel(c) {
    var s = G.state;
    bag();
    c.textContent = '';
    var top = el('div', 'card gold', null, c);
    el('h3', null, '✨ Pontos para gastar: ' + free(), top);
    el('p', null, 'Você ganha ' + POINTS + ' pontos a cada nível.', top);
    el('p', 'stats', '⚔️ Ataque ' + s.atk + ' · 🛡️ Defesa ' + s.def + ' · 💚 HP ' + s.maxHp + ' · 🔷 MP ' + s.maxMp + ' · ⚡ Crítico ' + Math.round(s.crit * 100) + '%', top);
    ATTR.forEach(function (x) {
      var card = el('div', 'card attr', null, c), n = s.attr[x[0]] || 0;
      el('span', 'big-ico', x[1], card);
      var mid = el('div', 'mid', null, card);
      el('h3', null, x[2] + ' ' + n + '/' + MAX_ATTR, mid);
      el('p', null, x[3] + ' por ponto', mid);
      el('i', null, null, el('div', 'prog', null, mid)).style.width = (n / MAX_ATTR * 100) + '%';
      btn('+1', function () { if (add(x[0])) { G.sound.play('pet'); attrPanel(c); } }, card).disabled = !free() || n >= MAX_ATTR;
    });
    var r = btn('Redistribuir pontos (' + s.level * 50 + ' 🪙)', function () { if (reset()) attrPanel(c); }, top);
    r.disabled = !spent() || s.gold < s.level * 50;
  }

  function gearPanel(c) {
    var s = G.state, g = bag(), top = c.scrollTop;
    c.textContent = '';
    el('div', 'card gold', '🪙 ' + s.gold + ' · ⚔️ ' + s.atk + ' · 🛡️ ' + s.def + ' · 💚 ' + s.maxHp, c);
    [['weapon', '⚔️ Armas'], ['arm', '🛡️ Armaduras']].forEach(function (sec) {
      el('h2', null, sec[1], c);
      var t = info(sec[0]);
      t.list.forEach(function (x) {
        if (x.adm && t.own[x.id] == null) return; /* só aparece para quem ganhou pelo painel */
        var plus = t.own[x.id], has = plus != null, on = g[t.key] === x.id || (!g[t.key] && x === t.list[0]);
        var card = el('div', 'card gear' + (on ? ' on' : ''), null, c);
        el('h3', null, x.name + (has && plus ? ' +' + plus : '') + (on ? ' · em uso' : ''), card);
        el('p', null, sec[0] === 'arm' ? '🛡️ +' + aDef(x, plus) + ' defesa · 💚 +' + aHp(x, plus) + ' HP'
          : '⚔️ +' + wAtk(x, plus) + ' ataque' + (x.crit ? ' · ⚡ +' + Math.round(x.crit * 100) + '% crítico' : '') + (x.desc ? ' · ' + x.desc : ''), card);
        var row = el('div', 'row', null, card);
        if (!has) {
          if (x.boss) el('span', 'hint', '🔒 Vença: ' + G.data.monsters[x.boss].name, row);
          else btn(s.level < x.level ? '🔒 Nível ' + x.level : 'Comprar (' + x.price + ' 🪙)', function () { if (buy(sec[0], x.id)) gearPanel(c); }, row).disabled = s.level < x.level || s.gold < x.price;
        } else {
          if (!on) btn('Usar', function () { equip(sec[0], x.id); gearPanel(c); }, row);
          if (plus < MAX_PLUS && (x.atk || x.def)) btn('Melhorar +' + (plus + 1) + ' (' + upCost(x, plus) + ' 🪙)', function () { if (upgrade(sec[0], x.id)) gearPanel(c); }, row).disabled = s.gold < upCost(x, plus);
        }
      });
    });
    c.scrollTop = top;
  }

  function catalog(type) { return type === 'arm' ? ARMORS : WEAPONS; }
  /* presente do painel: entrega a peça já com a melhoria */
  function grant(type, id, plus) {
    var t = info(type), x = find(t.list, id);
    if (x.id !== id) return '';
    t.own[id] = Math.max(t.own[id] || 0, plus || 0); changed();
    return x.name;
  }
  G.bus.on('levelup', function () { G.bus.emit('toast', '✨ +' + POINTS + ' pontos! Abra Atributos no menu.'); });
  G.bus.on('boss', function (id) {
    WEAPONS.forEach(function (x) { if (x.boss === id) G.bus.emit('toast', '⚔️ Arma nova: ' + x.name + '! Abra Equipamento.'); });
    bag();
  });

  G.gear = { catalog: catalog, grant: grant, apply: apply, look: look, free: free, attrPanel: attrPanel, gearPanel: gearPanel, add: add, buy: buy, equip: equip, upgrade: upgrade, WEAPONS: WEAPONS, ARMORS: ARMORS };
})();
