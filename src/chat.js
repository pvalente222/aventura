/* chat.js (Agente 9) -> G.net (sala ao vivo) e G.chat (painel).
 * Tudo que chega da sala é não confiável: validado, limitado e exibido só com textContent.
 * Para os outros módulos:
 *  - G.net.on NÃO entrega o eco das próprias mensagens desta aba.
 *  - G.net.emit nunca rejeita: resolve {ok, code?} ('offline','rate','invalid','not_permitted',...).
 *    ok:true significa só "entregue à plataforma", não "o outro recebeu".
 *  - G.net.peers só tem quem já entrou no jogo (inclui você, com isMe:true).
 */
(function () {
  'use strict';
  var G = window.G = window.G || {};

  var TOPICS = ['chat', 'duel'];
  var MAX_TEXT = 200, MAX_JSON = 2000, MAX_LOG = 50, SEND_GAP = 1500;

  var room = null;
  var status = 'connecting';          // 'connecting' | 'on' | 'reconnecting' | 'off'
  var handlers = { chat: [], duel: [] };
  var peerFns = [];
  var sentTimes = [];                 // envios desta aba
  var received = new Map();           // "topico|peer" -> horários recebidos
  var lastPresence = '';
  var dropTimer = null;

  /* ---------- validação ---------- */
  function cleanText(v, max) {
    if (typeof v !== 'string') return '';
    var s = v.slice(0, max * 4)
      // controles e formatação invisível/bidirecional (mantém U+200D, usado em emojis)
      .replace(/[\u0000-\u001F\u007F-\u009F\u00AD\u200B\u200C\u200E\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/g, ' ')
      .replace(/([\u0300-\u036F]{2})[\u0300-\u036F]+/g, '$1')   // excesso de acentos empilhados
      .replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, max).join('').trim();
  }
  function num(v, min, max, def) {
    if (typeof v !== 'number' || !isFinite(v)) return def;
    return Math.min(max, Math.max(min, Math.floor(v)));
  }
  // Cópia segura de JSON simples: limita profundidade, chaves e tamanho de textos.
  function safeData(v, depth) {
    if (v === null || typeof v === 'boolean') return v;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (typeof v === 'string') return v.slice(0, MAX_TEXT);
    if (depth >= 4 || typeof v !== 'object') return null;
    if (Array.isArray(v)) return v.slice(0, 32).map(function (x) { return safeData(x, depth + 1); });
    var out = {};
    Object.keys(v).slice(0, 32).forEach(function (k) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
      out[k] = safeData(v[k], depth + 1);
    });
    return out;
  }
  function withinRate(list, max, windowMs) {
    var now = Date.now();
    while (list.length && now - list[0] > windowMs) list.shift();
    if (list.length >= max) return false;
    list.push(now);
    return true;
  }
  function call(fn, a, b) {
    try { fn(a, b); } catch (e) { console.error(e); }
  }

  /* ---------- presença e jogadores ---------- */
  function myPresence() {
    var s = G.state;
    if (!s) return { play: false };
    return {
      play: true,
      name: cleanText(s.name, 16) || 'Herói',
      level: num(s.level, 1, 30, 1),
      vip: Array.isArray(s.passes) && s.passes.indexOf('vip') >= 0,
      atk: num(s.atk, 1, 999, 1),
      def: num(s.def, 0, 999, 0),
      maxHp: num(s.maxHp, 1, 9999, 1),
      maxMp: num(s.maxMp, 0, 9999, 0)
    };
  }

  function readPeers() {
    var raw = [];
    try { raw = room ? room.peers() : []; } catch (e) { raw = []; }
    var list = [];
    for (var i = 0; i < raw.length && list.length < 100; i++) {
      var p = raw[i];
      if (!p || p.kind !== 'viewer') continue;
      if (p.sameTab) net.myId = p.peer;
      var d = p.presence || {};
      if (d.play !== true) continue;
      list.push({
        id: p.peer,
        name: cleanText(d.name, 16) || 'Herói',
        level: num(d.level, 1, 30, 1),
        vip: d.vip === true,
        atk: num(d.atk, 1, 999, 1),
        def: num(d.def, 0, 999, 0),
        maxHp: num(d.maxHp, 1, 9999, 1),
        maxMp: num(d.maxMp, 0, 9999, 0),
        isMe: !!p.sameTab
      });
    }
    return list;
  }

  function refreshPeers() {
    net.peers = status === 'on' ? readPeers() : [];
    peerFns.slice().forEach(function (fn) { call(fn, net.peers); });
    drawStatus();
    drawPeers();
  }

  function setStatus(s) {
    if (status === 'off') return;
    status = s;
    net.online = s === 'on';
    refreshPeers();
  }

  function onRoomError(err) {
    var code = err && (err.code || err.name);
    // erro de um tópico isolado não derruba a sala
    if (code === 'invalid_argument') return;
    setStatus('off');
  }

  /* ---------- G.net ---------- */
  var net = G.net = {
    ready: null,
    online: false,
    peers: [],
    myId: null,

    on: function (topic, fn) {
      if (!handlers[topic] || typeof fn !== 'function') return function () {};
      handlers[topic].push(fn);
      return function () {
        var i = handlers[topic].indexOf(fn);
        if (i >= 0) handlers[topic].splice(i, 1);
      };
    },

    emit: function (topic, data) {
      function fail(code) { return Promise.resolve({ ok: false, code: code }); }
      if (TOPICS.indexOf(topic) < 0) return fail('invalid');
      if (!room || status !== 'on') return fail('offline');
      var json;
      try { json = JSON.stringify(data); } catch (e) { return fail('invalid'); }
      if (typeof json !== 'string' || json.length > MAX_JSON) return fail('invalid');
      if (!withinRate(sentTimes, 12, 3000)) return fail('rate');
      try {
        return room.emit(topic, data).then(
          function () { return { ok: true }; },
          function (e) { return { ok: false, code: (e && e.code) || 'error' }; });
      } catch (e) { return fail('error'); }
    },

    onPeers: function (fn) {
      if (typeof fn !== 'function') return function () {};
      peerFns.push(fn);
      call(fn, net.peers);
      return function () {
        var i = peerFns.indexOf(fn);
        if (i >= 0) peerFns.splice(i, 1);
      };
    },

    update: function () {
      if (!room || status === 'off') return;
      var p = myPresence(), key = JSON.stringify(p);
      if (key === lastPresence) return;
      lastPresence = key;
      try {
        room.presence(p).catch(function () { lastPresence = ''; });
      } catch (e) { lastPresence = ''; }
    }
  };

  function deliver(topic, msg) {
    if (!msg || msg.sameTab || msg.kind !== 'viewer' || typeof msg.peer !== 'string') return;
    var d = msg.data;
    if (!d || typeof d !== 'object' || Array.isArray(d)) return;
    try { if (JSON.stringify(d).length > MAX_JSON) return; } catch (e) { return; }
    var key = topic + '|' + msg.peer, times = received.get(key);
    if (!times) {
      if (received.size > 500) received.clear();
      received.set(key, times = []);
    }
    if (!withinRate(times, topic === 'chat' ? 5 : 20, 5000)) return;
    var copy = safeData(d, 0);
    handlers[topic].slice().forEach(function (fn) { call(fn, copy, msg.peer); });
  }

  function attach(r) {
    room = r;
    TOPICS.forEach(function (t) {
      r.on(t, function (msg) { deliver(t, msg); }, onRoomError);
    });
    r.onPeers(function () { refreshPeers(); }, onRoomError);
    r.onConnection(function (up) {
      clearTimeout(dropTimer);
      if (up) {
        setStatus('on');
        lastPresence = '';
        net.update();
      } else if (status === 'on') {
        dropTimer = setTimeout(function () { setStatus('reconnecting'); }, 2000);
      }
    }, onRoomError);
  }

  net.ready = Promise.resolve()
    .then(function () {
      return window.claude && window.claude.use ? window.claude.use('room') : null;
    })
    .then(function (r) {
      if (!r) { setStatus('off'); return null; }
      attach(r);
      return r;
    })
    .catch(function (e) {
      console.warn('sala indisponível', e);
      setStatus('off');
      return null;
    });

  /* ---------- G.chat ---------- */
  var log = [];                       // só na memória desta aba
  var muted = new Set();
  var view = null;                    // elementos do painel aberto
  var lastSend = 0, draft = '', inited = false;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function open() { return view && view.list.isConnected; }
  function tag(id) { return '#' + String(id).slice(-4); }
  function nameEl(who) {
    var b = el('b', '', who.name);
    b.style.color = who.vip ? '#ffd54a' : '#9fd3ff';
    var s = el('span', '', who.isMe ? ' (você)' : ' ' + tag(who.id));
    s.style.cssText = 'opacity:.6;font-size:.8em';
    var w = el('span');
    w.append(b, s);
    return w;
  }

  function addMessage(m) {
    log.push(m);
    if (log.length > MAX_LOG) log.shift();
    drawLog();
  }

  function drawStatus() {
    if (!open()) return;
    view.status.textContent =
      status === 'on' ? '🟢 Online' :
      status === 'connecting' ? '🟡 Conectando…' :
      status === 'reconnecting' ? '🟡 Reconectando… mensagens não são enviadas agora' :
      '🔴 Online indisponível aqui';
    view.input.disabled = view.send.disabled = status !== 'on';
  }

  function drawPeers() {
    if (!open()) return;
    view.peers.textContent = '';
    if (status !== 'on') return;
    view.peers.append(el('b', '', 'No jogo agora: ' + net.peers.length));
    net.peers.forEach(function (p) {
      var row = el('div', 'row');
      row.style.cssText = 'justify-content:space-between;align-items:center;gap:8px';
      var info = el('span');
      info.append(nameEl(p), el('span', '', ' · nível ' + p.level));
      row.append(info);
      if (!p.isMe) {
        var b = el('button', 'btn', muted.has(p.id) ? 'Ouvir' : 'Silenciar');
        b.type = 'button';
        b.onclick = function () {
          if (muted.has(p.id)) muted.delete(p.id); else muted.add(p.id);
          drawPeers();
          drawLog();
        };
        row.append(b);
      }
      view.peers.append(row);
    });
  }

  function drawLog() {
    if (!open()) return;
    var box = view.list;
    box.textContent = '';
    var shown = log.filter(function (m) { return !muted.has(m.id); });
    if (!shown.length) box.append(el('div', '', 'Nenhuma mensagem ainda.'));
    shown.forEach(function (m) {
      var line = el('div');
      line.style.cssText = 'margin:2px 0;overflow-wrap:anywhere';
      line.append(nameEl(m), el('span', '', ': '), el('bdi', '', m.text));
      box.append(line);
    });
    box.scrollTop = box.scrollHeight;
  }

  function note(text) { if (open()) view.note.textContent = text; }

  function send() {
    var text = cleanText(view.input.value, MAX_TEXT);
    if (!text) return;
    if (!G.state) return note('Comece o jogo para conversar.');
    if (Date.now() - lastSend < SEND_GAP) return note('Espere um instante antes de enviar outra.');
    lastSend = Date.now();
    net.update();
    var input = view.input;
    net.emit('chat', { text: text }).then(function (r) {
      if (r.ok) {
        var me = myPresence();
        addMessage({ id: net.myId || 'eu', name: me.name, vip: me.vip, isMe: true, text: text });
        if (input.value.trim() === draft.trim()) draft = '';
        if (cleanText(input.value, MAX_TEXT) === text) input.value = draft = '';
        if (open()) view.input.value = draft;
        note('');
      } else if (r.code === 'not_permitted') {
        note('Seu acesso não permite enviar mensagens (é preciso ser Contributor ou acima).');
      } else {
        note('Não foi possível enviar. Tente de novo.');
      }
    });
  }

  function render(container) {
    container.textContent = '';
    var wrap = el('div', 'card');
    var st = el('div');
    var peers = el('div');
    peers.style.cssText = 'max-height:120px;overflow-y:auto;margin:6px 0';
    var list = el('div');
    list.style.cssText = 'height:180px;overflow-y:auto;border:1px solid #445;border-radius:6px;padding:6px';
    list.setAttribute('aria-live', 'polite');
    var form = el('form', 'row');
    form.style.cssText = 'display:flex;gap:6px;margin-top:6px';
    var input = el('input');
    input.type = 'text';
    input.maxLength = MAX_TEXT;
    input.placeholder = 'Mensagem…';
    input.autocomplete = 'off';
    input.value = draft;
    input.style.cssText = 'flex:1;min-width:0;font-size:16px;padding:8px;background:#161a26;color:#eee;border:1px solid #556;border-radius:6px';
    input.oninput = function () { draft = input.value; };
    var btn = el('button', 'btn', 'Enviar');
    btn.type = 'submit';
    form.onsubmit = function (e) { e.preventDefault(); send(); };
    form.append(input, btn);
    var warn = el('div');
    warn.style.cssText = 'font-size:.8em;min-height:1.2em';
    var info = el('div', '', 'Chat ao vivo, sem histórico: só chega para quem está aqui agora. Nomes são apelidos livres; não compartilhe dados pessoais.');
    info.style.cssText = 'font-size:.75em;opacity:.7';
    wrap.append(st, peers, list, form, warn, info);
    container.append(wrap);
    view = { status: st, peers: peers, list: list, input: input, send: btn, note: warn };
    net.update();
    // o ui pode chamar render antes de anexar o container ao documento
    var draw = function () { drawStatus(); drawPeers(); drawLog(); };
    draw();
    setTimeout(draw, 0);
  }

  G.chat = {
    init: function () {
      if (inited) return;
      inited = true;
      net.on('chat', function (d, from) {
        if (muted.has(from)) return;
        var text = cleanText(d.text, MAX_TEXT);
        if (!text) return;
        var p = net.peers.find(function (x) { return x.id === from; });
        addMessage({ id: from, name: p ? p.name : 'Visitante', vip: !!(p && p.vip), isMe: false, text: text });
      });
      if (G.bus) ['stats', 'levelup', 'map'].forEach(function (ev) {
        G.bus.on(ev, function () { net.update(); });
      });
      // cobre mudanças sem evento (novo jogo, compra de passe)
      setInterval(function () { net.update(); }, 3000);
      if (window.claude && G.ui && G.ui.addPanel) G.ui.addPanel('chat', '💬 Chat', render);
    }
  };
})();
