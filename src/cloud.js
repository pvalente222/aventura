/* cloud.js: cópia do progresso na conta claude.ai do jogador (capability db) */
(function () {
  'use strict';
  var G = window.G;
  var ref = null, timer = 0, pending = null, busy = false;
  var localSave = G.save;

  function flush() {
    timer = 0;
    if (!ref || busy || !pending) return;
    var data = pending; pending = null; busy = true;
    ref.set({ save: data }).then(function () { G.cloud.status = 'conta'; }, function () { G.cloud.status = 'local'; })
      .then(function () { busy = false; if (pending && !timer) timer = setTimeout(flush, 8000); });
  }
  G.save = function () {
    if (!G.state) return false;
    G.state.savedAt = Date.now();
    var ok = localSave();
    G.cloud.remote = null;
    if (ref) { pending = JSON.stringify(G.state); if (!timer) timer = setTimeout(flush, 4000); }
    return ok;
  };

  async function connect() {
    var c = window.claude;
    if (!c || !c.use) return;
    var db = await c.use('db'), user = await c.use('user');
    var id = user && await user.id();
    if (!db || !id) return;
    var doc = db.doc('data/users/' + id + '/save');
    var snap = await doc.get();
    if (snap.exists) {
      var remote = String(snap.data().save || ''), r = JSON.parse(remote), l = null;
      try { l = JSON.parse(localStorage.getItem('aventura.v1')); } catch (e) { /* sem cópia local */ }
      if (r && (!l || (r.savedAt || 0) > (l.savedAt || 0))) G.cloud.remote = remote;
    }
    ref = doc;
    G.cloud.status = 'conta';
  }
  G.cloud = {
    status: 'local', remote: null,
    ready: Promise.race([connect().catch(function (e) { console.warn('nuvem', e && e.message); }),
      new Promise(function (r) { setTimeout(r, 7000); })])
  };
})();
