/* update.js: avisa e aplica versões novas, inclusive no app instalado */
(function () {
  'use strict';

  var G = window.G, bar = null, last = 0;

  function reload() {
    // no meio do jogo, salva antes de recarregar
    if (!document.querySelector('.layer.title') && G.state && G.save) G.save();
    location.reload();
  }
  function found(v) {
    var tried = null;
    try { tried = sessionStorage.getItem('aurora.versao'); } catch (e) { /* sem armazenamento */ }
    // na tela inicial atualiza sozinho (uma vez por versão, para nunca ficar em laço)
    if (tried !== v && document.querySelector('.layer.title')) {
      try { sessionStorage.setItem('aurora.versao', v); reload(); return; } catch (e) { /* mostra o botão */ }
    }
    if (bar) return;
    bar = document.createElement('button');
    bar.className = 'btn update';
    bar.textContent = '✨ Versão nova! Toque para atualizar';
    bar.onclick = reload;
    document.body.appendChild(bar);
  }
  function check() {
    if (!/^https?:$/.test(location.protocol) || Date.now() - last < 15000) return;
    last = Date.now();
    fetch('version.json?t=' + last, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.v && j.v !== window.APP_VERSION) found(j.v); })
      .catch(function () { /* sem internet: tenta depois */ });
  }
  G.update = { check: check };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
  window.addEventListener('pageshow', check);
  setInterval(check, 180000);
  setTimeout(check, 1500);
})();
