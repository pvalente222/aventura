/* maps.js: mundo grande gerado com semente fixa (mesmo mapa para todos) */
(function () {
  'use strict';
  var G = window.G;
  var W = 52, H = 36, MY = 17, MX = 25;

  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

  /* lados: E, O (oeste), N, S */
  function portalTiles(side) {
    if (side === 'E') return [[W - 2, MY], [W - 2, MY + 1]];
    if (side === 'O') return [[1, MY], [1, MY + 1]];
    if (side === 'N') return [[MX, 1], [MX + 1, 1]];
    return [[MX, H - 2], [MX + 1, H - 2]];
  }
  function arrival(side, i) {
    var p = portalTiles(side)[i];
    return [p[0] + (side === 'E' ? -2 : side === 'O' ? 2 : 0), p[1] + (side === 'N' ? 2 : side === 'S' ? -2 : 0)];
  }
  var OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };

  function make(id, o) {
    var r = rng(o.seed), g = [], x, y;
    for (y = 0; y < H; y++) g.push(new Array(W).fill(o.base || '.'));
    function set(x, y, c) { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) g[y][x] = c; }
    function blob(cx, cy, rad, c) {
      for (var j = -rad; j <= rad; j++) for (var i = -rad; i <= rad; i++)
        if (i * i + j * j <= rad * rad + r() * rad) set(cx + i, cy + j, c);
    }
    (o.blobs || []).forEach(function (b) {
      for (var n = 0; n < b[1]; n++) blob(2 + Math.floor(r() * (W - 4)), 2 + Math.floor(r() * (H - 4)), 1 + Math.floor(r() * b[2]), b[0]);
    });
    /* estradas: ligam cada portal e cada casa ao centro, abrindo caminho */
    function road(tx, ty) {
      var cx = tx, cy = ty;
      function paint() { [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (d) { set(cx + d[0], cy + d[1], 'd'); }); }
      paint();
      while (cx !== MX) { cx += cx < MX ? 1 : -1; paint(); if (cy !== MY && r() < 0.22) { cy += cy < MY ? 1 : -1; paint(); } }
      while (cy !== MY) { cy += cy < MY ? 1 : -1; paint(); }
    }
    blob(MX, MY, 4, 'd');
    Object.keys(o.links).forEach(function (side) { var p = portalTiles(side)[0]; road(p[0], p[1]); });
    (o.houses || []).forEach(function (h) {
      road(h[0] + 2, h[1] + h[3]);
      for (var j = 0; j < h[3]; j++) for (var i = 0; i < h[2]; i++) g[h[1] + j][h[0] + i] = '#';
    });
    (o.water || []).forEach(function (w) { blob(w[0], w[1], w[2], w[3] || '~'); });
    var edge = o.edge || 'T';
    for (x = 0; x < W; x++) g[0][x] = g[H - 1][x] = edge;
    for (y = 0; y < H; y++) g[y][0] = g[y][W - 1] = edge;
    var portals = [];
    Object.keys(o.links).forEach(function (side) {
      var l = o.links[side];
      portalTiles(side).forEach(function (p, i) {
        g[p[1]][p[0]] = 'd';
        var a = arrival(OPP[side], i);
        var q = { x: p[0], y: p[1], to: l[0], tx: a[0], ty: a[1], minLevel: l[1] };
        if (l[2]) q.requiresFlag = l[2];
        portals.push(q);
      });
    });
    /* só recebem NPCs e baús os pisos realmente alcançáveis */
    var seen = {}, queue = [[MX, MY]], reach = [];
    seen[MX + ',' + MY] = 1;
    while (queue.length) {
      var c = queue.shift(); reach.push(c);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var nx = c[0] + d[0], ny = c[1] + d[1], k = nx + ',' + ny;
        if (!seen[k] && '.,d'.indexOf(g[ny] && g[ny][nx]) >= 0) { seen[k] = 1; queue.push([nx, ny]); }
      });
    }
    var used = [[MX, MY]];
    function free(minD, nearX, nearY) {
      var list = reach.filter(function (c) {
        if (c[0] < 3 || c[1] < 3 || c[0] > W - 4 || c[1] > H - 4) return false;
        if (nearX != null && Math.hypot(c[0] - nearX, c[1] - nearY) > 6) return false;
        return used.every(function (u) { return Math.hypot(u[0] - c[0], u[1] - c[1]) >= minD; });
      });
      var p = list.length ? list[Math.floor(r() * list.length)] : reach[Math.floor(r() * reach.length)];
      used.push(p);
      return p;
    }
    var npcs = (o.npcs || []).map(function (n) { var p = free(3, MX, MY); return { id: n, x: p[0], y: p[1] }; });
    var chests = [];
    for (var n = 0; n < Math.min(o.chests, id === 'vila' ? 1 : 2); n++) {
      var p = free(8);
      chests.push({ id: id + '_c' + n, x: p[0], y: p[1], tier: n === 0 ? 2 : 1 });
    }
    if (o.power) chests[0].power = o.power;
    return { w: W, h: H, tiles: g.map(function (row) { return row.join(''); }), start: { x: MX, y: MY },
      portals: portals, npcs: npcs, chests: chests, houses: o.houses || [], lamps: o.lamps || [] };
  }

  var M = G.data.maps = {
    vila: make('vila', { seed: 11, chests: 5, npcs: ['anciao', 'ferreira', 'pipa', 'mercador', 'crianca', 'guarda'],
      links: { E: ['floresta', 1], O: ['campos', 1], S: ['praia', 4] },
      blobs: [['T', 26, 2], [',', 14, 3], ['R', 6, 1]], water: [[40, 27, 5]],
      houses: [[14, 8, 5, 3], [22, 7, 6, 3], [33, 9, 5, 3], [13, 22, 5, 3], [31, 23, 5, 3], [39, 9, 5, 3]],
      lamps: [[20, 14], [31, 14], [20, 21], [31, 21], [10, 17], [42, 17]] }),
    campos: make('campos', { seed: 23, chests: 7, npcs: ['fazendeira', 'apicultor'], links: { E: ['vila', 1] },
      blobs: [[',', 45, 4], ['T', 18, 2], ['R', 8, 1]], water: [[12, 8, 3], [38, 28, 4]], houses: [[9, 25, 5, 3]] }),
    praia: make('praia', { seed: 37, chests: 7, npcs: ['pescador', 'marinheira'], links: { N: ['vila', 1] }, edge: '~',
      blobs: [['~', 16, 3], ['T', 14, 1], ['R', 14, 2]], water: [[8, 30, 7], [44, 29, 7], [26, 33, 4]] }),
    floresta: make('floresta', { seed: 41, chests: 8, power: 'bola_fogo', npcs: ['viajante', 'druida'],
      links: { O: ['vila', 1], E: ['caverna', 5], N: ['pantano', 8] },
      blobs: [['T', 85, 3], [',', 30, 3], ['R', 12, 1], ['~', 5, 3]] }),
    pantano: make('pantano', { seed: 53, chests: 7, npcs: ['bruxa'], links: { S: ['floresta', 1] },
      blobs: [['~', 32, 3], [',', 36, 3], ['T', 30, 2]] }),
    caverna: make('caverna', { seed: 67, chests: 8, power: 'cura', npcs: ['eremita', 'minerador'],
      links: { O: ['floresta', 1], E: ['vulcao', 14, 'boss_yeti'], N: ['neve', 11, 'boss_golem_pedra'] }, edge: '#',
      blobs: [['#', 48, 3], ['~', 6, 2], ['R', 18, 1]] }),
    neve: make('neve', { seed: 79, chests: 8, npcs: ['montanhista', 'xama'], links: { S: ['caverna', 5] },
      blobs: [['T', 45, 2], ['R', 22, 2], ['~', 7, 3], [',', 14, 2]] }),
    vulcao: make('vulcao', { seed: 83, chests: 8, power: 'investida', npcs: ['ferreiro_fogo'],
      links: { O: ['caverna', 5], E: ['castelo', 18, 'boss_dragao'] }, edge: 'R',
      blobs: [['L', 28, 3], ['R', 36, 2]] }),
    castelo: make('castelo', { seed: 97, chests: 8, power: 'tempestade', npcs: ['cavaleiro_nobre'],
      links: { O: ['vulcao', 11], E: ['torre', 22, 'boss_rei_sombrio'] }, edge: '#',
      blobs: [['#', 42, 2], ['~', 4, 2], ['L', 5, 2]] }),
    torre: make('torre', { seed: 101, chests: 6, npcs: ['lia'], links: { O: ['castelo', 18] }, edge: '#',
      blobs: [['#', 26, 2], ['L', 10, 2]] }),
    arena: make('arena', { seed: 5, chests: 0, links: {}, edge: '#' })
  };
  M.arena.chests = [];

  /* ---------- covis: cada chefe tem uma área própria, sempre alcançável ---------- */
  var LAIRS = { golem_pedra: ['caverna', 'Salão do Golem', '#'], yeti: ['neve', 'Cume do Yeti', 'T'],
    dragao: ['vulcao', 'Cratera do Dragão', 'R'], rei_sombrio: ['castelo', 'Sala do Trono', '#'], morvan: ['torre', 'Topo do Eclipse', '#'], nyx: ['vila', 'Trono da Lua Partida', '#'] };

  /* piso alcançável mais longe do centro: é onde fica a entrada do covil */
  function entrance(map) {
    var seen = {}, queue = [[MX, MY]], best = null, back = null, i = 0;
    seen[MX + ',' + MY] = [null];
    function open(x, y) { return '.,d'.indexOf(map.tiles[y] && map.tiles[y][x]) >= 0; }
    var busy = map.portals.concat(map.npcs, map.chests);
    while (i < queue.length) {
      var c = queue[i++];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var nx = c[0] + d[0], ny = c[1] + d[1], k = nx + ',' + ny;
        if (!seen[k] && open(nx, ny)) { seen[k] = [c]; queue.push([nx, ny]); }
      });
      if (c[0] > 3 && c[1] > 3 && c[0] < W - 5 && c[1] < H - 5 && busy.every(function (o) { return Math.hypot(o.x - c[0], o.y - c[1]) >= 3; })) best = c;
    }
    var p = seen[best[0] + ',' + best[1]][0];
    back = seen[p[0] + ',' + p[1]][0] || p;
    return { at: best, back: back };
  }

  Object.keys(LAIRS).forEach(function (boss) { var L = LAIRS[boss]; lair(boss, L[0], L[1], L[2], boss === 'nyx' ? 'torre' : L[0]); });
  function lair(boss, where, title, wall, theme) {
    var L = [where, title, wall], id = 'covil_' + boss, parent = M[L[0]], w = 26, h = 22, g = [], x, y;
    for (y = 0; y < h; y++) {
      g.push([]);
      for (x = 0; x < w; x++) g[y].push(Math.hypot((x - 12.5) / 11.5, (y - 10.5) / 9.8) < 1 ? '.' : L[2]);
    }
    for (y = 4; y < 19; y++) g[y][12] = g[y][13] = 'd';
    [[7, 7], [18, 7], [6, 13], [19, 13]].forEach(function (c) {
      g[c[1]][c[0]] = boss === 'dragao' ? 'L' : 'R';
      if (boss === 'dragao') g[c[1]][c[0] + 1] = g[c[1] + 1][c[0]] = 'L';
    });
    var e = entrance(parent);
    parent.portals.push({ x: e.at[0], y: e.at[1], to: id, tx: 12, ty: 15, lair: boss, requiresFlag: 'key_' + boss, secret: boss === 'nyx' });
    M[id] = { w: w, h: h, tiles: g.map(function (r) { return r.join(''); }), start: { x: 12, y: 15 }, theme: theme, lair: boss,
      bossAt: { x: 13, y: 7 }, portals: [{ x: 12, y: 18, to: L[0], tx: e.back[0], ty: e.back[1] }, { x: 13, y: 18, to: L[0], tx: e.back[0], ty: e.back[1] }],
      npcs: [], chests: [], houses: [], lamps: [[9, 5], [16, 5], [4, 10], [21, 10], [8, 16], [17, 16]] };
    G.data.lore.areas[id] = { name: L[1] };
    G.data.levels[L[0]].spawns = G.data.levels[L[0]].spawns.filter(function (s) { return s.monster !== boss; });
    G.data.levels[id] = { spawns: [{ monster: boss, count: 1 }] };
  }

  /* arena do evento global (sala separada) */
  (function () {
    var w = 26, h = 22, g = [], x, y;
    for (y = 0; y < h; y++) {
      g.push([]);
      for (x = 0; x < w; x++) g[y].push(Math.hypot((x - 12.5) / 12, (y - 10.5) / 10.2) < 1 ? '.' : '#');
    }
    M.evento = { w: w, h: h, tiles: g.map(function (r) { return r.join(''); }), start: { x: 12, y: 16 }, theme: 'torre', lair: 'colosso',
      bossAt: { x: 13, y: 7 }, portals: [{ x: 12, y: 19, to: 'vila', tx: 25, ty: 18 }, { x: 13, y: 19, to: 'vila', tx: 25, ty: 18 }],
      npcs: [], chests: [], houses: [], lamps: [[6, 6], [19, 6], [4, 12], [21, 12], [8, 17], [17, 17]] };
    G.data.lore.areas.evento = { name: 'Arena do Colosso' };
    G.data.levels.evento = { spawns: [] };
  })();

  /* terras novas: cada uma tem um portal na área anterior (chamado por chapters.js) */
  G.addLand = function (c) {
    var m = make(c.id, { seed: c.gen.seed, chests: 2, npcs: [c.npc[0]], links: {}, blobs: c.gen.blobs, edge: c.gen.edge });
    var parent = M[c.from], e = entrance(parent), back = entrance(m);
    parent.portals.push({ x: e.at[0], y: e.at[1], to: c.id, tx: MX, ty: MY + 2, requiresFlag: c.gate, secret: true });
    M[c.id] = m;
    m.portals.push({ x: MX - 3, y: MY + 3, to: c.from, tx: e.back[0], ty: e.back[1] });
    m.tiles[MY + 3] = m.tiles[MY + 3].slice(0, MX - 3) + 'd' + m.tiles[MY + 3].slice(MX - 2);
    lair(c.boss[0], c.id, c.lairName, c.boss[0] === 'devorador' || c.boss[0] === 'kraken' ? '#' : 'R', c.id);
  };

  function p(name, emoji, desc, mp, cd, lv, type, power, range, color) {
    return { name: name, emoji: emoji, desc: desc, mp: mp, cooldown: cd, minLevel: lv, type: type, power: power, range: range, color: color };
  }
  G.data.powers = {
    golpe_luz: p('Golpe de Luz', '✨', 'Raio de luz na direção em que você olha.', 4, 1.5, 1, 'projectile', 1.3, 5, '#ffe27a'),
    bola_fogo: p('Bola de Fogo', '🔥', 'Esfera de fogo forte e de longo alcance.', 9, 3, 4, 'projectile', 2.2, 7, '#ff7a2f'),
    cura: p('Cura', '💚', 'Recupera 35% da vida máxima.', 12, 8, 6, 'heal', 0.35, 0, '#5ee38a'),
    investida: p('Investida', '💨', 'Avança velozmente, ferindo quem estiver no caminho.', 8, 4, 9, 'dash', 1.8, 3, '#7ad7ff'),
    tempestade: p('Tempestade', '⚡', 'Raios atingem todos ao seu redor.', 22, 10, 13, 'area', 2.6, 4, '#b99cff'),
    raio: p('Raio em Cadeia', '⚡', 'Um raio salta entre até 6 inimigos.', 26, 7, 16, 'chain', 2.4, 6, '#fff27a'),
    gelo: p('Nova de Gelo', '❄️', 'Congela e fere tudo ao redor.', 30, 12, 20, 'freeze', 1.8, 4.5, '#9fe8ff'),
    escudo: p('Escudo da Aurora', '🛡️', 'Nada fere você por 4 segundos.', 35, 20, 25, 'shield', 4, 0, '#ffd95a'),
    furia: p('Fúria', '🔥', 'Ataque 80% mais forte por 8 segundos.', 35, 24, 30, 'fury', 8, 0, '#ff5a3a'),
    meteoro: p('Meteoro', '☄️', 'Uma rocha em chamas cai no inimigo mais próximo.', 50, 14, 38, 'meteor', 7, 8, '#ff8a2a'),
    vortice: p('Vórtice', '🌀', 'Puxa os inimigos para um buraco de estrelas.', 60, 18, 50, 'vortex', 1.2, 5, '#b46bff'),
    laminas: p('Lâminas Giratórias', '⚔️', 'Espadas de luz giram ao seu redor por 7 segundos.', 70, 22, 62, 'orbit', 1.1, 2, '#7affd6'),
    supernova: p('Supernova', '🌟', 'A luz de mil auroras explode de uma vez.', 120, 40, 80, 'area', 9, 7, '#fff0a0')
  };
})();
