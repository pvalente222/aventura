/* classes.js: classes do herói, conquistadas por sorteio */
(function () {
  'use strict';

  var G = window.G;
  var PRECO = 2500, GARANTIA = 20, MAX = 5, VOLTA = 1000;
  var RAR = [['Comum', '#9aa0b4', 55], ['Rara', '#4aa8ff', 30], ['Épica', '#c06bff', 12], ['Lendária', '#ffb43a', 3]];
  /* bônus: atk, def, hp, mp em %; crit, vel, ouro e recarga em % diretos */
  var LISTA = [
    ['aventureiro', 'Aventureiro', 0, { atk: 5, hp: 5 }],
    ['guerreiro', 'Guerreiro', 0, { atk: 10, hp: 10 }],
    ['guardiao', 'Guardião', 0, { def: 18, hp: 12 }],
    ['cacador', 'Caçador', 0, { vel: 8, crit: 5 }],
    ['mago', 'Mago', 1, { mp: 40, atk: 12, recarga: 12 }],
    ['ladino', 'Ladino', 1, { crit: 9, ouro: 20, vel: 6 }],
    ['clerigo', 'Clérigo', 1, { hp: 22, mp: 25, def: 10 }],
    ['paladino', 'Paladino', 2, { hp: 28, def: 28, atk: 12 }],
    ['berserker', 'Berserker', 2, { atk: 32, crit: 8, vel: 6 }],
    ['arquimago', 'Arquimago', 3, { atk: 30, mp: 70, recarga: 28 }],
    ['cavaleiro', 'Cavaleiro da Aurora', 3, { atk: 30, hp: 35, def: 30, crit: 10, vel: 8 }]
  ];
  var NOMES = { atk: 'ataque', def: 'defesa', hp: 'HP', mp: 'MP', crit: 'crítico', vel: 'velocidade', ouro: 'ouro', recarga: 'recarga dos poderes' };
  var aviso = '';

  function achar(id) { return LISTA.filter(function (c) { return c[0] === id; })[0]; }
  function dados() {
    var s = G.state;
    if (!s.cls || !s.cls.own) s.cls = { own: { aventureiro: 1 }, cur: 'aventureiro', n: 0, gratis: true };
    return s.cls;
  }
  /* cada estrela repetida soma 15% ao bônus */
  function bonus(c, estrelas) {
    var o = {};
    Object.keys(c[3]).forEach(function (k) { o[k] = Math.round(c[3][k] * (1 + 0.15 * ((estrelas || 1) - 1))); });
    return o;
  }
  function texto(b) { return Object.keys(b).map(function (k) { return (k === 'recarga' ? '−' : '+') + b[k] + '% ' + NOMES[k]; }).join(' · '); }

  function apply(s) {
    var d = dados(), c = achar(d.cur) || LISTA[0], b = bonus(c, d.own[c[0]]);
    s.atk = Math.round(s.atk * (1 + (b.atk || 0) / 100));
    s.def = Math.round(s.def * (1 + (b.def || 0) / 100));
    s.maxHp = Math.round(s.maxHp * (1 + (b.hp || 0) / 100));
    s.maxMp = Math.round(s.maxMp * (1 + (b.mp || 0) / 100));
    s.crit += (b.crit || 0) / 100;
    s.speed += (b.vel || 0) / 100;
    s.luck += (b.ouro || 0) / 100;
    s.cdr = Math.min(0.5, (b.recarga || 0) / 100);
  }

  function raridade() {
    var d = dados(), r = Math.random() * 100, i = 0;
    while (i < 3 && r >= RAR[i][2]) { r -= RAR[i][2]; i++; }
    if (d.n + 1 >= GARANTIA && i < 2) i = 2;
    return i;
  }
  function sortear() {
    var d = dados(), s = G.state;
    if (!d.gratis && s.gold < PRECO) return null;
    if (d.gratis) d.gratis = false; else s.gold -= PRECO;
    var t = raridade(), pool = LISTA.filter(function (c) { return c[2] === t && c[0] !== 'aventureiro'; });
    var c = pool[Math.floor(Math.random() * pool.length)], id = c[0], tem = d.own[id] || 0;
    d.n = t >= 2 ? 0 : d.n + 1;
    if (tem >= MAX) { s.gold += VOLTA; aviso = c[1] + ' já está no máximo: você recebeu ' + VOLTA + ' de ouro.'; }
    else {
      d.own[id] = tem + 1;
      aviso = (tem ? c[1] + ' subiu para ' + (tem + 1) + ' estrelas!' : 'Nova classe ' + RAR[t][0].toLowerCase() + ': ' + c[1] + '!');
    }
    G.sound.play(t >= 2 ? 'level' : 'chest');
    G.prog.recalcStats(); G.save();
    return { id: id, raridade: t };
  }
  function usar(id) {
    var d = dados();
    if (!d.own[id]) return false;
    d.cur = id; G.sound.play('open');
    G.prog.recalcStats(); G.save();
    return true;
  }

  function el(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function btn(text, fn, parent) { var b = el('button', 'btn', text, parent); b.type = 'button'; b.onclick = fn; return b; }
  function selo(t, parent) { el('span', 'rank', RAR[t][0], parent).style.background = RAR[t][1]; }

  function panel(c) {
    var d = dados(), atual = achar(d.cur) || LISTA[0];
    c.textContent = '';
    var top = el('div', 'card gold', null, c);
    el('h3', null, '✨ Sorteio de classe · sua classe: ' + atual[1], top);
    el('p', null, RAR.map(function (r) { return r[0] + ' ' + r[2] + '%'; }).join(' · ') + ' · Épica ou melhor garantida em ' + (GARANTIA - d.n) + ' sorteios.', top);
    if (aviso) el('p', 'status', aviso, top);
    btn(d.gratis ? 'Sortear de graça' : 'Sortear por ' + PRECO + ' 🪙 (você tem ' + G.state.gold + ')', function () { sortear(); panel(c); }, top).disabled = !d.gratis && G.state.gold < PRECO;
    LISTA.forEach(function (x) {
      var n = d.own[x[0]] || 0, card = el('div', 'card' + (d.cur === x[0] ? ' on gear' : ''), null, c);
      el('h3', null, (n ? '' : '🔒 ') + x[1] + (n > 1 ? ' ' + '★'.repeat(n) : ''), card);
      selo(x[2], card);
      el('p', null, texto(bonus(x, n)), card);
      if (n && d.cur !== x[0]) btn('Usar', function () { usar(x[0]); aviso = ''; panel(c); }, card);
      if (d.cur === x[0]) el('p', 'hint', 'Em uso', card);
    });
  }

  function grant(id, estrelas) {
    var c = achar(id), d = dados();
    if (!c) return '';
    d.own[id] = Math.max(d.own[id] || 0, Math.min(MAX, estrelas));
    G.prog.recalcStats(); G.save();
    return c[1];
  }

  G.classes = { grant: grant, panel: panel, apply: apply, sortear: sortear, usar: usar, lista: LISTA };
})();
