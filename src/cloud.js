/* cloud.js: Firebase (login Google) e cópia do progresso na conta */
(function () {
  'use strict';
  var G = window.G, KEY = 'aventura.v1';
  var localSave = G.save, timer = 0, listeners = [];
  G.cloud = { status: 'local', remote: null, user: null, db: null, configured: !!window.FIREBASE_CONFIG, onUser: function (f) { listeners.push(f); if (G.cloud.user) f(G.cloud.user); } };

  function flush() {
    timer = 0;
    var c = G.cloud;
    if (!c.user || !G.state) return;
    c.db.ref('saves/' + c.user.uid).set({ json: JSON.stringify(G.state) }).then(function () { c.status = 'conta'; }, function () { c.status = 'local'; });
    if (G.online) G.online.publish();
  }
  G.save = function () {
    if (!G.state) return false;
    G.state.savedAt = Date.now();
    G.cloud.remote = null;
    var ok = localSave();
    if (G.cloud.user && !timer) timer = setTimeout(flush, 6000);
    return ok;
  };
  function script(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }
  async function pull(user) {
    var snap = await G.cloud.db.ref('saves/' + user.uid).get();
    if (!snap.exists()) return;
    var json = snap.val().json, r = JSON.parse(json), l = null;
    try { l = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* sem cópia local */ }
    if (r && (!l || (r.savedAt || 0) > (l.savedAt || 0))) G.cloud.remote = json;
  }
  async function connect() {
    var base = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
    await script(base + 'app-compat.js');
    await Promise.all([script(base + 'auth-compat.js'), script(base + 'database-compat.js')]);
    firebase.initializeApp(window.FIREBASE_CONFIG);
    G.cloud.db = firebase.database();
    await new Promise(function (done) {
      firebase.auth().onAuthStateChanged(async function (u) {
        G.cloud.user = u;
        G.cloud.status = u ? 'conta' : 'local';
        if (u) {
          try { await pull(u); } catch (e) { console.warn('nuvem', e.message); G.cloud.status = 'local'; }
          listeners.forEach(function (f) { f(u); });
        }
        done();
      });
    });
  }
  G.cloud.login = function () {
    if (!window.firebase) return Promise.reject(new Error('indisponível'));
    return firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()).then(function (r) {
      G.cloud.user = r.user;
      return pull(r.user);
    });
  };
  G.cloud.logout = function () { return firebase.auth().signOut().then(function () { location.reload(); }); };
  G.cloud.ready = G.cloud.configured
    ? Promise.race([connect().catch(function (e) { console.warn('firebase', e && e.message); }), new Promise(function (r) { setTimeout(r, 8000); })])
    : Promise.resolve();
})();
