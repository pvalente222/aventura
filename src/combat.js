(function () {
  'use strict';
  var G = window.G = window.G || { data: {} };

  var TILE = 32;
  var BASIC_CD = 0.4, BASIC_RANGE = 1.3;
  var INVULN = 0.8;
  var CONTACT_DIST = 0.75, CONTACT_CD = 1.0;
  var AGGRO = 5, LEASH = 8, AGGRO_HIT_TIME = 4;
  var RESPAWN = 15, SAFE_DIST = 5;

  var enemies = [], cooldowns = {}, buffs = { shield: 0, fury: 0, orbit: 0 }, fields = [];
  var projectiles = [], effects = [], respawns = [];
  var mapId = null, invuln = 0, dead = false;

  function emit(ev, p) { if (G.bus) G.bus.emit(ev, p); }
  function toast(msg) { emit('toast', msg); }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function monsterDef(id) { return (G.data.monsters || {})[id]; }
  function mapDef(id) { return (G.data.maps || {})[id]; }

  function walkable(x, y) {
    if (G.engine && G.engine.walkable) return !!G.engine.walkable(x, y);
    var m = mapDef(mapId);
    if (!m) return true;
    var row = m.tiles[Math.floor(y)];
    var c = row && row[Math.floor(x)];
    return c === '.' || c === ',' || c === 'd';
  }

  function fits(x, y, r) {
    return walkable(x - r, y - r) && walkable(x + r, y - r) &&
           walkable(x - r, y + r) && walkable(x + r, y + r);
  }

  // Move com deslizamento nas paredes; devolve false se ficou totalmente preso.
  function move(o, dx, dy, r) {
    var moved = false;
    if (dx && fits(o.x + dx, o.y, r)) { o.x += dx; moved = true; }
    if (dy && fits(o.x, o.y + dy, r)) { o.y += dy; moved = true; }
    return moved;
  }

  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  function clearLine(a, b) {
    var n = Math.ceil(dist(a, b) / 0.25);
    for (var i = 1; i < n; i++) {
      var t = i / n;
      if (!walkable(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
    }
    return true;
  }

  function facing() {
    var f = G.state && G.state.facing;
    var x = f ? num(f.x, 0) : 0, y = f ? num(f.y, 0) : 0;
    var l = Math.hypot(x, y);
    return l ? { x: x / l, y: y / l } : { x: 0, y: 1 };
  }

  function text(x, y, str, color, size) {
    effects.push({ kind: 'text', x: x, y: y, str: String(str), color: color || '#fff', size: size || 13, t: 0, dur: 0.8 });
  }
  function ring(x, y, r, color, dur) {
    effects.push({ kind: 'ring', x: x, y: y, r: r, color: color, t: 0, dur: dur || 0.35 });
  }

  function isBossDefeated(id) {
    var s = G.state;
    return !!(s && s.flags && s.flags['boss_' + id]);
  }

  // Posições livres: tiles andáveis, fora de portais e longe do jogador.
  function findSpot() {
    var m = mapDef(mapId), s = G.state;
    if (!m || !s) return null;
    var best = null, bestD = -1, list = [];
    for (var ty = 0; ty < m.h; ty++) {
      for (var tx = 0; tx < m.w; tx++) {
        var p = { x: tx + 0.5, y: ty + 0.5 };
        if (!fits(p.x, p.y, 0.35)) continue;
        if ((m.portals || []).some(function (o) { return Math.abs(o.x - tx) <= 2 && Math.abs(o.y - ty) <= 2; })) continue;
        var d = dist(p, s);
        if (enemies.some(function (e) { return dist(e, p) < 1.5; })) continue;
        if (d >= SAFE_DIST) list.push(p);
        if (d > bestD) { bestD = d; best = p; }
      }
    }
    return list.length ? list[Math.floor(Math.random() * list.length)] : best;
  }

  function spawn(id) {
    var d = monsterDef(id);
    if (!d || (d.boss && isBossDefeated(id))) return false;
    var at = d.boss && G.data.maps[mapId] && G.data.maps[mapId].bossAt;
    var p = at ? { x: at.x, y: at.y } : findSpot();
    if (!p) return false;
    var elite = !d.boss && Math.random() < 0.08;
    if (elite) d = Object.assign({}, d, { name: 'Campeão ' + d.name, hp: d.hp * 3, atk: Math.round(d.atk * 1.25), xp: d.xp * 3, gold: d.gold * 4 });
    enemies.push({
      elite: elite, id: id, def: d, boss: !!d.boss,
      name: d.name || id, emoji: d.emoji || '👾',
      x: p.x, y: p.y, homeX: p.x, homeY: p.y,
      hp: num(d.hp, 20), maxHp: num(d.hp, 20),
      r: d.boss ? 0.45 : 0.32,
      hitCd: 0.5, flash: 0, aggro: 0, wx: 0, wy: 0, wt: 0
    });
    return true;
  }

  function reset(id) {
    mapId = id || (G.state && G.state.mapId);
    enemies.length = 0;
    projectiles.length = 0;
    effects.length = 0;
    respawns.length = 0;
    for (var k in cooldowns) delete cooldowns[k];
    fields.length = 0;
    buffs.shield = buffs.fury = buffs.orbit = 0;
    invuln = 1;
    dead = false;
    var lv = (G.data.levels || {})[mapId];
    if (!lv || !G.state) return;
    (lv.spawns || []).forEach(function (sp) {
      var d = monsterDef(sp.monster);
      if (!d) return;
      var n = d.boss ? 1 : num(sp.count, 1);
      for (var i = 0; i < n; i++) spawn(sp.monster);
    });
  }

  function damageEnemy(e, raw) {
    if (e.hp <= 0) return;
    var crit = Math.random() < num(G.state && G.state.crit, 0);
    var dmg = Math.max(1, Math.round((raw * (crit ? 1.8 : 1) - num(e.def.def, 0)) * (0.9 + Math.random() * 0.2)));
    if (e.onHit) { e.flash = 0.15; text(e.x, e.y - 0.4, crit ? dmg + '!' : dmg, '#ffe066', crit ? 19 : undefined); e.onHit(dmg); return; }
    e.hp -= dmg;
    e.flash = 0.15;
    e.aggro = AGGRO_HIT_TIME;
    text(e.x, e.y - 0.4, crit ? dmg + '!' : dmg, '#ffe066', crit ? 19 : undefined);
    if (e.hp <= 0) kill(e);
  }

  function kill(e) {
    var i = enemies.indexOf(e);
    if (i < 0) return;
    enemies.splice(i, 1);
    var s = G.state, d = e.def, prog = G.prog || {};
    if (!s) return;
    s.kills = s.kills || {};
    s.kills[e.id] = (s.kills[e.id] || 0) + 1;
    ring(e.x, e.y, 0.8, '#ffffff');
    emit('kill', { id: e.id, xp: num(d.xp, 0), x: e.x, y: e.y, boss: e.boss, elite: e.elite });

    var mult = G.shop && G.shop.goldMult ? num(G.shop.goldMult(), 1) : 1;
    var gold = Math.round(num(d.gold, 0) * 0.4 * mult * (1 + num(s.luck, 0)));
    s.gold = num(s.gold, 0) + gold;
    if (gold) text(e.x, e.y - 0.8, '+' + gold + ' 🪙', '#ffd23f');

    var items = (G.data.progression || {}).items || {};
    (d.drops || []).forEach(function (dr) {
      if (Math.random() >= num(dr.chance, 0)) return;
      if (prog.addItem) prog.addItem(dr.item, 1);
      else { s.inventory = s.inventory || {}; s.inventory[dr.item] = (s.inventory[dr.item] || 0) + 1; }
      var it = items[dr.item] || {};
      toast('Você obteve ' + (it.emoji ? it.emoji + ' ' : '') + (it.name || dr.item) + '!');
    });

    if (d.boss) {
      s.flags = s.flags || {};
      s.flags['boss_' + e.id] = true;
    } else if (!e.temp) {
      respawns.push({ id: e.id, t: RESPAWN });
    }

    // XP depois das flags e itens: subir de nível pode depender dos drops.
    if (prog.addXp) prog.addXp(num(d.xp, 0));
    else s.xp = num(s.xp, 0) + num(d.xp, 0);

    if (d.boss) {
      toast(e.name + ' foi derrotado!');
      emit('boss', e.id);
    }
    if (G.save) G.save();
    emit('stats');
  }

  function attack() {
    var s = G.state;
    if (!s || dead || s.hp <= 0 || cooldowns.basic > 0) return false;
    cooldowns.basic = BASIC_CD;
    var f = facing();
    effects.push({ kind: 'slash', x: s.x, y: s.y, a: Math.atan2(f.y, f.x), t: 0, dur: 0.18 });
    enemies.slice().forEach(function (e) {
      var dx = e.x - s.x, dy = e.y - s.y, d = Math.hypot(dx, dy);
      if (d > BASIC_RANGE + e.r) return;
      // Cone de ~140 graus; inimigo colado sempre é atingido.
      if (d > 0.6 && (dx * f.x + dy * f.y) / d < 0.34) return;
      if (!clearLine(s, e)) return;
      damageEnemy(e, num(s.atk, 5) * might());
      if (!e.boss && e.hp > 0 && d > 0) move(e, dx / d * 0.35, dy / d * 0.35, e.r);
    });
    return true;
  }

  function cast(powerId) {
    var s = G.state, p = (G.data.powers || {})[powerId];
    if (!s || !p || dead || s.hp <= 0) return false;
    if (!s.powers || s.powers.indexOf(powerId) < 0) return false;
    if (cooldowns[powerId] > 0) return false;
    if (num(s.level, 1) < num(p.minLevel, 1)) { toast('Requer nível ' + p.minLevel + '.'); return false; }
    var cost = num(p.mp, 0);
    if (num(s.mp, 0) < cost) { toast('MP insuficiente!'); return false; }
    var color = p.color || '#9cf', range = num(p.range, 3), dmg = num(s.atk, 5) * num(p.power, 1) * might();
    var f = facing();

    if (p.type === 'projectile') {
      projectiles.push({ x: s.x, y: s.y, vx: f.x * 9, vy: f.y * 9, left: range, dmg: dmg, color: color, emoji: p.emoji });
    } else if (p.type === 'area') {
      ring(s.x, s.y, range, color, 0.5);
      enemies.slice().forEach(function (e) {
        if (dist(e, s) <= range + e.r) damageEnemy(e, dmg);
      });
    } else if (p.type === 'heal') {
      if (s.hp >= s.maxHp) { toast('Seu HP já está cheio.'); return false; }
      var amt = Math.min(s.maxHp - s.hp, Math.max(1, Math.round(s.maxHp * num(p.power, 0.3))));
      s.hp += amt;
      text(s.x, s.y - 0.5, '+' + amt, '#6f6', 15);
      ring(s.x, s.y, 0.9, color);
    } else if (p.type === 'dash') {
      var hit = [];
      for (var moved = 0; moved < range; moved += 0.2) {
        if (!move(s, f.x * 0.2, f.y * 0.2, 0.3)) break;
        enemies.forEach(function (e) {
          if (hit.indexOf(e) < 0 && dist(e, s) <= 0.8 + e.r) hit.push(e);
        });
        effects.push({ kind: 'dot', x: s.x, y: s.y, color: color, t: 0, dur: 0.3 });
      }
      hit.forEach(function (e) { damageEnemy(e, dmg); });
      invuln = Math.max(invuln, 0.5);
    } else if (p.type === 'chain') {
      var from = { x: s.x, y: s.y }, done = [];
      for (var j = 0; j < 6; j++) {
        var next = nearest(from, j ? 4 : range, done);
        if (!next) break;
        done.push(next);
        effects.push({ kind: 'bolt', x: from.x, y: from.y, tx: next.x, ty: next.y, color: color, t: 0, dur: 0.3 });
        from = { x: next.x, y: next.y };
        damageEnemy(next, dmg);
      }
      if (!done.length) { toast('Nenhum inimigo por perto.'); return false; }
    } else if (p.type === 'freeze') {
      ring(s.x, s.y, range, color, 0.6); ring(s.x, s.y, range * 0.6, '#ffffff', 0.45);
      enemies.slice().forEach(function (e) {
        if (dist(e, s) > range + e.r) return;
        e.frozen = e.boss ? 1.2 : 3;
        damageEnemy(e, dmg);
      });
    } else if (p.type === 'shield' || p.type === 'fury') {
      buffs[p.type] = num(p.power, 4);
      ring(s.x, s.y, 1.4, color, 0.6);
    } else if (p.type === 'meteor') {
      var aim = nearest(s, range, []) || { x: s.x + f.x * 4, y: s.y + f.y * 4 };
      fields.push({ kind: 'meteor', x: aim.x, y: aim.y, t: 0, dur: 0.8, dmg: dmg, r: 2.8, color: color });
    } else if (p.type === 'vortex') {
      fields.push({ kind: 'vortex', x: s.x + f.x * 2.5, y: s.y + f.y * 2.5, t: 0, dur: 3, tick: 0, dmg: dmg, r: range, color: color });
    } else if (p.type === 'orbit') {
      buffs.orbit = 7;
      fields.push({ kind: 'orbit', t: 0, dur: 7, tick: 0, dmg: dmg, r: range, color: color });
    } else {
      return false;
    }
    s.mp -= cost;
    cooldowns[powerId] = num(p.cooldown, 1) * (1 - num(s.cdr, 0));
    emit('stats');
    return true;
  }

  function might() { return buffs.fury > 0 ? 1.8 : 1; }
  function nearest(from, max, skip) {
    var best = null, bd = max;
    enemies.forEach(function (e) { var d = dist(e, from); if (d < bd && skip.indexOf(e) < 0) { bd = d; best = e; } });
    return best;
  }
  function updateFields(dt) {
    var s = G.state;
    for (var k in buffs) buffs[k] = Math.max(0, buffs[k] - dt);
    for (var i = fields.length - 1; i >= 0; i--) {
      var f = fields[i];
      f.t += dt; f.tick -= dt;
      if (f.kind === 'orbit') { f.x = s.x; f.y = s.y; }
      if (f.kind === 'vortex') enemies.forEach(function (e) {
        var d = dist(e, f);
        if (!e.boss && d < f.r && d > 0.3) move(e, (f.x - e.x) / d * 3 * dt, (f.y - e.y) / d * 3 * dt, e.r);
      });
      if (f.kind !== 'meteor' && f.tick <= 0) {
        f.tick = 0.5;
        enemies.slice().forEach(function (e) { if (dist(e, f) <= (f.kind === 'orbit' ? f.r : f.r * 0.6) + e.r) damageEnemy(e, f.dmg); });
      }
      if (f.t >= f.dur) {
        if (f.kind === 'meteor') {
          ring(f.x, f.y, f.r, f.color, 0.6); ring(f.x, f.y, f.r * 0.6, '#ffd23f', 0.45);
          enemies.slice().forEach(function (e) { if (dist(e, f) <= f.r + e.r) damageEnemy(e, f.dmg); });
        }
        fields.splice(i, 1);
      }
    }
  }
  function hurtPlayer(e) {
    var s = G.state;
    if (buffs.shield > 0) return;
    var atk = num(e.def.atk, 5), def = num(s.def, 0);
    var dmg = Math.max(1, Math.round(Math.max(atk - def, atk * 0.2) * (0.9 + Math.random() * 0.2)));
    s.hp = Math.max(0, s.hp - dmg);
    invuln = INVULN;
    text(s.x, s.y - 0.4, '-' + dmg, '#ff6b6b', 15);
    emit('stats');
    if (s.hp <= 0 && !dead) {
      dead = true;
      projectiles.length = 0;
      emit('death');
    }
  }

  function updateEnemy(e, dt) {
    var s = G.state;
    e.flash -= dt;
    if (e.frozen > 0) { e.frozen -= dt; return; }
    e.hitCd -= dt; e.aggro -= dt;
    var d = dist(e, s), speed = num(e.def.speed, 1.5), dx = 0, dy = 0;
    var chase = e.aggro > 0 || (d < (e.boss ? AGGRO + 1 : AGGRO) && clearLine(e, s));
    if (chase && d < LEASH + 2) {
      if (d > 0.45) { dx = (s.x - e.x) / d; dy = (s.y - e.y) / d; }
    } else if (dist(e, { x: e.homeX, y: e.homeY }) > 3) {
      var h = Math.hypot(e.homeX - e.x, e.homeY - e.y);
      dx = (e.homeX - e.x) / h * 0.6; dy = (e.homeY - e.y) / h * 0.6;
    } else {
      e.wt -= dt;
      if (e.wt <= 0) {
        e.wt = 1 + Math.random() * 2;
        var a = Math.random() * Math.PI * 2, idle = Math.random() < 0.4;
        e.wx = idle ? 0 : Math.cos(a) * 0.35;
        e.wy = idle ? 0 : Math.sin(a) * 0.35;
      }
      dx = e.wx; dy = e.wy;
    }
    if (dx || dy) {
      var step = speed * dt;
      if (!move(e, dx * step, dy * step, e.r)) {
        // Preso numa quina: tenta contornar pela perpendicular.
        if (!move(e, -dy * step, dx * step, e.r)) move(e, dy * step, -dx * step, e.r);
        e.wt = 0;
      }
    }
    if (e.hitCd <= 0 && invuln <= 0 && dist(e, s) <= CONTACT_DIST + (e.r - 0.32)) {
      e.hitCd = CONTACT_CD;
      hurtPlayer(e);
    }
  }

  function updateProjectiles(dt) {
    for (var i = projectiles.length - 1; i >= 0; i--) {
      var p = projectiles[i], done = false;
      var total = Math.hypot(p.vx, p.vy) * dt;
      var steps = Math.max(1, Math.ceil(total / 0.2));
      for (var k = 0; k < steps && !done; k++) {
        p.x += p.vx * dt / steps;
        p.y += p.vy * dt / steps;
        p.left -= total / steps;
        var target = null;
        for (var j = 0; j < enemies.length; j++) {
          if (dist(enemies[j], p) <= enemies[j].r + 0.25) { target = enemies[j]; break; }
        }
        if (target) damageEnemy(target, p.dmg);
        if (target || p.left <= 0 || !walkable(p.x, p.y)) {
          done = true;
          ring(p.x, p.y, 0.5, p.color, 0.2);
        }
      }
      if (done) projectiles.splice(i, 1);
    }
  }

  function update(dt) {
    var s = G.state;
    dt = Math.min(num(dt, 0), 0.05);
    if (!s || dt <= 0) return;
    for (var k in cooldowns) {
      cooldowns[k] -= dt;
      if (cooldowns[k] <= 0) delete cooldowns[k];
    }
    for (var i = effects.length - 1; i >= 0; i--) {
      effects[i].t += dt;
      if (effects[i].t >= effects[i].dur) effects.splice(i, 1);
    }
    if (dead) {
      if (s.hp <= 0) return;
      dead = false;
      invuln = 1;
    }
    invuln -= dt;
    updateProjectiles(dt);
    updateFields(dt);
    for (var r = respawns.length - 1; r >= 0; r--) {
      respawns[r].t -= dt;
      if (respawns[r].t <= 0) {
        if (spawn(respawns[r].id)) respawns.splice(r, 1);
        else respawns[r].t = 3;
      }
    }
    var list = enemies.slice();
    for (var n = 0; n < list.length && !dead; n++) updateEnemy(list[n], dt);
  }

  function spawnCustom(id, def, x, y) {
    var e = { id: id, def: def, boss: !!def.boss, name: def.name, x: x, y: y, homeX: x, homeY: y,
      hp: def.hp, maxHp: def.hp, r: def.boss ? 0.6 : 0.32, hitCd: 1, flash: 0, aggro: 9999, wx: 0, wy: 0, wt: 0 };
    enemies.push(e);
    return e;
  }
  function remove(e) { var i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1); }
  /* golpe em área: tira uma fração da vida máxima */
  function strike(frac) {
    var s = G.state;
    if (!s || dead || s.hp <= 0 || buffs.shield > 0) return;
    var dmg = Math.round(s.maxHp * frac);
    s.hp = Math.max(0, s.hp - dmg);
    text(s.x, s.y - 0.4, '-' + dmg, '#ff6b6b', 17);
    emit('stats');
    if (s.hp <= 0) { dead = true; projectiles.length = 0; emit('death'); }
  }

  G.combat = {
    buffs: buffs, fields: fields, spawnCustom: spawnCustom, remove: remove, strike: strike, ring: ring,
    reset: reset, update: update, attack: attack, cast: cast,
    enemies: enemies, cooldowns: cooldowns, projectiles: projectiles, effects: effects, damage: damageEnemy
  };
})();
