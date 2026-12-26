/* gifts.js: presentes enviados pelo painel de ADM (o Firebase só aceita de quem tem o código) */
(function () {
  'use strict';

  var G = window.G;
  var ouvindo = false, fila = {}, para = 'eu', tipo = 'gold', qual = '', qtd = '';
  var VALIDADE = 30 * 86400000;

  function el(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function db(p) { return G.cloud.db.ref(p); }
  function inteiro(v, min, max, padrao) { v = Math.floor(Number(v)); return v >= min ? Math.min(v, max) : padrao; }

  /* aplica um presente; devolve o texto, ou null se não deu agora (mochila cheia) */
  function aplicar(g) {
    var s = G.state, id = String(g.id || ''), n;
    if (g.type === 'gold') { n = inteiro(g.n, 1, 1e8, 0); s.gold += n; return n + ' de ouro'; }
    if (g.type === 'xp') { n = inteiro(g.n, 1, 1e8, 0); G.prog.addXp(n); return n + ' de XP'; }
    if (g.type === 'level') { n = inteiro(g.n, 1, 99, 1); s.level = Math.min(G.data.progression.maxLevel, s.level + n); s.xp = 0; G.prog.recalcStats(); return n + ' nível(is)'; }
    if (g.type === 'item') {
      var it = G.data.progression.items[id];
      if (!it) return '';
      n = inteiro(g.n, 1, 999, 1); G.prog.addItem(id, n); return n + 'x ' + it.name;
    }
    if (g.type === 'pet') {
      var sp = G.pets.species[id];
      if (!sp) return '';
      var st = inteiro(g.n, 1, 3, 1);
      return G.pets.give(id, 0, st) ? 'o pet ' + sp.name + (st > 1 ? ' (' + st + ' estrelas)' : '') : null;
    }
    if (g.type === 'weapon' || g.type === 'armor') { var nome = G.gear.grant(g.type === 'armor' ? 'arm' : 'wpn', id, inteiro(g.n, 0, 10, 0)); return nome || ''; }
    if (g.type === 'class') { var c = G.classes.grant(id, inteiro(g.n, 1, 5, 1)); return c ? 'a classe ' + c : ''; }
    return '';
  }
  function receber(g) {
    var txt = aplicar(g);
    if (txt === null) return false;
    if (txt) { G.ui.toast('🎁 Presente recebido: ' + txt + '!'); G.sound.play('chest'); }
    G.save(); G.ui.refresh();
    return true;
  }

  function entregar() {
    var s = G.state, app = document.getElementById('app');
    if (!s || !app || app.classList.contains('creating')) return;
    Object.keys(fila).forEach(function (k) {
      var f = fila[k];
      s.flags = s.flags || {};
      if (f.todos && s.flags['gift_' + k]) { delete fila[k]; return; }
      if (!receber(f.g)) return;
      delete fila[k];
      if (f.todos) { s.flags['gift_' + k] = true; G.save(); } else db('gifts/to/' + G.cloud.user.uid + '/' + k).remove().catch(function () {});
    });
  }
  function ouvir() {
    if (ouvindo || !G.cloud.user || !G.state) return;
    ouvindo = true;
    db('gifts/to/' + G.cloud.user.uid).on('child_added', function (x) { fila[x.key] = { g: x.val() || {} }; }, function () {});
    db('gifts/all').on('child_added', function (x) {
      var g = x.val() || {};
      if (Date.now() - (Number(g.ts) || 0) < VALIDADE) fila[x.key] = { g: g, todos: true };
    }, function () {});
    setInterval(entregar, 2000);
  }

  /* ---------- aba de doação (só ADM) ---------- */
  function opcoes(t) {
    if (t === 'pet') return Object.keys(G.pets.species).map(function (id) { var p = G.pets.species[id]; return [id, (p.adm ? '★ Exclusivo · ' : p.rank + ' · ') + p.name]; });
    if (t === 'weapon' || t === 'armor') return G.gear.catalog(t === 'armor' ? 'arm' : 'wpn').map(function (x) { return [x.id, (x.adm ? '★ ADM · ' : '') + x.name]; });
    if (t === 'item') return Object.keys(G.data.progression.items).map(function (id) { return [id, G.data.progression.items[id].name]; });
    if (t === 'class') return G.classes.lista.map(function (c) { return [c[0], c[1]]; });
    return [];
  }
  var TIPOS = [['gold', 'Ouro', 'Quanto ouro?', '1000'], ['xp', 'XP', 'Quanto XP?', '1000'], ['level', 'Níveis', 'Quantos níveis?', '1'], ['pet', 'Pet', 'Estrelas (1 a 3)', '1'],
    ['weapon', 'Espada / arma', 'Melhoria (0 a 10)', '0'], ['armor', 'Armadura', 'Melhoria (0 a 10)', '0'], ['item', 'Poção / item', 'Quantidade', '5'], ['class', 'Classe', 'Estrelas (1 a 5)', '1']];

  function panel(c) {
    c.textContent = '';
    var card = el('div', 'card gold doar', null, c), logado = !!G.cloud.user;
    el('h3', null, '🎁 Doar', card);
    function campo(titulo, lista, valor, mudou) {
      var l = el('label', null, titulo, card), s = el('select', null, null, l);
      lista.forEach(function (o) { var op = el('option', null, o[1], s); op.value = o[0]; });
      if (lista.some(function (o) { return o[0] === valor; })) s.value = valor;
      s.onchange = function () { mudou(s.value); };
      return s;
    }
    var quem = [['eu', 'Para mim']];
    if (logado) quem.push(['todos', 'TODOS os jogadores']);
    var sQuem = campo('Para quem', quem, para, function (v) { para = v; });
    if (logado) {
      Promise.all([db('ranking').orderByChild('score').limitToLast(200).get(), db('presence').get()]).then(function (r) {
        var nomes = {}, on = r[1].val() || {};
        var rank = r[0].val() || {};
        Object.keys(rank).forEach(function (u) { nomes[u] = rank[u].name + ' · nível ' + rank[u].level; });
        Object.keys(on).forEach(function (u) { nomes[u] = '🟢 ' + on[u].name + (on[u].level ? ' · nível ' + on[u].level : ''); });
        Object.keys(nomes).sort(function (a, b) { return nomes[a].replace('🟢 ', '').localeCompare(nomes[b].replace('🟢 ', '')); }).forEach(function (u) {
          var op = el('option', null, nomes[u], sQuem); op.value = u;
        });
        sQuem.value = para;
      }).catch(function () {});
    }
    var info = TIPOS.filter(function (t) { return t[0] === tipo; })[0];
    campo('O que doar', TIPOS.map(function (t) { return [t[0], t[1]]; }), tipo, function (v) { tipo = v; qual = ''; qtd = ''; panel(c); });
    var lista = opcoes(tipo);
    if (lista.length) {
      if (!lista.some(function (o) { return o[0] === qual; })) qual = lista[0][0];
      campo('Qual', lista, qual, function (v) { qual = v; });
    }
    var l = el('label', null, info[2], card), num = el('input', null, null, l);
    num.type = 'number'; num.inputMode = 'numeric'; num.value = qtd || info[3];
    num.oninput = function () { qtd = num.value; };
    var aviso = el('p', 'status', logado ? '' : 'Entre com o Google para doar a outras pessoas.', card);
    var b = el('button', 'btn buy', 'Enviar presente', card);
    b.type = 'button';
    b.onclick = function () {
      var g = { type: tipo, id: lista.length ? qual : '', n: Math.floor(Number(num.value)) || 0, ts: Date.now() };
      if (para === 'eu') { aviso.textContent = receber(g) ? 'Entregue para você.' : 'Mochila de pets cheia.'; return; }
      var destino = para === 'todos' ? 'gifts/all' : 'gifts/to/' + para;
      if (para === 'todos' && !window.confirm('Enviar para TODOS os jogadores?')) return;
      b.disabled = true;
      db(destino).push(g).then(function () { aviso.textContent = 'Presente enviado! Chega quando a pessoa estiver no jogo.'; b.disabled = false; },
        function () { aviso.textContent = 'O Firebase recusou. Confira se as regras novas foram publicadas.'; b.disabled = false; });
    };
  }

  function mostrar() { if (G.state && G.state.admin) G.ui.addPanel('doar', '🎁 Doar', panel); }
  G.bus.on('map', function () { mostrar(); ouvir(); });
  G.cloud.onUser(function () { if (G.state && G.state.mapId) setTimeout(ouvir, 3000); });

  G.gifts = { mostrar: mostrar, aplicar: aplicar };
})();
