/* voice.js: voz das falas, usando a voz em português do próprio aparelho */
(function () {
  'use strict';
  var G = window.G, syn = window.speechSynthesis, primed = false, current = null;

  // cada tipo de personagem tem um tom e um ritmo
  var WHO = {
    narrador: [0.9, 0.98], homem: [0.85, 1.02], mulher: [1.25, 1.03], velho: [0.65, 0.9], crianca: [1.7, 1.08],
    heroi_m: [1.05, 1.05], heroi_f: [1.35, 1.05], monstro: [0.3, 0.82], vilao: [0.55, 0.9], lia: [1.6, 0.98]
  };
  function voices() {
    var all = syn.getVoices().filter(function (v) { return /^pt/i.test(v.lang); });
    all.sort(function (a, b) { return /BR/i.test(b.lang) - /BR/i.test(a.lang); });
    return all;
  }
  function enabled() { return !!syn && G.sound.prefs.voz !== false; }
  function say(text, who, done) {
    if (!enabled()) return false;
    stop();
    var clean = String(text).replace(/[^\p{L}\p{N}\p{P}\p{Zs}]/gu, '').replace(/"/g, '').trim();
    if (!clean) return false;
    var u = new window.SpeechSynthesisUtterance(clean), p = WHO[who] || WHO.narrador, v = voices()[0];
    u.lang = v ? v.lang : 'pt-BR';
    if (v) u.voice = v;
    u.pitch = p[0]; u.rate = p[1]; u.volume = 1;
    u.onend = function () { if (current === u && done) done(); };
    current = u;
    syn.speak(u);
    return true;
  }
  function stop() { current = null; if (syn) syn.cancel(); }
  function npc(name) {
    var all = G.data.lore.npcs;
    for (var id in all) if (all[id].name === name) {
      if (id === 'anciao' || id === 'eremita' || id === 'xama') return 'velho';
      if (id === 'pipa' || id === 'crianca') return 'crianca';
      if (id === 'lia') return 'lia';
      return all[id].look && all[id].look.body === 'f' ? 'mulher' : 'homem';
    }
    return 'narrador';
  }
  // o iPhone só libera a voz depois de um toque
  function prime() {
    if (primed || !syn) return;
    primed = true;
    voices();
    var u = new window.SpeechSynthesisUtterance(' '); u.volume = 0; syn.speak(u);
  }
  window.addEventListener('touchend', prime, true);
  window.addEventListener('click', prime, true);
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
  G.voice = { say: say, stop: stop, npc: npc };
})();
