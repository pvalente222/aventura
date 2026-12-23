/* sound.js: efeitos e música gerados na hora (sem arquivos) */
(function () {
  'use strict';
  var G = window.G, ac = null, out = null, musicT = null, step = 0;
  var prefs = { sfx: true, music: true, voz: true };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem('aurora.som'))); } catch (e) { /* padrão */ }

  function start() {
    // no iPhone, 'playback' faz o jogo tocar mesmo com o botão de silencioso ligado
    try { if (navigator.audioSession) navigator.audioSession.type = prefs.sfx || prefs.music ? 'playback' : 'auto'; } catch (e) { /* navegador sem suporte */ }
    if (!ac) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      ac = new A(); out = ac.createGain(); out.gain.value = 1.6;
      var comp = ac.createDynamicsCompressor(); // mais volume sem estourar o alto-falante do celular
      out.connect(comp); comp.connect(ac.destination);
      music();
    }
    if (ac.state !== 'running' && !document.hidden) ac.resume();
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
    talk: function () { tone(440, 0.07, 'square', 0.07, 520); tone(560, 0.07, 'square', 0.07, 480, 0.09); tone(500, 0.09, 'square', 0.07, 620, 0.18); },
    open: function () { tone(300, 0.14, 'triangle', 0.14, 900); },
    portal: function () { tone(200, 0.6, 'sine', 0.22, 1200); tone(205, 0.6, 'triangle', 0.1, 1250, 0.08); },
    mission: function () { [659, 784, 988, 1319].forEach(function (f, i) { tone(f, i === 3 ? 0.5 : 0.15, 'triangle', 0.2, null, i * 0.12); }); },
    pet: function () { tone(700, 0.12, 'sine', 0.2, 1400); tone(900, 0.18, 'sine', 0.2, 1800, 0.14); },
    death: function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.35, 'triangle', 0.18, null, i * 0.2); }); },
    boss: function () { [98, 98, 147, 196].forEach(function (f, i) { tone(f, 0.4, 'sawtooth', 0.14, null, i * 0.18); }); },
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
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function (ev) { window.addEventListener(ev, start, true); });
  document.addEventListener('visibilitychange', function () { if (ac) { if (document.hidden) ac.suspend(); else ac.resume(); } });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button')) play('click'); }, true);
  G.sound = { play: play, toggle: toggle, prefs: prefs };
})();
