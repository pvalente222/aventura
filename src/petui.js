/* petui.js: tela dos pets (mochila, evolução e coleção) */
(function () {
  'use strict';
  var G = window.G;
  var tab = 'meus', armed = '';

  function el(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function btn(text, fn, parent, off) { var b = el('button', 'btn', text, parent); b.type = 'button'; b.disabled = !!off; b.onclick = fn; return b; }
  /* troca o ícone do cartão pelo desenho 3D do pet */
  G.petPicture = function (box, id, st) {
    var src = G.render.portrait(id, st || 1);
    if (!src) return;
    box.textContent = '';
    var img = el('img', 'petpic', null, box);
    img.src = src; img.alt = G.pets.species[id].name;
  };
  function card(grid, id, st, cls) {
    var P = G.pets, sp = P.species[id];
    var c = el('div', 'card product pet' + (cls || ''), null, grid);
    c.style.borderColor = P.color[sp.rank];
    G.petPicture(el('div', 'big-emoji', sp.emoji, c), id, st);
    el('h3', null, sp.name + P.stars(st), c);
    el('span', 'rank', 'Rank ' + sp.rank, c).style.background = P.color[sp.rank];
    return c;
  }
  function role(sp) { return (sp.ranged ? 'Ataca de longe' : 'Ataca de perto') + (sp.heal ? ' · cura' : '') + (sp.mana ? ' · dá MP' : ''); }
  G.petCard = card;
  G.petRole = role;

  function mine(c, redraw) {
    var P = G.pets;
    var list = P.list().slice().sort(function (a, b) {
      return (P.inSquad(b.u) - P.inSquad(a.u)) || P.ranks.indexOf(P.species[b.id].rank) - P.ranks.indexOf(P.species[a.id].rank) || (a.id < b.id ? -1 : a.id > b.id ? 1 : b.st - a.st || b.xp - a.xp);
    });
    el('p', 'hint', 'Para evoluir: junte cópias do mesmo pet, suba o nível dele e pague em ouro. Cópias fora do squad são usadas.', c);
    var grid = el('div', 'grid petlist', null, c);
    list.forEach(function (p) {
      var sp = P.species[p.id], on = P.inSquad(p.u);
      var k = card(grid, p.id, p.st, on ? ' on' : '');
      el('p', 'hint', 'Nível ' + P.lv(p) + ' · força ' + Math.round(P.power(p) * 100), k);
      el('p', null, role(sp), k);
      btn(on ? 'Tirar do squad' : 'Usar', function () { P.toggle(p.u); redraw(); }, k, on ? G.state.squad.length === 1 : G.state.squad.length >= P.max);
      var e = P.evoInfo(p.u);
      if (e) {
        el('p', 'hint', 'Evoluir: cópias ' + Math.min(e.have, e.need) + '/' + e.need + ' · nível ' + e.level + ' · ' + e.cost + ' 🪙', k);
        btn('✨ Evoluir', function () { if (P.evolve(p.u)) redraw(); }, k, !e.ok).classList.add('buy');
      } else el('p', 'hint', 'Evolução máxima', k);
      if (!on && P.list().length > 1) {
        btn('Vender no mercado', function () { G.market.sell(p.u); }, k);
        btn(armed === p.u ? 'Toque de novo para soltar' : 'Soltar por ouro', function () {
          if (armed !== p.u) { armed = p.u; redraw(); return; }
          armed = '';
          var g = P.release(p.u);
          if (g) G.ui.toast('+' + g + ' de ouro');
          redraw();
        }, k);
      }
    });
  }
  function album(c) {
    var P = G.pets, grid = el('div', 'grid petlist', null, c);
    Object.keys(P.species).sort(function (a, b) { return P.ranks.indexOf(P.species[a].rank) - P.ranks.indexOf(P.species[b].rank); }).forEach(function (id) {
      var sp = P.species[id], n = P.count(id), seen = G.state.petsOwned.indexOf(id) >= 0;
      if (sp.adm && !seen) return;
      var k = card(grid, id, 1, seen ? '' : ' locked');
      el('p', null, sp.desc, k);
      el('p', 'hint', n ? 'Você tem ' + n : sp.price ? 'Vende na loja' : '🔒 ' + (sp.how || (sp.rank.charAt(0) === 'S' ? 'Baú lendário ou mercado' : 'Baús, ovo ou mercado')), k);
    });
  }
  G.petPanel = function (c) {
    var P = G.pets, top = c.scrollTop;
    c.textContent = '';
    function redraw() { G.petPanel(c); }
    P.list();
    var all = Object.keys(P.species).filter(function (id) { return !P.species[id].adm; }).length, seen = G.state.petsOwned.filter(function (id) { return !(P.species[id] || {}).adm; }).length;
    var head = el('div', 'card gold', null, c);
    el('h3', null, '🐾 Coleção: ' + seen + ' de ' + all + ' · Mochila: ' + P.list().length + '/' + P.box, head);
    el('i', null, null, el('div', 'prog', null, head)).style.width = (seen / all * 100) + '%';
    el('p', null, 'Squad: ' + G.state.squad.length + '/' + P.max + '.', head);
    var row = el('div', 'row', null, head);
    [['meus', 'Meus pets'], ['album', 'Álbum']].forEach(function (t) { var b = btn(t[1], function () { tab = t[0]; redraw(); }, row); if (tab === t[0]) b.classList.add('buy'); });
    btn('🛒 Mercado', function () { G.ui.openPanel('mercado'); }, row);
    if (tab === 'album') album(c); else mine(c, redraw);
    c.scrollTop = top;
  };
})();
