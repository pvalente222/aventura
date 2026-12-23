/* sound.js: efeitos e música gerados na hora (sem arquivos) */
(function () {
  'use strict';
  var G = window.G, ac = null, out = null, musicT = null, step = 0;
  var prefs = { sfx: true, music: true };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem('aurora.som'))); } catch (e) { /* padrão */ }

  function start() {
    if (!ac) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      ac = new A(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
      music();
    }
    if (ac.state === 'suspended' && !document.hidden) ac.resume();
  }
  function tone(f, dur, type, vol, to, delay) {
    if (!ac) return;
    var t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  var SFX = {
    click: function () { tone(520, 0.07, 'triangle', 0.15, 780); },
    attack: function () { tone(330, 0.12, 'sawtooth', 0.09, 90); },
    hit: function () { tone(170, 0.1, 'square', 0.1, 60); },
    hurt: function () { tone(220, 0.25, 'sawtooth', 0.14, 70); },
    spell: function () { tone(400, 0.35, 'sine', 0.2, 1400); tone(600, 0.3, 'triangle', 0.1, 1800, 0.05); },
    coin: function () { tone(988, 0.08, 'square', 0.07); tone(1319, 0.18, 'square', 0.07, null, 0.08); },
    chest: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.3, 'triangle', 0.18, null, i * 0.09); }); },
    level: function () { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.25, 'square', 0.08, null, i * 0.11); }); },
    msg: function () { tone(880, 0.12, 'sine', 0.15, 1100); }
  };
  function play(n) { if (prefs.sfx && SFX[n]) SFX[n](); }
  function music() {
    var SCALE = [262, 294, 330, 392, 440, 523, 587, 659], BASS = [131, 110, 87, 98];
    musicT = setInterval(function () {
      if (!prefs.music || !ac || ac.state !== 'running') return;
      if (step % 8 === 0) tone(BASS[(step / 8) % 4], 2.6, 'sine', 0.12);
      if (step % 2 === 0 || Math.random() < 0.25) tone(SCALE[Math.floor(Math.random() * SCALE.length)], 0.7, 'triangle', 0.045);
      step++;
    }, 340);
  }
  function toggle(k) {
    prefs[k] = !prefs[k];
    try { localStorage.setItem('aurora.som', JSON.stringify(prefs)); } catch (e) { /* sem armazenamento */ }
    return prefs[k];
  }
  ['pointerdown', 'keydown'].forEach(function (ev) { window.addEventListener(ev, start, true); });
  document.addEventListener('visibilitychange', function () { if (ac) { if (document.hidden) ac.suspend(); else ac.resume(); } });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button')) play('click'); }, true);
  G.sound = { play: play, toggle: toggle, prefs: prefs };
})();
