/* voice.js: voz das falas, usando a voz em português do próprio aparelho */
(function () {
  'use strict';
  var G = window.G, syn = window.speechSynthesis, primed = false, current = null;

  // cada personagem: [vozes preferidas do aparelho, tom, ritmo]
  var F = 'luciana|francisca|shelley|flo|sandy|female|feminin', M = 'felipe|daniel|reed|eddy|antonio|male|masculin';
  var WHO = {
    narrador: ['luciana|francisca', 0.92, 0.96], heroi_m: ['felipe|reed|' + M, 1.08, 1.06], heroi_f: ['flo|shelley|' + F, 1.32, 1.06],
    anciao: ['grandpa|' + M, 0.7, 0.86], ferreira: ['shelley|' + F, 0.92, 1.08], pipa: ['flo|' + F, 1.38, 1.14], mercador: ['eddy|' + M, 1.15, 1.18],
    crianca: ['sandy|' + F, 1.75, 1.1], guarda: ['rocko|reed|' + M, 0.68, 1.04], fazendeira: ['grandma|' + F, 0.98, 1.0], apicultor: ['grandpa|eddy|' + M, 1.05, 0.88],
    pescador: ['grandpa|rocko|' + M, 0.52, 0.82], marinheira: ['shelley|' + F, 0.8, 1.12], viajante: ['flo|' + F, 1.15, 1.02], druida: ['reed|' + M, 0.6, 0.84],
    bruxa: ['grandma|' + F, 1.55, 0.88], eremita: ['grandpa|' + M, 0.86, 0.92], minerador: ['rocko|' + M, 0.9, 1.12], montanhista: ['sandy|' + F, 1.05, 1.16],
    xama: ['eddy|' + M, 0.48, 0.8], ferreiro_fogo: ['rocko|' + M, 0.35, 0.98], cavaleiro_nobre: ['reed|' + M, 0.98, 0.96], lia: ['sandy|flo|' + F, 1.9, 0.95],
    golem_pedra: ['rocko|' + M, 0.1, 0.68], yeti: ['grandpa|' + M, 0.2, 0.9], dragao: ['reed|' + M, 0.05, 0.78], rei_sombrio: ['daniel|grandpa|' + M, 0.42, 0.8], morvan: ['eddy|rocko|' + M, 0.62, 0.86]
  };
  function voices() {
    var all = syn.getVoices().filter(function (v) { return /^pt/i.test(v.lang); });
    all.sort(function (a, b) { return /BR/i.test(b.lang) - /BR/i.test(a.lang); });
    return all;
  }
  /* procura a voz preferida; sem ela, distribui entre as vozes que o aparelho tiver */
  function pick(prefs, who) {
    var all = voices(), names = prefs.split('|');
    for (var i = 0; i < names.length; i++)
      for (var j = 0; j < all.length; j++)
        // 'male' não pode casar com 'female'
        if (new RegExp('(^|[^a-z])' + names[i], 'i').test(all[j].name)) return all[j];
    var n = 0;
    for (var k = 0; k < String(who).length; k++) n += String(who).charCodeAt(k);
    return all[n % (all.length || 1)];
  }
  function enabled() { return !!syn && G.sound.prefs.voz !== false; }
  function say(text, who, done) {
    if (!enabled()) return false;
    stop();
    var clean = String(text).replace(/[^\p{L}\p{N}\p{P}\p{Zs}]/gu, '').replace(/"/g, '').trim();
    if (!clean) return false;
    var u = new window.SpeechSynthesisUtterance(clean), p = WHO[who] || WHO.narrador, v = pick(p[0], who);
    u.lang = v ? v.lang : 'pt-BR';
    if (v) u.voice = v;
    u.pitch = p[1]; u.rate = p[2]; u.volume = 1;
    u.onend = function () { if (current === u && done) done(); };
    current = u;
    syn.speak(u);
    return true;
  }
  function stop() { current = null; if (syn) syn.cancel(); }
  function npc(name) {
    var all = G.data.lore.npcs;
    for (var id in all) if (all[id].name === name) return id;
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
