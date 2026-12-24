/* voice.js: voz das falas, usando a voz em português do próprio aparelho */
(function () {
  'use strict';
  var G = window.G, syn = window.speechSynthesis, primed = false, current = null;

  // cada personagem: [gênero, tom, ritmo]. Cada um tem a sua combinação, para ninguém soar igual.
  var WHO = {
    narrador: ['f', 1.0, 0.95], heroi_m: ['m', 1.05, 1.05], heroi_f: ['f', 1.18, 1.05],
    anciao: ['m', 0.78, 0.82], ferreira: ['f', 0.9, 1.08], pipa: ['f', 1.3, 1.1], mercador: ['m', 1.15, 1.2],
    crianca: ['f', 1.65, 1.12], guarda: ['m', 0.75, 1.08], fazendeira: ['f', 0.86, 0.94], apicultor: ['m', 0.95, 0.86],
    pescador: ['m', 0.68, 0.8], marinheira: ['f', 0.82, 1.14], viajante: ['f', 1.22, 1.0], druida: ['m', 0.72, 0.86],
    bruxa: ['f', 1.45, 0.84], eremita: ['m', 0.88, 0.88], minerador: ['m', 1.0, 1.1], montanhista: ['f', 1.1, 1.18],
    xama: ['m', 0.62, 0.78], ferreiro_fogo: ['m', 0.58, 1.02], cavaleiro_nobre: ['m', 1.08, 0.94], lia: ['f', 1.55, 0.98],
    capitao: ['m', 0.82, 0.96], zahra: ['f', 1.04, 1.15], bardo: ['m', 1.25, 0.9], aurel: ['m', 0.66, 0.9], sem_nome: ['f', 0.72, 0.78],
    kraken: ['m', 0.25, 0.68], farao: ['m', 0.5, 0.74], rainha: ['f', 0.75, 0.9], fenix_negra: ['f', 0.5, 0.95], devorador: ['m', 0.15, 0.65],
    golem_pedra: ['m', 0.4, 0.7], yeti: ['m', 0.55, 1.12], dragao: ['m', 0.3, 0.8], rei_sombrio: ['m', 0.7, 0.76], morvan: ['m', 0.92, 0.86], nyx: ['f', 0.6, 0.82]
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
      /* sem voz masculina no aparelho, o tom desce para os homens soarem como homens */
      var male = v && MEN.test(v.name) && !/female/i.test(v.name), pitch = p[1];
      if (p[0] === 'm' && !male) pitch = p[1] * 0.68;
      if (p[0] === 'f' && male) pitch = p[1] * 1.35;
      u.pitch = Math.max(0.1, Math.min(2, pitch)); u.rate = p[2]; u.volume = 1;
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
