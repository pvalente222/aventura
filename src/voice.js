/* voice.js: voz das falas, usando a voz em português do próprio aparelho */
(function () {
  'use strict';
  var G = window.G, syn = window.speechSynthesis, primed = false, current = null;

  // cada personagem: [gênero da voz, tom, ritmo]. Tons perto de 1 soam como gente; extremos soam como robô.
  var WHO = {
    narrador: ['f', 0.97, 0.95], heroi_m: ['m', 1.04, 1.02], heroi_f: ['f', 1.08, 1.02],
    anciao: ['m', 0.86, 0.9], ferreira: ['f', 0.95, 1.03], pipa: ['f', 1.1, 1.05], mercador: ['m', 1.05, 1.08],
    crianca: ['f', 1.25, 1.04], guarda: ['m', 0.88, 1.02], fazendeira: ['f', 0.93, 0.97], apicultor: ['m', 0.94, 0.92],
    pescador: ['m', 0.84, 0.88], marinheira: ['f', 0.92, 1.05], viajante: ['f', 1.04, 1], druida: ['m', 0.88, 0.9],
    bruxa: ['f', 1.12, 0.9], eremita: ['m', 0.9, 0.92], minerador: ['m', 0.96, 1.04], montanhista: ['f', 1.02, 1.08],
    xama: ['m', 0.82, 0.88], ferreiro_fogo: ['m', 0.82, 0.98], cavaleiro_nobre: ['m', 0.97, 0.96], lia: ['f', 1.18, 0.95],
    golem_pedra: ['m', 0.72, 0.82], yeti: ['m', 0.76, 0.88], dragao: ['m', 0.7, 0.86], rei_sombrio: ['m', 0.8, 0.88], morvan: ['m', 0.86, 0.92]
  };
  var MEN = /felipe|daniel|antonio|ricardo|thiago|male(?!.*female)|masculin/i;
  /* vozes "de brinquedo" do iPhone, que soam robóticas */
  var TOY = /eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley|eloquence|albert|zarvox|trinoids|whisper/i;
  function score(v, gender) {
    var id = v.name + ' ' + (v.voiceURI || '');
    return (/BR/i.test(v.lang) ? 40 : 0) - (TOY.test(id) ? 30 : 0) + (/premium/i.test(id) ? 9 : /enhanced|aprimorad|natural|neural/i.test(id) ? 7 : /google/i.test(id) ? 4 : 0) +
      ((MEN.test(id) && !/female/i.test(id)) === (gender === 'm') ? 3 : 0);
  }
  function pick(gender) {
    return syn.getVoices().filter(function (v) { return /^pt/i.test(v.lang); }).sort(function (a, b) { return score(b, gender) - score(a, gender); })[0];
  }
  function enabled() { return !!syn && G.sound.prefs.voz !== false; }
  function say(text, who, done) {
    if (!enabled()) return false;
    stop();
    var clean = String(text).replace(/[^\p{L}\p{N}\p{P}\p{Zs}]/gu, '').replace(/"/g, '').trim();
    if (!clean) return false;
    var p = WHO[who] || WHO.narrador, v = pick(p[0]), parts = clean.match(/[^.!?]+[.!?]*/g) || [clean], i = 0;
    var turn = current = {};
    /* uma frase por vez, com uma pequena pausa, como alguém respirando */
    (function next() {
      if (current !== turn) return;
      if (i >= parts.length) { if (done) done(); return; }
      var u = new window.SpeechSynthesisUtterance(parts[i++].trim());
      u.lang = v ? v.lang : 'pt-BR';
      if (v) u.voice = v;
      u.pitch = p[1]; u.rate = p[2]; u.volume = 1;
      u.onend = function () { setTimeout(next, 220); };
      turn.u = u;
      syn.speak(u);
    })();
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
    syn.getVoices();
    var u = new window.SpeechSynthesisUtterance(' '); u.volume = 0; syn.speak(u);
  }
  window.addEventListener('touchend', prime, true);
  window.addEventListener('click', prime, true);
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
  G.voice = { say: say, stop: stop, npc: npc };
})();
