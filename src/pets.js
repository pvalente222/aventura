/* pets.js: companheiros que seguem o herói e lutam junto */
(function () {
  'use strict';
  var G = window.G;
  /* ranks do mais comum ao mais raro */
  var RANKS = ['F', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
  var COLOR = { F: '#9aa0b4', D: '#7ac96b', C: '#4ab8e8', B: '#5a7bff', A: '#b366ff', S: '#ffb52e', SS: '#ff5a6e', SSS: '#ff6ff0' };
  /* força de cada rank (fração do ataque do herói): a diferença entre ranks é pequena de propósito */
  var POWER = { F: 0.24, D: 0.29, C: 0.35, B: 0.42, A: 0.49, S: 0.57, SS: 0.65, SSS: 0.74 };
  var STAGE = [0, 1, 1.25, 1.5];
  function sp(rank, icon, name, desc, extra) {
    var o = { rank: rank, emoji: icon, name: name, desc: desc, power: POWER[rank], cd: 1.2 };
    for (var k in extra || {}) o[k] = extra[k];
    return o;
  }
  var species = {
    fagulha: sp('F', '\uE001', 'Fagulha', 'Espírito de fogo recém-nascido.', { ranged: '#ff8a2a', starter: true, price: 300 }),
    brotinho: sp('F', '\uE002', 'Brotinho', 'Espírito da floresta que cura um pouco.', { heal: 0.02, starter: true, price: 300 }),
    gotinha: sp('F', '🐾', 'Gotinha', 'Gota de orvalho viva que devolve MP.', { mana: 1, ranged: '#6fd0ff', price: 400 }),
    pedrinho: sp('F', '🐾', 'Pedrinho', 'Pedrinha teimosa que dá cabeçadas.', { cd: 1.5, price: 400 }),
    morcegaz: sp('D', '\uE003', 'Morcegaz', 'Diabrete das sombras, rápido e devolve MP.', { mana: 2, cd: 0.9, starter: true, price: 800 }),
    cogumelo: sp('D', '\uE004', 'Fungo Ancião', 'Guardião cogumelo de esporos curativos.', { heal: 0.03, price: 900 }),
    sapinho: sp('D', '🐾', 'Sapo Saltador', 'Pula em cima de quem chegar perto.', { cd: 1.0, price: 900 }),
    coruja: sp('D', '🐾', 'Coruja Sábia', 'Lança penas mágicas de longe.', { ranged: '#ffe9a8', price: 1000 }),
    kitsune: sp('C', '\uE005', 'Kitsune', 'Raposa espiritual de três caudas.', { ranged: '#7ad7ff', price: 2500 }),
    golem_cristal: sp('C', '\uE006', 'Golem de Cristal', 'Soco pesado de cristal vivo.', { cd: 1.6, how: 'Vença o Golem de Pedra', need: function (s) { return !!s.flags.boss_golem_pedra; } }),
    tartaruga: sp('C', '🐾', 'Tartaruga Anciã', 'Lenta, mas cuida da sua vida.', { heal: 0.035, cd: 1.6, price: 2600 }),
    escorpiao: sp('C', '🐾', 'Escorpião Rubi', 'Ferroadas rápidas.', { cd: 0.8, price: 2600 }),
    grifo: sp('B', '\uE007', 'Grifo', 'Águia e leão. Ataca do alto.', { cd: 1.0 }),
    cerbero: sp('B', '\uE008', 'Cérbero', 'Cão de três cabeças que morde sem parar.', { cd: 0.8 }),
    lobo: sp('B', '🐾', 'Lobo Boreal', 'Lobo das neves de presas geladas.', { cd: 0.9 }),
    unicornio: sp('B', '🐾', 'Unicórnio', 'Seu chifre fecha feridas.', { heal: 0.04, ranged: '#ffc0f0' }),
    raiju: sp('A', '\uE009', 'Raiju', 'Tigre do trovão. Atira relâmpagos.', { ranged: '#ffe94d', cd: 0.9 }),
    leviata: sp('A', '\uE00A', 'Leviatã', 'Serpente marinha que cura e ataca.', { ranged: '#35d0c0', heal: 0.04 }),
    pantera: sp('A', '🐾', 'Pantera Sombria', 'Some nas sombras e ataca.', { cd: 0.7 }),
    manticora: sp('A', '🐾', 'Mantícora', 'Leão alado que dispara espinhos.', { ranged: '#ff7a5a' }),
    glacius: sp('S', '\uE00B', 'Glacius', 'Dragão de gelo.', { ranged: '#bdf3ff', heal: 0.03 }),
    fenix: sp('S', '\uE00C', 'Fênix', 'Ave imortal que renova sua vida.', { ranged: '#ffb52e', heal: 0.05 }),
    hidra: sp('S', '🐾', 'Hidra', 'Três cabeças cuspindo veneno.', { ranged: '#9dff5a', cd: 0.9 }),
    leao: sp('S', '🐾', 'Leão Solar', 'Sua juba queima como o sol.', { cd: 1.0 }),
    umbra: sp('SS', '\uE00D', 'Umbra', 'Dragão negro nascido do eclipse.', { ranged: '#c95bff', mana: 3 }),
    serafim: sp('SS', '\uE00E', 'Serafim', 'Guardião alado de seis asas.', { ranged: '#fff3a0', heal: 0.05, mana: 3 }),
    kirin: sp('SS', '🐾', 'Kirin', 'Cervo celestial que traz a chuva e o raio.', { ranged: '#8ff0ff', heal: 0.04, mana: 2 }),
    solaris: sp('SSS', '\uE00F', 'Solaris', 'O Dragão da Aurora, filho do próprio sol.', { ranged: '#ffd23f', heal: 0.05, mana: 4, cd: 0.9 }),
    nyx: sp('SSS', '\uE010', 'Nyx', 'Rainha da noite estrelada.', { ranged: '#8f7bff', heal: 0.04, mana: 5, cd: 0.8 }),
    baleia: sp('SSS', '🐾', 'Baleia Celeste', 'Nada entre as estrelas e canta para curar.', { ranged: '#7fe0ff', heal: 0.06, mana: 4 }),
    /* exclusivos: só saem pelo painel de ADM (guardados para lançamentos futuros) */
    imperial: sp('SSS', '🐾', 'Fênix Imperial', 'A rainha de fogo dourado.', { adm: true, power: 0.95, ranged: '#ffd23f', heal: 0.07, mana: 5, cd: 0.8 }),
    draco_criador: sp('SSS', '🐾', 'Dragão do Criador', 'Negro e dourado, o primeiro dos dragões.', { adm: true, power: 1.0, ranged: '#ffb000', heal: 0.05, mana: 4, cd: 0.75 }),
    astral: sp('SSS', '🐾', 'Raposa Astral', 'Nove caudas feitas de estrelas.', { adm: true, power: 0.9, ranged: '#6ff6ff', heal: 0.06, mana: 6, cd: 0.7 }),
    prisma: sp('SSS', '🐾', 'Tigre Prisma', 'Corre deixando um arco-íris.', { adm: true, power: 0.95, ranged: '#ff7ad0', heal: 0.05, mana: 4, cd: 0.65 })
  };
  /* pets antigos viram os novos, sem perder experiência */
  var OLD = { lume: 'fagulha', tuga: 'brotinho', coruja_velha: 'morcegaz', coelho: 'cogumelo', gato: 'kitsune', pinguim: 'golem_cristal', panda: 'cerbero', lobinho: 'grifo', pedrito: 'golem_cristal', draguinho: 'raiju' };
  var MAX = 3, BOX = 120, bodies = [], healT = 5;
  var EVO_GOLD = { F: 500, D: 900, C: 1500, B: 3000, A: 6000, S: 12000, SS: 25000, SSS: 60000 };
  var REFUND = { F: 100, D: 200, C: 500, B: 1000, A: 2500, S: 6000, SS: 15000, SSS: 40000 };
  var seq = 0;
  function uidNew() { return Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5); }
  /* cada pet é um exemplar: {u: identificador, id: espécie, xp, st: estágio de evolução} */
  function migrate() {
    var s = G.state;
    if (!s) return;
    function nv(id) { return species[id] ? id : OLD[id]; }
    if (!Array.isArray(s.pets)) {
      var oldSquad = s.squad || [], xp = s.petXp || {};
      s.pets = [];
      (s.petsOwned || []).forEach(function (old) {
        var id = nv(old);
        if (id && !s.pets.some(function (p) { return p.id === id; })) s.pets.push({ u: uidNew(), id: id, xp: xp[old] || xp[id] || 0, st: 1 });
      });
      s.squad = oldSquad.map(function (old) { var p = best(nv(old)); return p && p.u; }).filter(Boolean);
    }
    s.pets = s.pets.filter(function (p) { return p && species[p.id]; });
    s.petsOwned = (s.petsOwned || []).map(nv).concat(s.pets.map(function (p) { return p.id; })).filter(function (id, i, a) { return id && a.indexOf(id) === i; });
    s.squad = (s.squad || []).filter(function (u, i, a) { return byU(u) && a.indexOf(u) === i; }).slice(0, MAX);
    if (!s.squad.length && s.pets.length) s.squad = [(best(nv(s.pet)) || s.pets[0]).u];
    lead();
    s.passes = []; // os Game Passes saíram do jogo
  }
  var load = G.load;
  G.load = function () {
    var ok = load();
    if (ok) { migrate(); G.prog.recalcStats(); }
    return ok;
  };
  function list() { if (!Array.isArray(G.state.pets)) migrate(); return G.state.pets; }
  function byU(u) { var a = G.state.pets || []; for (var i = 0; i < a.length; i++) if (a[i].u === u) return a[i]; return null; }
  function best(id) { return (G.state.pets || []).filter(function (p) { return p.id === id; }).sort(function (a, b) { return b.st - a.st || b.xp - a.xp; })[0] || null; }
  function lead() { var p = byU(G.state.squad[0]); G.state.pet = p ? p.id : ''; }
  function lv(p) { return p ? Math.min(20, 1 + Math.floor(Math.sqrt((p.xp || 0) / 60))) : 1; }
  function level(x) { return lv(byU(x) || best(x)); }
  function count(id) { return list().filter(function (p) { return p.id === id; }).length; }
  function owns(id) { return count(id) > 0; }
  function stars(st) { return st > 1 ? ' ' + new Array(st).join('★') : ''; }
  /* força total de um exemplar, para mostrar na tela */
  function power(p) { var s = species[p.id]; return s.power * STAGE[p.st || 1] * (1 + 0.03 * (lv(p) - 1)) * (s.heal ? 0.75 : 1); }
  function give(id, xp, st) {
    var s = G.state;
    if (!species[id] || list().length >= BOX) return null;
    var p = { u: uidNew(), id: id, xp: Math.max(0, Math.min(100000, Number(xp) || 0)), st: Math.max(1, Math.min(3, Number(st) || 1)) };
    s.pets.push(p);
    if (s.petsOwned.indexOf(id) < 0) s.petsOwned.push(id);
    if (s.squad.length < MAX && !s.squad.some(function (u) { var q = byU(u); return q && q.id === id; })) { s.squad.push(p.u); lead(); place(); }
    return p;
  }
  /* tira um exemplar da mochila (venda ou soltar); nunca deixa o herói sem pet */
  function take(u) {
    var s = G.state, p = byU(u);
    if (!p || list().length <= 1) return null;
    s.pets.splice(s.pets.indexOf(p), 1);
    var i = s.squad.indexOf(u);
    if (i >= 0) s.squad.splice(i, 1);
    if (!s.squad.length) s.squad = [s.pets[0].u];
    lead(); place();
    return p;
  }
  function release(u) {
    var p = take(u);
    if (!p) return 0;
    var g = Math.round(REFUND[species[p.id].rank] / 2) * p.st;
    G.state.gold += g; G.save();
    return g;
  }
  /* evolução: nível mínimo + exemplares repetidos + ouro */
  function spare(p) {
    return list().filter(function (q) { return q !== p && q.id === p.id && G.state.squad.indexOf(q.u) < 0; }).sort(function (a, b) { return a.st - b.st || a.xp - b.xp; });
  }
  function evoInfo(u) {
    var p = byU(u);
    if (!p || p.st >= 3) return null;
    var need = p.st, minLv = p.st === 1 ? 5 : 12, cost = Math.round(EVO_GOLD[species[p.id].rank] * (p.st === 1 ? 0.5 : 1));
    var have = spare(p).length;
    return { need: need, have: have, level: minLv, cost: cost, ok: have >= need && lv(p) >= minLv && G.state.gold >= cost };
  }
  function evolve(u) {
    var info = evoInfo(u), p = byU(u);
    if (!info || !info.ok) return false;
    spare(p).slice(0, info.need).forEach(function (q) { p.xp = Math.max(p.xp, q.xp); G.state.pets.splice(G.state.pets.indexOf(q), 1); });
    G.state.gold -= info.cost;
    p.st++;
    place(); G.save();
    if (G.sound) G.sound.play('pet');
    G.bus.emit('toast', species[p.id].name + ' evoluiu!' + stars(p.st));
    return true;
  }
  function unlock() {
    var s = G.state;
    if (!s) return;
    list();
    Object.keys(species).forEach(function (id) {
      if (species[id].need && s.petsOwned.indexOf(id) < 0 && species[id].need(s) && give(id)) {
        G.bus.emit('toast', 'Novo pet: ' + species[id].emoji + ' ' + species[id].name + '! Veja em Pets.');
        G.save();
      }
    });
  }
  /* squad: até 3 pets lutando juntos; o primeiro é o líder */
  function inSquad(u) { return G.state.squad.indexOf(u) >= 0; }
  function toggle(u) {
    var s = G.state, i = s.squad.indexOf(u);
    if (!byU(u)) return false;
    if (i >= 0) { if (s.squad.length === 1) return false; s.squad.splice(i, 1); }
    else { if (s.squad.length >= MAX) return false; s.squad.push(u); }
    lead(); place(); G.save();
    return true;
  }
  function squad() {
    list();
    return G.state.squad.map(byU).filter(Boolean).map(function (p) { return { id: p.id, st: p.st, lv: lv(p) }; });
  }
  /* sorteia um rank pela tabela de chances e depois um pet daquele rank */
  var EGG = { F: 30, D: 30, C: 25, B: 12, A: 3 };
  function hatch(odds) {
    var total = 0, k, rank;
    for (k in odds) total += odds[k];
    var roll = Math.random() * total;
    for (k in odds) { rank = k; if ((roll -= odds[k]) < 0) break; }
    var pool = Object.keys(species).filter(function (id) { return species[id].rank === rank && !species[id].adm; });
    var id = pool[Math.floor(Math.random() * pool.length)], p = species[id];
    var had = count(id);
    if (!give(id)) { G.state.gold += REFUND[rank]; return p.emoji + ' Mochila de pets cheia: ' + p.name + ' virou ' + REFUND[rank] + ' de ouro'; }
    if (G.sound) G.sound.play('pet');
    return p.emoji + (had ? ' Mais um ' + p.name + ' (' + rank + ')! Agora você tem ' + (had + 1) + '.' : ' NOVO PET rank ' + rank + ': ' + p.name + '!');
  }
  function egg() {
    if (G.state.gold < 1500) return null;
    G.state.gold -= 1500;
    var t = hatch(EGG); G.save();
    return t;
  }
  function adopt(id) {
    var s = G.state;
    if (!species[id] || !species[id].price || s.gold < species[id].price || !give(id)) return false;
    s.gold -= species[id].price; G.save(); if (G.sound) G.sound.play('pet');
    return true;
  }
  function place() {
    var s = G.state;
    if (!s) return;
    list();
    bodies.length = 0;
    s.squad.map(byU).filter(Boolean).slice(0, MAX).forEach(function (p, i) {
      bodies.push({ u: p.u, id: p.id, st: p.st, x: s.x + (i - 1) * 0.7, y: s.y + 0.5, timer: i * 0.4 });
    });
  }
  /* posição de cada vaga em relação ao herói: [para trás, para o lado] */
  var SLOTS = [[0.8, 0.7], [0.8, -0.7], [1.5, 0]];
  function fight(body, slot, dt) {
    var s = G.state, sp = species[body.id], me = byU(body.u);
    if (!me) return;
    var target = null, range = sp.ranged ? 5 : 3.5;
    G.combat.enemies.forEach(function (e) {
      var d = Math.hypot(e.x - s.x, e.y - s.y);
      if (d < range) { range = d; target = e; }
    });
    var back = SLOTS[slot][0], side = SLOTS[slot][1], f = s.facing;
    var gx = s.x - f.x * back + f.y * side, gy = s.y - f.y * back - f.x * side, stop = 0.15;
    if (target) { gx = target.x + (slot - 1) * 0.3; gy = target.y; stop = sp.ranged ? 3 : 0.7; }
    var dx = gx - body.x, dy = gy - body.y, d = Math.hypot(dx, dy);
    if (Math.hypot(body.x - s.x, body.y - s.y) > 7) { body.x = s.x; body.y = s.y; }
    else if (d > stop) { var step = Math.min(d - stop, (target ? 5 : 4.5) * dt); body.x += dx / d * step; body.y += dy / d * step; }
    body.timer -= dt;
    if (target && body.timer <= 0) {
      var tx = target.x - body.x, ty = target.y - body.y, td = Math.hypot(tx, ty) || 1;
      var dmg = s.atk * power(me) * (sp.cd / 1.2);
      var hit = false;
      if (sp.ranged && td < 5) {
        G.combat.projectiles.push({ x: body.x, y: body.y, vx: tx / td * 8, vy: ty / td * 8, left: 6, dmg: dmg, color: sp.ranged });
        hit = true;
      } else if (!sp.ranged && td <= 1 + target.r) {
        G.render.burst(target.x, target.y, '#ffffff');
        G.combat.damage(target, dmg);
        hit = true;
      }
      if (hit) { body.timer = sp.cd; if (sp.mana) s.mp = Math.min(s.maxMp, s.mp + sp.mana); }
    }
  }
  function update(dt) {
    bodies.forEach(function (b, i) { fight(b, i, dt); });
    healT -= dt;
    var s = G.state;
    if (healT > 0 || s.hp >= s.maxHp) return;
    /* a cura do squad é uma só, com limite, para três curadores não deixarem o herói imortal */
    var frac = bodies.reduce(function (a, b) { return a + (species[b.id].heal || 0) * STAGE[b.st]; }, 0);
    if (!frac) return;
    healT = 5;
    s.hp = Math.min(s.maxHp, s.hp + Math.ceil(s.maxHp * Math.min(0.1, frac)));
    G.render.burst(s.x, s.y, '#7dff9a');
  }
  G.bus.on('kill', function (e) {
    var s = G.state;
    list();
    s.squad.map(byU).filter(Boolean).forEach(function (p) {
      var before = lv(p);
      p.xp = (p.xp || 0) + e.xp;
      if (lv(p) > before) G.bus.emit('toast', species[p.id].name + ' subiu para o nível ' + lv(p) + '!');
    });
    unlock();
  });
  G.pets = { species: species, ranks: RANKS, color: COLOR, eggOdds: EGG, migrate: migrate, bodies: bodies, max: MAX, box: BOX, level: level, lv: lv, list: list, byU: byU, best: best, count: count, owns: owns,
    stars: stars, power: power, give: give, take: take, release: release, evoInfo: evoInfo, evolve: evolve, inSquad: inSquad, toggle: toggle, squad: squad, adopt: adopt, hatch: hatch, egg: egg, update: update, place: place, unlock: unlock };
})();
