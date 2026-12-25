/* arena.js (Agente 10): duelo por turnos via G.net, tópico 'duel', e treino offline. */
(function () {
  'use strict';
  var G = window.G = window.G || {};

  var TURNO = 30000, FOLGA = 15000, CONVITE = 30000, SUMIU = 8000, REENVIO = 3000;
  var MAX_ACOES = 60, POCOES = 2, MIN_ACOES_PREMIO = 4;

  var duelo = null;        // duelo em andamento ou encerrado (até "Voltar")
  var enviado = null;      // convite que eu fiz
  var recebido = null;     // convite que recebi
  var vistos = {};         // duelIds já tratados
  var cancelados = {};     // convites meus que desisti
  var rabo = null;         // reenvio do golpe final
  var caixa = null;        // container do painel
  var relogio = null;      // elemento da contagem regressiva
  var assinatura = '';

  function agora() { return Date.now(); }
  function toast(m) { if (G.ui && G.ui.toast) G.ui.toast(m); }
  function num(v, min, max, padrao) {
    v = Number(v);
    if (!isFinite(v)) v = padrao;
    return Math.max(min, Math.min(max, Math.round(v)));
  }
  function nomeSeguro(n) { return (typeof n === 'string' && n.trim()) ? n.trim().slice(0, 20) : 'Herói'; }
  function idSeguro(s) { return typeof s === 'string' && s.length > 0 && s.length <= 100; }

  /* aparência e pets de cada lutador, sempre filtrados (vêm de outro aparelho) */
  function visual(s) {
    var meu = s === G.state, look = s.look || (meu && G.gear.look(Object.assign({ sword: true }, s.hero)));
    return {
      look: G.event.safeHero(JSON.stringify(look || {})),
      pets: meu ? G.pets.squad() : G.rooms.safePets(s.pets)
    };
  }
  function stats(s) {
    s = s || {};
    var v = visual(s);
    return {
      look: v.look,
      pets: v.pets,
      name: nomeSeguro(s.name),
      level: num(s.level, 1, 100, 1),
      maxHp: num(s.maxHp, 50, 100000, 100),
      maxMp: num(s.maxMp, 0, 10000, 30),
      atk: num(s.atk, 5, 10000, 10),
      def: num(s.def, 0, 5000, 2)
    };
  }

  /* ---------- regras (determinísticas) ---------- */
  function sorte(seed, n, k) {
    var t = (seed + Math.imul(n + 1, 0x6D2B79F5) + Math.imul(k + 1, 0x9E3779B1)) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function lutador(s) { return { s: s, hp: s.maxHp, mp: s.maxMp, pocoes: POCOES, guarda: false }; }
  function custo(f) { return Math.max(5, Math.ceil(f.s.maxMp * 0.3)); }
  function pode(f, a) {
    if (a === 'atk' || a === 'def') return true;
    if (a === 'pow') return f.mp >= custo(f);
    if (a === 'pot') return f.pocoes > 0 && f.hp < f.s.maxHp;
    return false;
  }
  function aplicar(d, a) {
    var i = d.vez, f = d.l[i], o = d.l[1 - i], txt;
    f.guarda = false;
    if (a === 'atk' || a === 'pow') {
      var base = Math.max(f.s.atk - o.s.def * 0.5, f.s.atk * 0.3, o.s.maxHp * 0.06);
      var dano = base * (0.85 + sorte(d.seed, d.n, 0) * 0.3);
      var critico = sorte(d.seed, d.n, 1) < 0.1;
      if (critico) dano *= 1.5;
      if (a === 'pow') { dano *= 1.8; f.mp -= custo(f); }
      if (o.guarda) { dano *= 0.4; o.guarda = false; }
      dano = Math.max(1, Math.round(dano));
      o.hp = Math.max(0, o.hp - dano);
      txt = f.s.name + (a === 'pow' ? ' usou o Poder' : ' atacou') + ': ' + dano + ' de dano' + (critico ? ' (crítico!)' : '');
    } else if (a === 'def') {
      f.guarda = true;
      f.mp = Math.min(f.s.maxMp, f.mp + Math.ceil(f.s.maxMp * 0.1));
      txt = f.s.name + ' se defendeu';
    } else {
      var cura = Math.min(f.s.maxHp - f.hp, Math.round(f.s.maxHp * 0.35));
      f.hp += cura; f.pocoes--;
      txt = f.s.name + ' bebeu uma poção: +' + cura + ' HP';
    }
    d.hit = { who: i, a: a, t: agora(), valor: a === 'atk' || a === 'pow' ? '-' + dano + (critico ? '!' : '') : a === 'pot' ? '+' + cura : '🛡️' };
    d.log.unshift(txt);
    d.log.length = Math.min(d.log.length, 6);
    d.n++;
    d.vez = 1 - i;
    d.desde = agora();
    if (o.hp <= 0) terminar(i, 'Nocaute!');
    else if (d.n >= MAX_ACOES) {
      var h0 = d.l[0].hp / d.l[0].s.maxHp, h1 = d.l[1].hp / d.l[1].s.maxHp;
      // empate exato: decide pela semente, igual nos dois clientes
      var v = h0 === h1 ? (d.seed >>> 1) & 1 : (h0 > h1 ? 0 : 1);
      terminar(v, 'Limite de turnos: vence quem tem mais HP.');
    }
  }

  /* ---------- recompensas ---------- */
  function premiar(venceu) {
    var st = G.state, d = duelo;
    if (!st) return '';
    if (!venceu) { st.losses = (st.losses || 0) + 1; salvar(); return 'Derrota registrada.'; }
    st.wins = (st.wins || 0) + 1;
    var msg = 'Vitória registrada.';
    st.flags = st.flags || {};
    var hoje = new Date(agora()).toISOString().slice(0, 10);
    var r = st.flags.arenaDia;
    if (!r || r.dia !== hoje) r = st.flags.arenaDia = { dia: hoje, online: 0, bot: 0, contra: {} };
    var chave = d.bot ? null : '$' + d.rival;
    var libera = d.bot ? r.bot < 3 : (r.online < 5 && (r.contra[chave] || 0) < 2 && d.n >= MIN_ACOES_PREMIO);
    if (libera) {
      if (d.bot) r.bot++; else { r.online++; r.contra[chave] = (r.contra[chave] || 0) + 1; }
      var mult = (G.shop && G.shop.goldMult && G.shop.goldMult()) || 1;
      var ouro = Math.round((d.bot ? 10 : 25) * mult), xp = d.bot ? 10 : 30;
      st.gold = (st.gold || 0) + ouro;
      if (G.prog && G.prog.addXp) G.prog.addXp(xp);
      msg = 'Recompensa: ' + ouro + ' de ouro e XP.';
    } else msg += ' Sem prêmio desta vez (limite diário ou duelo curto demais).';
    salvar();
    return msg;
  }
  function salvar() {
    if (G.save) G.save();
    if (G.bus) G.bus.emit('stats');
  }

  /* ---------- rede ---------- */
  function enviar(msg) { if (G.net && G.net.online) G.net.emit('duel', msg); }
  function reenviavel(lista, vezes) { return { lista: lista, vezes: vezes, quando: agora() + REENVIO }; }
  function peer(id) {
    var ps = (G.net && G.net.peers) || [];
    for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i];
    return null;
  }

  function desafiar(id) {
    var p = peer(id);
    if (!G.state || !G.net || !G.net.online || !p || p.isMe || enviado || (duelo && !duelo.fim)) return false;
    var duelId = String(agora().toString(36) + Math.random().toString(36).slice(2, 8));
    var semente = Math.floor(Math.random() * 4294967296) >>> 0;
    var msg = { t: 'convite', to: id, duelId: duelId, stats: stats(G.state), seed: semente };
    enviado = { id: duelId, para: id, nome: nomeSeguro(p.name), stats: msg.stats, seed: semente, ate: agora() + CONVITE, r: reenviavel([msg], 8) };
    duelo = null;
    enviar(msg);
    desenhar();
    return true;
  }
  function cancelar() {
    if (!enviado) return;
    cancelados[enviado.id] = true;
    enviar({ t: 'sair', to: enviado.para, duelId: enviado.id });
    enviado = null;
    desenhar();
  }
  function aceitar() {
    var c = recebido;
    if (!c || !G.state) return false;
    recebido = null;
    if (enviado) cancelar();
    var semente = Math.floor(Math.random() * 4294967296) >>> 0;
    var meus = stats(G.state);
    var msg = { t: 'aceito', to: c.de, duelId: c.id, stats: meus, seed: semente };
    iniciar(c.id, c.de, [c.stats, meus], 1, (c.seed ^ semente) >>> 0, false);
    duelo.r = reenviavel([msg], 8);
    enviar(msg);
    desenhar();
    return true;
  }
  function recusar(motivo) {
    if (!recebido) return;
    enviar({ t: 'recusa', to: recebido.de, duelId: recebido.id, ocupado: motivo === 'ocupado' });
    recebido = null;
    desenhar();
  }

  // l[0] = desafiante, l[1] = desafiado, nos dois clientes
  function iniciar(id, rival, ss, eu, seed, bot) {
    duelo = {
      id: id, rival: rival, eu: eu, seed: seed, bot: bot, n: 0, vez: seed & 1,
      l: [lutador(ss[0]), lutador(ss[1])], log: [], desde: agora(), fim: null,
      autos: 0, r: null, ausente: 0, botEm: 0
    };
    rabo = null;
    if (bot) agendarBot();
  }

  function terminar(vencedor, motivo) {
    var d = duelo;
    if (!d || d.fim) return;
    var venceu = vencedor === d.eu;
    d.fim = { venceu: venceu, motivo: motivo, premio: '' };
    d.r = null;
    d.fim.premio = premiar(venceu);
    toast(venceu ? 'Você venceu o duelo!' : 'Você perdeu o duelo.');
  }

  function agir(a) {
    var d = duelo;
    if (!d || d.fim || d.vez !== d.eu || !pode(d.l[d.eu], a)) return false;
    var n = d.n, pend = d.r ? d.r.lista.filter(function (m) { return m.t === 'aceito'; }) : [];
    var msg = { t: 'acao', to: d.rival, duelId: d.id, n: n, a: a };
    d.autos = 0;
    aplicar(d, a);
    if (!d.bot) {
      pend.push(msg);
      if (d.fim) rabo = reenviavel(pend, 3); else d.r = reenviavel(pend, 8);
      enviar(msg);
    } else if (!d.fim) agendarBot();
    desenhar();
    return true;
  }

  function desistir() {
    var d = duelo;
    if (!d || d.fim) return;
    if (!d.bot) {
      var msg = { t: 'sair', to: d.rival, duelId: d.id };
      var lista = d.r ? d.r.lista.concat(msg) : [msg];
      enviar(msg);
      rabo = reenviavel(lista, 3);
    }
    terminar(1 - d.eu, 'Você desistiu.');
    desenhar();
  }

  function receber(m, de) {
    if (!m || typeof m !== 'object' || !G.net || de === G.net.myId || !idSeguro(de)) return;
    if (m.to !== G.net.myId || !idSeguro(m.duelId)) return;
    var id = '$' + m.duelId, d = duelo;
    if (m.t === 'convite') {
      if (vistos[id] || !m.stats || typeof m.stats !== 'object') return;
      var cruzado = enviado && enviado.para === de;
      // convites cruzados: vale o de quem tem o id menor
      if (cruzado && String(G.net.myId) < String(de)) return;
      vistos[id] = true;
      if (!G.state || (d && !d.fim) || recebido || (enviado && !cruzado)) {
        enviar({ t: 'recusa', to: de, duelId: m.duelId, ocupado: true });
        return;
      }
      if (cruzado) { cancelados[enviado.id] = true; enviado = null; }
      var p = peer(de);
      var s = stats(m.stats);
      if (p) s.name = nomeSeguro(p.name);
      recebido = { id: m.duelId, de: de, stats: s, seed: num(m.seed, 0, 4294967295, 0), ate: agora() + CONVITE };
      toast(s.name + ' desafiou você! Abra a Arena.');
    } else if (m.t === 'aceito') {
      if (cancelados[m.duelId]) { enviar({ t: 'sair', to: de, duelId: m.duelId }); return; }
      if (!enviado || enviado.id !== m.duelId || enviado.para !== de || !m.stats || typeof m.stats !== 'object') return;
      var rival = stats(m.stats);
      rival.name = enviado.nome;
      iniciar(enviado.id, de, [enviado.stats, rival], 0, (enviado.seed ^ num(m.seed, 0, 4294967295, 0)) >>> 0, false);
      enviado = null;
      toast('Desafio aceito! Abra a Arena.');
    } else if (m.t === 'recusa') {
      if (!enviado || enviado.id !== m.duelId || enviado.para !== de) return;
      toast(enviado.nome + (m.ocupado ? ' está ocupado.' : ' recusou o duelo.'));
      enviado = null;
    } else if (m.t === 'sair') {
      if (recebido && recebido.id === m.duelId && recebido.de === de) recebido = null;
      else if (d && !d.fim && d.id === m.duelId && d.rival === de) terminar(d.eu, 'O oponente desistiu.');
      else return;
    } else if (m.t === 'acao') {
      if (!d || d.fim || d.bot || d.id !== m.duelId || d.rival !== de) return;
      if (m.n !== d.n || d.vez === d.eu || !pode(d.l[d.vez], m.a)) return;
      d.r = null;
      aplicar(d, m.a);
    } else return;
    desenhar();
  }

  /* ---------- treino ---------- */
  function treinar() {
    if (!G.state || (duelo && !duelo.fim) || enviado || recebido) return false;
    var eu = stats(G.state);
    var bot = stats({ look: { body: 'm', outfit: 1, style: 4, skin: '#a5673f', cloth: '#8a2030', hair: '#17120f', wpn: { id: 'machado', kind: 'axe', color: '#ffd23f' } }, pets: [{ id: 'cerbero', st: 2 }, { id: 'grifo', st: 1 }], name: 'Campeão', level: eu.level, maxHp: eu.maxHp * 0.95, maxMp: eu.maxMp, atk: eu.atk * 0.9, def: eu.def * 0.9 });
    iniciar('treino', 'bot', [eu, bot], 0, Math.floor(Math.random() * 4294967296) >>> 0, true);
    desenhar();
    return true;
  }
  function agendarBot() { if (duelo.vez !== duelo.eu) duelo.botEm = agora() + 900; }
  function jogadaBot() {
    var d = duelo, f = d.l[1 - d.eu], r = Math.random(), a = 'atk';
    if (f.hp < f.s.maxHp * 0.35 && pode(f, 'pot') && r < 0.7) a = 'pot';
    else if (pode(f, 'pow') && r < 0.45) a = 'pow';
    else if (r > 0.88) a = 'def';
    aplicar(d, a);
  }

  /* ---------- relógio ---------- */
  function reenviar(r, t) {
    if (r && r.vezes > 0 && t >= r.quando) {
      r.vezes--; r.quando = t + REENVIO;
      r.lista.forEach(enviar);
    }
  }
  function tick() {
    var t = agora(), d = duelo, mudou = false;
    reenviar(rabo, t);
    if (enviado) {
      reenviar(enviado.r, t);
      if (t > enviado.ate) { toast(enviado.nome + ' não respondeu.'); cancelar(); }
    }
    if (recebido && t > recebido.ate) { recebido = null; mudou = true; }
    if (d && !d.fim) {
      if (d.bot) {
        if (d.vez !== d.eu && t >= d.botEm) { jogadaBot(); mudou = true; }
      } else {
        reenviar(d.r, t);
        // só conta a ausência do rival se a minha conexão estiver de pé
        if (G.net && G.net.online && !peer(d.rival)) d.ausente = d.ausente || t; else d.ausente = 0;
        if (d.ausente && t - d.ausente >= SUMIU) {
          terminar(d.eu, 'O oponente saiu.');
          mudou = true;
        } else if (d.vez === d.eu && t - d.desde >= TURNO) {
          if (d.autos >= 1) { desistir(); toast('Duelo perdido por inatividade.'); }
          else { var autos = d.autos + 1; agir('def'); d.autos = autos; toast('Tempo esgotado: você se defendeu.'); }
        } else if (d.vez !== d.eu && t - d.desde >= TURNO + FOLGA) {
          enviar({ t: 'sair', to: d.rival, duelId: d.id });
          terminar(d.eu, 'O oponente não respondeu a tempo.');
          mudou = true;
        }
      }
    }
    if (relogio) relogio.textContent = contagem();
    if (mudou) desenhar();
    else if (!(d && !d.fim) && sig() !== assinatura) desenhar();
  }
  function contagem() {
    var d = duelo;
    if (!d || d.fim || d.bot) return '';
    return Math.max(0, Math.ceil((d.desde + TURNO - agora()) / 1000)) + 's';
  }

  /* ---------- painel ---------- */
  function el(tag, classe, texto, pai) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    if (pai) pai.appendChild(e);
    return e;
  }
  function botao(pai, texto, fn, desligado) {
    var b = el('button', 'btn', texto, pai);
    b.type = 'button';
    b.disabled = !!desligado;
    b.onclick = fn;
    return b;
  }
  function sig() {
    var ps = (G.net && G.net.peers) || [];
    return [!!(G.net && G.net.online), ps.map(function (p) { return p.id + ':' + p.name + ':' + p.level; }).join()].join('|');
  }
  /* a cena 3D do duelo: um quadro só, reaproveitado, animado enquanto o painel estiver aberto */
  var tela = null, animando = false;
  var DURACAO = { atk: 750, pow: 1100, def: 700, pot: 900 };
  function cena() {
    if (!tela) { tela = el('canvas', 'arenacena'); tela.width = 640; tela.height = 420; }
    if (!animando) { animando = true; setTimeout(function () { requestAnimationFrame(quadro); }, 0); }
    return tela;
  }
  function quadro() {
    if (!tela || !tela.isConnected) { animando = false; return; }
    requestAnimationFrame(quadro);
    if (!G.state) return;
    /* o desenho acompanha o tamanho que o quadro tem na tela */
    var lw = Math.round(Math.min(720, tela.clientWidth * 1.6)), lh = Math.round(lw * tela.clientHeight / (tela.clientWidth || 1));
    if (lw > 100 && lh > 60 && (Math.abs(tela.width - lw) > 2 || Math.abs(tela.height - lh) > 2)) { tela.width = lw; tela.height = lh; }
    var d = duelo, lados, golpe = null;
    if (d) {
      var ordem = [d.eu, 1 - d.eu];
      if (d.hit) {
        var k = (agora() - d.hit.t) / DURACAO[d.hit.a];
        if (k < 1) golpe = { who: ordem.indexOf(d.hit.who), a: d.hit.a, k: k };
      }
      lados = ordem.map(function (i) { var f = d.l[i]; return { look: f.s.look, pets: f.s.pets, hp: f.hp, guard: f.guarda }; });
    } else {
      var eu = visual(G.state);
      lados = [{ look: eu.look, pets: eu.pets, hp: 1 }];
      lados.push({ look: G.event.safeHero('{"outfit":1,"skin":"#a5673f","cloth":"#8a2030","hair":"#17120f","style":4}'), pets: [{ id: 'cerbero', st: 2 }], hp: 1 });
    }
    G.render.arenaScene(tela, { l: lados, hit: golpe, over: !!(d && d.fim && !golpe) });
    if (d && d.hit) {
      var p = (agora() - d.hit.t) / 1300;
      if (p > 0.25 && p < 1) {
        var g = tela.getContext('2d');
        var alvo = d.hit.a === 'atk' || d.hit.a === 'pow' ? 1 - d.hit.who : d.hit.who;
        var x = alvo === d.eu ? tela.width * 0.25 : tela.width * 0.75, y = tela.height * 0.38 - p * 60;
        g.font = '900 ' + (d.hit.a === 'pow' ? 56 : 44) + 'px system-ui, sans-serif';
        g.textAlign = 'center'; g.lineWidth = 8; g.strokeStyle = '#1a0c2e';
        g.fillStyle = d.hit.a === 'pot' ? '#7dff9a' : d.hit.a === 'def' ? '#bdf3ff' : d.hit.a === 'pow' ? '#ffd23f' : '#ffffff';
        g.strokeText(d.hit.valor, x, y); g.fillText(d.hit.valor, x, y);
      }
    }
  }
  function desenhar() {
    if (!caixa) return;
    relogio = null;
    assinatura = sig();
    caixa.textContent = '';
    caixa.classList.toggle('duel', !!duelo);
    if (recebido) {
      var c = el('div', 'card gold', undefined, caixa);
      el('h3', '', '⚔️ ' + recebido.stats.name + ' (nível ' + recebido.stats.level + ') desafiou você!', c);
      var r = el('div', 'row center', undefined, c);
      botao(r, 'Aceitar', aceitar);
      botao(r, 'Recusar', function () { recusar(); });
    }
    if (duelo) desenharDuelo(); else desenharSaguao();
  }
  function desenharSaguao() {
    var st = G.state || {};
    var palco = el('div', 'arenapalco', undefined, caixa);
    palco.appendChild(cena());
    el('div', 'arenaplacar', '🏆 ' + (st.wins || 0) + ' vitórias · ' + (st.losses || 0) + ' derrotas', palco);
    var c = el('div', 'card gold', undefined, caixa);
    el('h3', '', 'Treino', c);
    el('div', '', 'Lute contra o Campeão, sem precisar de internet.', c);
    botao(c, '🤖 Treino contra o Campeão', treinar, !!enviado).classList.add('buy');
    var o = el('div', 'card', undefined, caixa);
    el('h3', '', 'Duelo online', o);
    if (!G.net || !G.net.online) { el('div', '', 'Entre com o Google na tela inicial para duelar com outras pessoas.', o); return; }
    if (enviado) {
      el('div', '', 'Aguardando resposta de ' + enviado.nome + '…', o);
      botao(o, 'Cancelar', cancelar);
      return;
    }
    var outros = (G.net.peers || []).filter(function (p) { return !p.isMe && p.id !== G.net.myId; });
    if (!outros.length) el('div', '', 'Ninguém mais está online agora.', o);
    outros.forEach(function (p) {
      var r = el('div', 'line', undefined, o);
      el('span', '', nomeSeguro(p.name) + ' · nível ' + num(p.level, 1, 100, 1), r);
      botao(r, 'Desafiar', function () { desafiar(p.id); });
    });
  }
  function barra(pai, i) {
    var d = duelo, f = d.l[i], eu = i === d.eu;
    var c = el('div', 'arenavida' + (eu ? ' eu' : ''), undefined, pai);
    el('b', '', (eu ? '' : (d.bot ? '🤖 ' : '')) + f.s.name + ' · ' + f.s.level, c);
    var hp = el('div', 'vida', undefined, c);
    el('i', '', undefined, hp).style.width = Math.round(100 * f.hp / f.s.maxHp) + '%';
    el('span', '', f.hp + ' / ' + f.s.maxHp, hp);
    var mp = el('div', 'vida mana', undefined, c);
    el('i', '', undefined, mp).style.width = (f.s.maxMp ? Math.round(100 * f.mp / f.s.maxMp) : 0) + '%';
    el('small', '', '🧪 ' + f.pocoes + (f.guarda ? ' · 🛡️' : ''), c);
  }
  function desenharDuelo() {
    var d = duelo;
    var topo = el('div', 'arenatopo', undefined, caixa);
    barra(topo, d.eu);
    el('div', 'vs', 'VS', topo);
    barra(topo, 1 - d.eu);
    var palco = el('div', 'arenapalco', undefined, caixa);
    palco.appendChild(cena());
    if (d.log.length) el('div', 'arenaplacar', d.log[0], palco);
    var c = el('div', 'card arenabaixo' + (d.fim ? ' gold' : ''), undefined, caixa);
    if (d.fim) {
      el('h3', '', d.fim.venceu ? '🏆 Você venceu!' : '💀 Você perdeu', c);
      el('div', '', d.fim.motivo + ' ' + d.fim.premio, c);
      botao(c, 'Voltar', function () { duelo = null; desenhar(); }).classList.add('buy');
    } else {
      var minha = d.vez === d.eu, eu = d.l[d.eu];
      var linha = el('div', 'arenavez', undefined, c);
      el('strong', '', minha ? 'Sua vez!' : 'Vez do oponente…', linha);
      relogio = el('span', '', contagem(), linha);
      botao(linha, '🏳️ Desistir', desistir);
      var r = el('div', 'arenaacoes', undefined, c);
      [['atk', '⚔️ Atacar'], ['pow', '✨ Poder (' + custo(eu) + ' MP)'], ['def', '🛡️ Defender'], ['pot', '🧪 Poção (' + eu.pocoes + ')']].forEach(function (a) {
        botao(r, a[1], function () { agir(a[0]); }, !minha || !pode(eu, a[0])).classList.add(a[0]);
      });
    }
  }

  var iniciado = false;
  G.arena = {
    init: function () {
      if (iniciado) return;
      iniciado = true;
      if (G.ui && G.ui.addPanel) G.ui.addPanel('arena', '⚔️ Arena', function (container) { caixa = container; desenhar(); });
      if (G.net) {
        G.net.on('duel', receber);
        if (G.net.onPeers) G.net.onPeers(function () { if (!(duelo && !duelo.fim) && sig() !== assinatura) desenhar(); });
        if (G.net.ready && G.net.ready.then) G.net.ready.then(desenhar, function () {});
      }
      setInterval(tick, 500);
    },
    // exposto para testes
    _: {
      desafiar: desafiar, aceitar: aceitar, recusar: recusar, cancelar: cancelar, agir: agir,
      desistir: desistir, treinar: treinar, receber: receber, tick: tick,
      estado: function () { return { duelo: duelo, enviado: enviado, recebido: recebido }; }
    }
  };
})();
