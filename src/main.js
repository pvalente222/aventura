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
    run('ui', 'showTitle');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
