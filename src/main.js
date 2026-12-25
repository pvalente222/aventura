/* main.js: ponto de entrada */
(function () {
  'use strict';

  var G = window.G;
  var booted = false;

  // uma falha em um modulo opcional nao deve impedir o jogo de abrir
  function run(mod, fn) {
    try {
      if (G[mod] && G[mod][fn]) G[mod][fn]();
    } catch (e) {
      console.error('Falha em G.' + mod + '.' + fn, e);
    }
  }

  function boot() {
    if (booted) return;
    booted = true;
    run('ui', 'init');
    run('shop', 'init');
    run('online', 'init');
    run('arena', 'init');
    run('social', 'init');
    run('ui', 'showTitle');
  }

  // iPhone: bloqueia o zoom por dois toques e por pinça
  var lastTap = 0;
  document.addEventListener('touchend', function (e) {
    var now = Date.now(), quick = now - lastTap < 350;
    lastTap = now;
    if (quick && !(e.target.closest && e.target.closest('button,input,textarea,a,.cinema'))) e.preventDefault();
  }, { passive: false });
  ['dblclick', 'gesturestart', 'gesturechange'].forEach(function (ev) {
    document.addEventListener(ev, function (e) { e.preventDefault(); }, { passive: false });
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
