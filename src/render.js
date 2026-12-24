/* render.js: motor 3D WebGL próprio (sem bibliotecas) + modelos e cenários */
(function () {
  'use strict';
  var G = window.G;
  var gl, cv, ov, ctx, prog, pprog, loc = {}, ploc = {}, mesh = {}, ok = false;
  var world = null, worldId = null, decor = [], clock = 0, lastT = 0;
  var parts = [], texts = [], VP = null, shake = 0;

  /* ---------- matrizes (coluna-maior) ---------- */
  function mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  /* translação * rotY * rotX * rotZ * escala */
  function trs(x, y, z, ry, rx, rz, sx, sy, sz) {
    var cy = Math.cos(ry || 0), syy = Math.sin(ry || 0), cx = Math.cos(rx || 0), sxx = Math.sin(rx || 0);
    var cz = Math.cos(rz || 0), szz = Math.sin(rz || 0);
    if (sx == null) sx = 1; if (sy == null) sy = sx; if (sz == null) sz = sx;
    return new Float32Array([
      (cy * cz + syy * sxx * szz) * sx, (cx * szz) * sx, (-syy * cz + cy * sxx * szz) * sx, 0,
      (-cy * szz + syy * sxx * cz) * sy, (cx * cz) * sy, (syy * szz + cy * sxx * cz) * sy, 0,
      (syy * cx) * sz, (-sxx) * sz, (cy * cx) * sz, 0, x, y, z, 1]);
  }
  function persp(fov, asp, n, f) {
    var t = 1 / Math.tan(fov / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  }
  function lookAt(e, c) {
    var z = norm([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function rgb(h) { var n = parseInt(h.slice(1), 16); if (h.length === 4) n = parseInt(h.slice(1).replace(/./g, '$&$&'), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }

  /* ---------- geometria: listas de vértices pos,normal,cor,onda ---------- */
  function tri(o, a, b, c, col, w) {
    var n = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
    [a, b, c].forEach(function (p) { o.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2], w || 0); });
  }
  function quad(o, a, b, c, d, col, w) { tri(o, a, b, c, col, w); tri(o, a, c, d, col, w); }
  /* tronco de cone de n lados: base em y=0 (raio r0), topo em y=h (raio r1) */
  function frustum(o, x, y, z, r0, r1, h, n, col, a0) {
    a0 = a0 || 0;
    for (var i = 0; i < n; i++) {
      var a = a0 + i / n * 6.2832, b = a0 + (i + 1) / n * 6.2832;
      var p = [x + Math.sin(a) * r0, y, z + Math.cos(a) * r0], q = [x + Math.sin(b) * r0, y, z + Math.cos(b) * r0];
      var s = [x + Math.sin(b) * r1, y + h, z + Math.cos(b) * r1], t = [x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1];
      if (r1 > 0) { quad(o, p, q, s, t, col); tri(o, t, s, [x, y + h, z], col); } else tri(o, p, q, [x, y + h, z], col);
      tri(o, q, p, [x, y, z], col);
    }
  }
  function box(o, x0, y0, z0, x1, y1, z1, col) {
    quad(o, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col);
    quad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);
    quad(o, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);
    quad(o, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col);
    quad(o, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);
  }
  function sphereData(o, col, seg, rings) {
    function p(i, j) {
      var a = i / seg * 6.2832, b = j / rings * Math.PI - Math.PI / 2;
      return [Math.cos(b) * Math.sin(a) * 0.5, Math.sin(b) * 0.5, Math.cos(b) * Math.cos(a) * 0.5];
    }
    for (var j = 0; j < rings; j++) for (var i = 0; i < seg; i++) {
      [[p(i, j), p(i + 1, j), p(i + 1, j + 1)], [p(i, j), p(i + 1, j + 1), p(i, j + 1)]].forEach(function (t) {
        t.forEach(function (v) { var n = norm(v); o.push(v[0], v[1], v[2], n[0], n[1], n[2], col[0], col[1], col[2], 0); });
      });
    }
  }
  function upload(data) {
    var b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return { b: b, n: data.length / 10 };
  }

  /* ---------- shaders ---------- */
  var VS = 'attribute vec3 p,n,c;attribute float w;uniform mat4 vp,m;uniform mediump float t;varying vec3 N,C,P;varying float W;' +
    'void main(){vec4 q=m*vec4(p,1.);if(w>.5){q.y+=sin(t*2.+q.x*1.7+q.z*1.3)*.05;}N=mat3(m)*n;C=c;P=q.xyz;W=w;gl_Position=vp*q;}';
  var FS = 'precision mediump float;varying vec3 N,C,P;varying float W;uniform vec3 col,fog,sun,sky,eye,hero;uniform float alpha,glow,t;' +
    'void main(){vec3 n=normalize(N);vec3 base=C*col;float d=max(dot(n,normalize(vec3(-.4,.85,.35))),0.);' +
    'vec3 l=mix(sky*.55,sky,n.y*.5+.5)+sun*d;float hd=distance(P,hero);l+=vec3(.35,.25,.12)*max(0.,1.-hd/4.5);' +
    'if(W>.5){base+=pow(max(0.,sin(P.x*3.+t*2.)*sin(P.z*3.-t*1.5)),6.)*.35;}' +
    'vec3 v=normalize(eye-P);float side=1.-step(.9,n.y);l+=sky*pow(1.-max(dot(n,v),0.),3.)*.55*side;'+
    'vec3 lit=base*l+vec3(pow(max(dot(n,normalize(v+vec3(-.4,.85,.35))),0.),24.))*.14*side;'+
    'float g=dot(lit,vec3(.3,.6,.1));lit=mix(vec3(g),lit,1.14);lit=min(lit,.8)+.17*(1.-exp(-max(lit-.8,0.)*3.));'+
    'vec3 c=mix(lit,base,glow);float f=clamp((distance(P,eye)-distance(hero,eye)-5.)/14.,0.,.9);' +
    'gl_FragColor=vec4(mix(c,fog,f),alpha);}';
  var PVS = 'attribute vec3 p;attribute vec4 c;attribute float s;uniform mat4 vp;uniform float k;varying vec4 C;void main(){C=c;gl_Position=vp*vec4(p,1.);gl_PointSize=s*k/gl_Position.w;}';
  var PFS = 'precision mediump float;varying vec4 C;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(C.rgb,C.a*max(0.,1.-d*d));}';
  function program(v, f) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (x) {
      var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.linkProgram(p); return p;
  }

  var pbuf;
  function setup() {
    cv = document.getElementById('screen');
    ov = document.getElementById('overlay');
    if (!cv) return false;
    gl = cv.getContext('webgl', { antialias: true });
    if (!gl) return false;
    ctx = ov.getContext('2d');
    prog = program(VS, FS); pprog = program(PVS, PFS);
    ['p', 'n', 'c', 'w'].forEach(function (a) { loc[a] = gl.getAttribLocation(prog, a); });
    ['vp', 'm', 't', 'col', 'fog', 'sun', 'sky', 'eye', 'hero', 'alpha', 'glow'].forEach(function (u) { loc[u] = gl.getUniformLocation(prog, u); });
    ['p', 'c', 's'].forEach(function (a) { ploc[a] = gl.getAttribLocation(pprog, a); });
    ploc.vp = gl.getUniformLocation(pprog, 'vp'); ploc.k = gl.getUniformLocation(pprog, 'k');
    pbuf = gl.createBuffer();
    var w = [1, 1, 1], d;
    d = []; box(d, -0.5, -0.5, -0.5, 0.5, 0.5, 0.5, w); mesh.box = upload(d);
    d = []; sphereData(d, w, 12, 8); mesh.ball = upload(d);
    d = []; sphereData(d, w, 6, 4); mesh.rock = upload(d);
    d = []; frustum(d, 0, -0.5, 0, 0.5, 0, 1, 10, w); mesh.cone = upload(d);
    d = []; frustum(d, 0, -0.5, 0, 0.5, 0.5, 1, 12, w); mesh.cyl = upload(d);
    d = []; frustum(d, 0, -0.5, 0, 0.5, 0.3, 1, 12, w); mesh.taper = upload(d);
    ok = true;
    return true;
  }

  function bind(m) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
    [['p', 3, 0], ['n', 3, 12], ['c', 3, 24], ['w', 1, 36]].forEach(function (a) {
      gl.enableVertexAttribArray(loc[a[0]]);
      gl.vertexAttribPointer(loc[a[0]], a[1], gl.FLOAT, false, 40, a[2]);
    });
  }
  var colorCache = {};
  var tintNow = null, tinted = {};
  function retint(h) {
    var key = h + tintNow;
    if (tinted[key]) return tinted[key];
    var a = rgb(h), t = rgb(tintNow), l = a[0] * 0.3 + a[1] * 0.6 + a[2] * 0.1;
    if (l > 0.86) return (tinted[key] = a);
    var k = 0.45 + l * 1.3;
    return (tinted[key] = [Math.min(1, t[0] * k), Math.min(1, t[1] * k), Math.min(1, t[2] * k)]);
  }
  function color(h) { return colorCache[h] || (colorCache[h] = rgb(h)); }
  function put(m, matrix, col, o) {
    bind(m);
    gl.uniformMatrix4fv(loc.m, false, matrix);
    gl.uniform3fv(loc.col, col);
    gl.uniform1f(loc.alpha, o && o.a != null ? o.a : 1);
    gl.uniform1f(loc.glow, o && o.e || 0);
    gl.drawArrays(gl.TRIANGLES, 0, m.n);
  }
  /* peça de um modelo, em coordenadas locais */
  var flash = 0;
  function P(base, shape, x, y, z, sx, sy, sz, col, o) {
    o = o || {};
    put(mesh[shape], mul(base, trs(x, y, z, o.ry, o.rx, o.rz, sx, sy, sz)), flash ? [1, 1, 1] : (tintNow ? retint(col) : color(col)), flash ? { e: 0.8 } : o);
  }
  function shadow(x, z, r) { put(mesh.cyl, trs(x, 0.012, z, 0, 0, 0, r * 2, 0.01, r * 2), [0, 0, 0], { a: 0.28, e: 1 }); }
  function J(base, x, y, z, rx, ry, rz) { return mul(base, trs(x, y, z, ry, rx, rz, 1)); }

  /* ---------- humanoide (herói e NPCs) ---------- */
  /* cada arma tem o formato do nome; o cabo fica na mão e a ponta para a frente */
  function weapon(m, wp, atk) {
    var c = wp.color, id = wp.id || 'madeira', lit = atk > 0 ? { e: 0.85 } : wp.glow ? { e: 0.45 } : { e: 0.08 }, i;
    function grip(len, col) { P(m, 'box', 0, 0, len / 2 - 0.1, 0.055, 0.055, len, col || '#6b4226'); }
    function tip(z, w, h, col) { P(m, 'cone', 0, 0, z, w, h, 0.045, col, { rx: 1.5708, e: lit.e }); }
    if (wp.kind === 'machado') {
      grip(0.82);
      if (id === 'presa') {
        for (i = 0; i < 6; i++) P(m, 'cone', 0.04 + i * 0.055, 0, 0.66 + Math.sin(i * 0.5) * 0.1, 0.17 - i * 0.018, 0.17, 0.09, i > 3 ? '#fff0d0' : c, { rz: -1.57 - i * 0.14, e: lit.e });
        P(m, 'ball', 0, 0, 0.64, 0.16, 0.12, 0.16, '#4a1a12');
      } else {
        P(m, 'box', 0.13, 0, 0.6, 0.2, 0.05, 0.2, c, lit);
        P(m, 'ball', 0.25, 0, 0.6, 0.12, 0.05, 0.4, c, lit);
        P(m, 'cone', -0.09, 0, 0.6, 0.08, 0.14, 0.05, c, { rz: 1.57, e: lit.e });
        tip(0.79, 0.09, 0.14, '#c9a23a');
      }
    } else if (wp.kind === 'martelo') {
      grip(0.78);
      P(m, 'box', 0, 0, 0.66, 0.46, 0.25, 0.27, c, lit);
      [-0.2, 0.2].forEach(function (x) { P(m, 'box', x, 0, 0.66, 0.07, 0.29, 0.31, '#59505e'); });
      P(m, 'ball', 0, 0.13, 0.66, 0.11, 0.05, 0.11, '#6ee7ff', { e: 1 });
    } else if (wp.kind === 'lanca') {
      P(m, 'box', 0, 0, 0.36, 0.042, 0.042, 1.3, '#8a5a32');
      P(m, 'ball', 0, 0, 1.02, 0.09, 0.09, 0.09, '#c9a23a');
      tip(1.2, 0.18, 0.34, c);
      if (id === 'coral') { P(m, 'box', 0, 0, 1.08, 0.42, 0.045, 0.06, c, lit); [-0.19, 0.19].forEach(function (x) { P(m, 'box', x, 0, 1.2, 0.05, 0.04, 0.2, c, lit); P(m, 'cone', x, 0, 1.37, 0.09, 0.18, 0.04, c, { rx: 1.57, e: lit.e }); }); }
      P(m, 'cone', 0, -0.09, 0.98, 0.1, 0.2, 0.04, id === 'gelo' ? '#7fd8ff' : '#2fb5a8', { rz: 3.14 });
      if (id === 'gelo') [-1, 1].forEach(function (k) { P(m, 'cone', k * 0.09, 0, 1.08, 0.07, 0.24, 0.04, '#e8fbff', { rx: 1.57, rz: -k * 0.5, e: 0.8 }); });
      else [-1, 1].forEach(function (k) { P(m, 'cone', k * 0.09, 0, 1.06, 0.05, 0.18, 0.04, c, { rx: 1.57, e: lit.e }); });
    } else if (id === 'vidro') {
      grip(0.2, '#5a3a6a');
      P(m, 'box', 0, 0, 0.1, 0.24, 0.06, 0.06, '#e3b64f');
      for (i = 0; i < 7; i++) P(m, 'box', i * i * 0.006, 0, 0.18 + i * 0.105, 0.1 + i * 0.012, 0.03, 0.13, c, lit);
      P(m, 'cone', 0.3, 0, 0.93, 0.16, 0.2, 0.04, c, { rx: 1.57, rz: -0.6, e: lit.e });
    } else {
      var big = id === 'infinito' ? 1.45 : id === 'aurora' ? 1.3 : id === 'brasa' || id === 'cristal' ? 1.15 : 1, len = 0.62 * big, z = 0.1 + len / 2;
      grip(0.2, id === 'madeira' ? '#5b3a24' : '#33222e');
      P(m, 'ball', 0, 0, -0.13, 0.09, 0.09, 0.09, id === 'madeira' ? '#8a5a32' : '#ffd84a');
      P(m, 'box', 0, 0, 0.1, id === 'aurora' ? 0.34 : 0.25, 0.06, 0.06, id === 'madeira' ? '#8a5a32' : '#c9a23a');
      if (id === 'aurora') [-1, 1].forEach(function (k) { P(m, 'cone', k * 0.19, 0, 0.17, 0.08, 0.17, 0.04, '#fff3b0', { rx: 1.57, rz: -k * 0.7, e: 1 }); });
      P(m, 'box', 0, 0, z, 0.1 * big, 0.032, len, c, lit);
      P(m, 'box', 0, 0.019, z, 0.022, 0.012, len * 0.92, id === 'madeira' ? '#a8794a' : '#ffffff', { e: 0.6 });
      tip(0.1 + len + 0.07 * big, 0.1 * big, 0.15 * big, c);
      if (id === 'cristal') for (i = 0; i < 4; i++) P(m, 'cone', i % 2 ? 0.075 : -0.075, 0, 0.24 + i * 0.13, 0.06, 0.16, 0.03, '#cdf2ff', { rx: 1.57, rz: i % 2 ? -0.6 : 0.6, e: 0.8 });
      if (id === 'brasa') for (i = 0; i < 4; i++) P(m, 'cone', 0, 0.08, 0.24 + i * 0.14, 0.07, 0.13 + Math.sin(clock * 12 + i * 2) * 0.05, 0.05, i % 2 ? '#ffd23f' : '#ff5a1f', { e: 1, a: 0.9 });
      if (id === 'aurora') P(m, 'ball', 0, 0, z, 0.3, 0.14, len * 1.2, '#ffe36b', { e: 1, a: 0.18 });
      if (id === 'infinito') { P(m, 'ball', 0, 0, z, 0.38, 0.16, len * 1.25, c, { e: 1, a: 0.22 }); for (i = 0; i < 5; i++) P(m, 'rock', Math.sin(clock * 4 + i * 1.26) * 0.16, Math.cos(clock * 4 + i * 1.26) * 0.12, 0.2 + i * 0.17, 0.07, 0.07, 0.07, ['#ff6a6a', '#ffd23f', '#6fffa0', '#6fd0ff', '#d07aff'][i], { e: 1 }); }
    }
  }
  /* cada armadura muda o peito, os ombros e as costas */
  function armorSet(b, id, c, sw) {
    var i;
    function plate(col, gem) { P(b, 'taper', 0, 0.68, 0.01, 0.52, 0.36, 0.38, col); P(b, 'ball', 0, 0.71, 0.19, 0.12, 0.12, 0.06, gem, { e: 0.8 }); }
    function cape(col) { P(b, 'box', 0, 0.56, -0.23, 0.46, 0.66, 0.035, col, { rx: 0.2 + Math.abs(sw) * 0.3 }); }
    function pads(shape, col, sx, sy, sz, y, tilt, e) { [-1, 1].forEach(function (k) { P(b, shape, k * 0.32, y, 0, sx, sy, sz, col, { rz: -k * tilt, e: e || 0 }); }); }
    if (id === 'couro') { P(b, 'taper', 0, 0.66, 0, 0.5, 0.34, 0.36, c); [-1, 1].forEach(function (k) { P(b, 'box', k * 0.08, 0.68, 0.19, 0.05, 0.36, 0.03, '#5b3416', { rz: k * 0.5 }); }); pads('ball', '#7a4a22', 0.2, 0.13, 0.22, 0.86, 0.2); }
    else if (id === 'ferro') { plate(c, '#c0392b'); pads('ball', '#dfe5f0', 0.28, 0.2, 0.28, 0.88, 0.25); P(b, 'box', 0, 0.55, 0.19, 0.34, 0.06, 0.03, '#59606e'); }
    else if (id === 'cristal') { plate(c, '#ffffff'); pads('ball', c, 0.24, 0.17, 0.24, 0.87, 0.2, 0.3); pads('cone', '#dff6ff', 0.12, 0.32, 0.12, 1.03, 0.5, 0.8); }
    else if (id === 'brasa') { plate(c, '#ffd23f'); pads('ball', '#8a2410', 0.3, 0.2, 0.3, 0.88, 0.3); pads('cone', '#ffb02e', 0.1, 0.3, 0.1, 1.03, 0.75, 0.9); cape('#9c1f14'); }
    else if (id === 'escama') { plate(c, '#ffe36b'); for (i = 0; i < 9; i++) P(b, 'cone', (i % 3 - 1) * 0.13, 0.57 + Math.floor(i / 3) * 0.11, 0.2, 0.12, 0.1, 0.03, i % 2 ? '#1f7a4c' : '#4fd08a', { rz: 3.14 }); pads('ball', '#1f7a4c', 0.3, 0.2, 0.3, 0.88, 0.3); pads('cone', '#f5e6c0', 0.09, 0.28, 0.09, 1.02, 0.6); cape('#14573a'); }
    else if (id === 'coral') { plate(c, '#9ff0ff'); pads('ball', c, 0.3, 0.2, 0.3, 0.88, 0.3); pads('cone', '#ffd0c0', 0.08, 0.3, 0.08, 1.04, 0.35); pads('cone', '#ff9aa8', 0.08, 0.24, 0.08, 1.0, 1.0); cape('#1f6f8a'); }
    else if (id === 'areia') { plate(c, '#2a6ae0'); for (i = 0; i < 5; i++) P(b, 'box', (i - 2) * 0.09, 0.86 - Math.abs(i - 2) * 0.03, 0.2, 0.07, 0.09, 0.03, i % 2 ? '#2a6ae0' : '#ffd84a', { e: 0.4 }); pads('box', '#ffd84a', 0.26, 0.09, 0.28, 0.9, 0.35, 0.4); cape('#e8e0c0'); }
    else if (id === 'celeste') { plate(c, '#7ad7ff'); pads('ball', '#ffffff', 0.3, 0.2, 0.3, 0.89, 0.25, 0.3); [-1, 1].forEach(function (k) { var wg = J(b, k * 0.14, 0.82, -0.24, 0, k * (0.4 + Math.sin(clock * 3) * 0.22), 0); for (var f = 0; f < 4; f++) P(wg, 'ball', k * (0.22 + f * 0.13), 0.12 - f * 0.1, 0, 0.34 - f * 0.04, 0.12, 0.03, '#f4f8ff', { e: 0.6, rz: k * (0.5 - f * 0.22) }); }); }
    else if (id === 'vazio') { plate('#1a0a30', '#ff4ad0'); pads('rock', c, 0.34, 0.24, 0.34, 0.9, 0.3, 0.2); pads('cone', '#ff4ad0', 0.11, 0.44, 0.11, 1.08, 0.65, 0.9); cape('#12061f'); for (i = 0; i < 4; i++) P(b, 'rock', Math.sin(clock * 2 + i * 1.57) * 0.55, 0.6 + Math.sin(clock * 3 + i) * 0.2, Math.cos(clock * 2 + i * 1.57) * 0.55, 0.09, 0.13, 0.09, '#ff6ad0', { e: 1 }); }
    else { plate(c, '#ffffff'); pads('ball', '#ffd84a', 0.32, 0.21, 0.32, 0.89, 0.25, 0.25); pads('cone', c, 0.12, 0.36, 0.12, 1.06, 0.55, 0.6); cape(c); P(b, 'ball', 0, 0.95, -0.26, 0.6, 0.6, 0.06, c, { e: 1, a: 0.2 }); }
  }

  function human(base, h, walk, atk) {
    var o = h.outfit, fem = h.body === 'f', armor = o === 1 || o === 4, skin = h.skin, cloth = h.cloth;
    var trim = o === 4 ? '#ffd84a' : armor ? '#d9dee8' : o === 3 ? '#c23b4e' : '#f2d38a', legc = o === 3 ? '#22222e' : armor ? '#59606e' : (fem ? skin : '#4a3b33');
    var sw = Math.sin(walk) * 0.7, bob = Math.abs(Math.cos(walk)) * 0.04;
    [-1, 1].forEach(function (s) {
      var leg = J(base, s * 0.11, 0.42, 0, s * sw, 0, 0);
      P(leg, 'cyl', 0, -0.18, 0, 0.15, 0.36, 0.15, legc);
      P(leg, 'box', 0, -0.37, 0.03, 0.17, 0.11, 0.24, armor ? '#8d95a6' : '#5b3a24');
    });
    var b = J(base, 0, bob + Math.sin(clock * 2.4) * 0.008, 0, Math.min(0.12, Math.abs(sw) * 0.14), atk > 0 ? Math.sin(atk * 3.14) * -0.45 : Math.sin(walk) * 0.07, 0);
    P(b, 'taper', 0, 0.63, 0, fem ? 0.4 : 0.46, 0.44, fem ? 0.3 : 0.32, cloth);
    if (o === 2) P(b, 'taper', 0, 0.38, 0, 0.62, 0.52, 0.54, cloth);
    else if (fem && !armor && o !== 3) P(b, 'taper', 0, 0.43, 0, 0.58, 0.3, 0.5, cloth);
    if (o === 2) for (var st2 = 0; st2 < 3; st2++) P(b, 'ball', (st2 - 1) * 0.13, 0.36 + (st2 % 2) * 0.1, 0.25 - Math.abs(st2 - 1) * 0.03, 0.06, 0.06, 0.04, '#ffe36b', { e: 1 });
    if (o === 3) P(b, 'box', 0.2, 0.7, -0.2, 0.08, 0.66, 0.08, '#c23b4e', { rz: 0.6 });
    if (o === 4) P(b, 'box', 0, 0.58, -0.24, 0.52, 0.72, 0.04, '#7a1f8a', { rx: 0.2 + Math.abs(sw) * 0.25 });
    P(b, 'cyl', 0, 0.47, 0, fem ? 0.43 : 0.45, 0.07, 0.34, armor ? '#c9a23a' : '#6b4226');
    if (armor) {
      P(b, 'box', 0, 0.68, 0.13, 0.26, 0.26, 0.08, trim);
      P(b, 'box', 0, 0.62, -0.2, 0.4, 0.55, 0.04, o === 4 ? '#7a1f8a' : '#9c2f3c', { rx: 0.18 + Math.abs(sw) * 0.25 });
    } else P(b, 'box', 0, 0.68, 0.15, 0.07, 0.3, 0.05, trim);
    [-1, 1].forEach(function (s) {
      var rx = -s * sw * 0.8;
      if (s === 1 && atk > 0) rx = -2.4 + (1 - atk) * 2.6;
      var arm = J(b, s * (fem ? 0.25 : 0.28), 0.82, 0, rx, 0, s * 0.14);
      if (armor) P(arm, 'ball', 0, 0, 0, 0.21, 0.19, 0.21, trim);
      P(arm, 'cyl', 0, -0.13, 0, 0.12, 0.26, 0.12, cloth);
      P(arm, 'ball', 0, -0.3, 0, 0.13, 0.13, 0.13, skin);
      if (h.arm) P(arm, 'ball', 0, 0.01, 0, 0.24, 0.2, 0.24, h.arm);
      if (s === 1 && h.sword) weapon(J(arm, 0, -0.31, 0.02, -0.55, 0, 0), h.wpn || { id: 'madeira', kind: 'espada', color: '#c9975a' }, atk);
    });
    if (h.armor && h.armor !== 'tecido') armorSet(b, h.armor, h.arm || '#999999', sw);
    P(b, 'cyl', 0, 0.89, 0, 0.13, 0.1, 0.13, skin);
    P(b, 'cyl', 0, 0.86, 0.01, 0.27, 0.05, 0.24, trim);
    var hd = J(b, 0, 1.08, 0, Math.sin(clock * 1.7 + walk) * 0.02, Math.sin(clock * 0.7) * 0.06, 0);
    [-1, 1].forEach(function (s) {
      P(hd, 'box', s * 0.09, 0.082, 0.218, 0.085, 0.018, 0.012, h.hair, { rz: -s * 0.12 });
      P(hd, 'ball', s * 0.14, -0.06, 0.185, 0.07, 0.04, 0.03, '#f07a78', { a: 0.55, e: 0.3 });
      P(hd, 'ball', s * 0.234, -0.01, 0, 0.06, 0.1, 0.07, skin);
      P(hd, 'ball', s * 0.072, 0.03, 0.238, 0.016, 0.018, 0.008, '#ffffff', { e: 1 });
    });
    P(hd, 'ball', 0, -0.045, 0.225, 0.045, 0.045, 0.04, skin);
    P(hd, 'ball', 0, 0, 0, 0.46, 0.46, 0.44, skin);
    [-1, 1].forEach(function (s) {
      P(hd, 'ball', s * 0.085, 0.01, 0.2, 0.07, 0.085, 0.04, '#ffffff', { e: 0.3 });
      P(hd, 'ball', s * 0.085, 0.005, 0.222, 0.042, 0.058, 0.02, h.eyes || '#2a1d18');
    });
    if (o === 3) P(hd, 'ball', 0, -0.1, 0.02, 0.475, 0.22, 0.455, cloth);
    P(hd, 'box', 0, -0.11, 0.205, 0.09, 0.022, 0.02, '#9c4a44');
    var hc = h.hair, st = h.style;
    if (st !== 4) {
      P(hd, 'ball', 0, 0.09, -0.035, 0.52, 0.38, 0.5, hc);
      P(hd, 'box', 0, 0.18, 0.16, 0.34, 0.08, 0.1, hc, { rx: 0.35 });
    }
    if (st === 1) { P(hd, 'ball', 0, -0.12, -0.14, 0.48, 0.55, 0.24, hc); [-1, 1].forEach(function (s) { P(hd, 'ball', s * 0.22, -0.08, -0.02, 0.13, 0.42, 0.18, hc); }); }
    if (st === 2) { P(hd, 'ball', 0, 0.12, -0.26, 0.2, 0.2, 0.2, hc); P(hd, 'ball', 0, -0.1, -0.34, 0.17, 0.42, 0.17, hc, { rx: 0.45 }); }
    if (st === 3) for (var i = 0; i < 9; i++) { var a = i * 0.7; P(hd, 'ball', Math.sin(a) * 0.21, 0.14 + (i % 3) * 0.05, Math.cos(a) * 0.17 - 0.06, 0.2, 0.2, 0.2, hc); }
    if (st === 4) for (var k = -3; k <= 3; k++) P(hd, 'cone', 0, 0.26 - Math.abs(k) * 0.025, k * 0.06, 0.09, 0.2, 0.09, hc, { rx: k * 0.2 });
    if (h.crown) for (var c = 0; c < 6; c++) P(hd, 'cone', Math.sin(c * 1.047) * 0.17, 0.33, Math.cos(c * 1.047) * 0.17, 0.08, 0.2, 0.08, h.crown, { e: 0.4 });
    var ac = h.acc;
    if (ac === 1) for (var q = 0; q < 6; q++) P(hd, 'cone', Math.sin(q * 1.047) * 0.17, 0.33, Math.cos(q * 1.047) * 0.17, 0.08, 0.18, 0.08, '#ffd84a', { e: 0.4 });
    if (ac === 2) { P(hd, 'cyl', 0, 0.2, 0, 0.66, 0.04, 0.66, cloth); P(hd, 'cone', 0, 0.46, 0, 0.42, 0.52, 0.42, cloth, { rx: -0.15 }); P(hd, 'ball', 0, 0.72, -0.05, 0.09, 0.09, 0.09, '#ffe36b', { e: 1 }); }
    if (ac === 3) [-1, 1].forEach(function (k) { P(hd, 'cone', k * 0.16, 0.34, 0, 0.17, 0.24, 0.1, h.hair, { rz: -k * 0.3 }); P(hd, 'cone', k * 0.16, 0.33, 0.04, 0.09, 0.15, 0.05, '#ff9ac0', { rz: -k * 0.3 }); });
    if (ac === 4) { P(hd, 'cyl', 0, 0.13, 0, 0.5, 0.07, 0.48, '#e0303f'); P(hd, 'box', 0.08, 0.06, -0.29, 0.07, 0.26, 0.03, '#e0303f', { rx: 0.4, rz: 0.3 }); }
    if (ac === 5) { [-1, 1].forEach(function (k) { P(hd, 'box', k * 0.09, 0.01, 0.245, 0.14, 0.11, 0.012, '#8fe8ff', { a: 0.45, e: 0.6 }); P(hd, 'box', k * 0.09, 0.07, 0.25, 0.15, 0.022, 0.018, '#20242e'); }); P(hd, 'box', 0, 0.05, 0.25, 0.05, 0.018, 0.018, '#20242e'); }
    if (ac === 6) [-1, 1].forEach(function (k) { var wg = J(b, k * 0.1, 0.78, -0.2, 0, k * (0.5 + Math.sin(clock * 4) * 0.3), 0); P(wg, 'ball', k * 0.32, 0.1, -0.04, 0.6, 0.34, 0.04, '#e8f6ff', { a: 0.85, e: 0.5, rz: k * 0.4 }); P(wg, 'ball', k * 0.24, -0.14, -0.04, 0.42, 0.24, 0.04, '#bfe4ff', { a: 0.8, e: 0.5, rz: -k * 0.3 }); });
    if (ac === 7) { P(hd, 'ball', 0, 0.36, 0, 0.3, 0.05, 0.3, '#ffe36b', { e: 1, a: 0.9 }); P(hd, 'ball', 0, 0.36, 0, 0.18, 0.06, 0.18, '#fff8d0', { e: 1, a: 0.6 }); }
    if (h.hat) { P(hd, 'cyl', 0, 0.2, 0, 0.66, 0.04, 0.66, h.hat); P(hd, 'cone', 0, 0.45, 0, 0.42, 0.5, 0.42, h.hat, { rx: -0.15 }); }
  }

  /* ---------- criaturas ---------- */
  function eyes(b, x, y, z, s, col, glow) { [-1, 1].forEach(function (k) { P(b, 'ball', k * x, y, z, s, s, s, col, { e: glow == null ? 0.2 : glow }); }); }
  function quadruped(base, c, c2, walk, len) {
    for (var i = 0; i < 4; i++) {
      var sx = i % 2 ? 1 : -1, sz = i < 2 ? 1 : -1, leg = J(base, sx * 0.17, 0.3, sz * len * 0.35, Math.sin(walk + (i === 0 || i === 3 ? 0 : 3.14)) * 0.6, 0, 0);
      P(leg, 'cyl', 0, -0.14, 0, 0.13, 0.3, 0.13, c2);
    }
    P(base, 'ball', 0, 0.42, 0, 0.46, 0.4, len, c);
    var hd = J(base, 0, 0.6, len * 0.48);
    P(hd, 'ball', 0, 0, 0, 0.36, 0.33, 0.34, c);
    P(hd, 'ball', 0, -0.06, 0.18, 0.18, 0.15, 0.24, c2);
    P(hd, 'ball', 0, -0.03, 0.3, 0.07, 0.06, 0.06, '#1a1216');
    [-1, 1].forEach(function (k) { P(hd, 'cone', k * 0.12, 0.2, -0.02, 0.12, 0.2, 0.09, c2); });
    eyes(hd, 0.09, 0.04, 0.15, 0.06, '#201018');
    P(base, 'ball', 0, 0.55, -len * 0.55, 0.14, 0.14, 0.42, c2, { rx: 0.5, ry: Math.sin(clock * 6) * 0.4 });
  }
  function dragon(base, c, c2, walk) {
    quadruped(base, c, c2, walk, 0.8);
    var fl = Math.sin(clock * 5) * 0.45;
    [-1, 1].forEach(function (k) {
      var w = J(base, k * 0.18, 0.6, -0.05, 0, 0, k * (0.35 + fl));
      P(w, 'box', k * 0.38, 0, 0, 0.72, 0.03, 0.36, c2);
      P(w, 'cone', k * 0.82, 0, 0, 0.3, 0.26, 0.04, c2, { rz: -k * 1.57 });
      P(base, 'cone', k * 0.11, 0.9, 0.34, 0.08, 0.28, 0.08, '#f5e6c0', { rx: -0.6 });
    });
    for (var i = 0; i < 3; i++) P(base, 'cone', 0, 0.66, 0.2 - i * 0.22, 0.09, 0.16, 0.14, '#f5e6c0');
  }
  var DRAW = {
    slime: function (b, t) {
      var s = 1 + Math.sin(t * 4) * 0.1;
      P(b, 'ball', 0, 0.26 / s, 0, 0.66 * s, 0.56 / s, 0.66 * s, '#4fd66a', { a: 0.85, e: 0.15 });
      eyes(b, 0.12, 0.32, 0.29, 0.1, '#ffffff'); eyes(b, 0.12, 0.32, 0.34, 0.05, '#12301a');
    },
    lobo: function (b, t, w) { quadruped(b, '#8b8f9c', '#555a68', w, 0.66); },
    morcego: function (b, t) {
      var y = 0.75 + Math.sin(t * 5) * 0.1, f = Math.sin(t * 14) * 0.7, h = J(b, 0, y, 0);
      P(h, 'ball', 0, 0, 0, 0.32, 0.34, 0.3, '#6a4a8a');
      [-1, 1].forEach(function (k) { var w = J(h, k * 0.14, 0, 0, 0, 0, k * f); P(w, 'box', k * 0.23, 0, 0, 0.44, 0.03, 0.24, '#463062'); P(h, 'cone', k * 0.09, 0.2, 0, 0.09, 0.16, 0.06, '#463062'); });
      eyes(h, 0.07, 0.03, 0.14, 0.06, '#ff5a5a', 1);
    },
    aranha: function (b, t, w) {
      for (var i = 0; i < 8; i++) { var k = i < 4 ? -1 : 1, z = (i % 4 - 1.5) * 0.14, l = J(b, k * 0.15, 0.3, z, 0, 0, k * (-0.5 + Math.sin(w + i) * 0.2)); P(l, 'box', k * 0.2, 0.08, z * 0.5, 0.4, 0.05, 0.05, '#2b2338'); P(l, 'box', k * 0.42, -0.08, z, 0.05, 0.34, 0.05, '#2b2338'); }
      P(b, 'ball', 0, 0.34, -0.18, 0.46, 0.36, 0.48, '#3c2f52'); P(b, 'ball', 0, 0.3, 0.16, 0.3, 0.26, 0.28, '#4a3a66');
      P(b, 'ball', 0, 0.52, -0.18, 0.16, 0.06, 0.2, '#e0415f', { e: 0.6 }); eyes(b, 0.06, 0.34, 0.3, 0.06, '#ff3355', 1);
    },
    golem_pedra: function (b, t, w) {
      var s = Math.sin(w) * 0.5;
      [-1, 1].forEach(function (k) { P(J(b, k * 0.2, 0.45, 0, k * s), 'box', 0, -0.22, 0, 0.26, 0.45, 0.3, '#6f6a76'); var a = J(b, k * 0.55, 1.05, 0, -k * s); P(a, 'rock', 0, 0, 0, 0.4, 0.4, 0.4, '#8b8594'); P(a, 'box', 0, -0.35, 0, 0.24, 0.55, 0.26, '#7b7584'); P(a, 'rock', 0, -0.68, 0, 0.38, 0.34, 0.38, '#6f6a76'); });
      P(b, 'rock', 0, 0.85, 0, 0.95, 0.85, 0.7, '#8b8594'); P(b, 'rock', 0, 1.35, 0.08, 0.45, 0.38, 0.4, '#9a94a3');
      P(b, 'rock', 0, 0.88, 0.32, 0.24, 0.24, 0.14, '#6ee7ff', { e: 1 }); eyes(b, 0.1, 1.38, 0.27, 0.08, '#6ee7ff', 1);
    },
    salamandra: function (b, t, w) { quadruped(b, '#e8702a', '#a63a1c', w, 0.8); P(b, 'ball', 0, 0.6, -0.05, 0.12, 0.08, 0.5, '#ffd14a', { e: 0.9 }); },
    elemental_fogo: function (b, t) {
      var y = 0.2 + Math.sin(t * 3) * 0.08;
      P(b, 'cone', 0, y + 0.45, 0, 0.6, 0.9, 0.6, '#ff6a1f', { e: 0.9, a: 0.9 });
      for (var i = 0; i < 3; i++) { var a = t * 3 + i * 2.1; P(b, 'cone', Math.sin(a) * 0.3, y + 0.45, Math.cos(a) * 0.3, 0.2, 0.45, 0.2, '#ffb52e', { e: 1, a: 0.85 }); }
      P(b, 'ball', 0, y + 0.42, 0.05, 0.36, 0.36, 0.36, '#ffd75a', { e: 1 }); eyes(b, 0.08, y + 0.46, 0.23, 0.06, '#7a1500', 1);
    },
    draco: function (b, t, w) { dragon(b, '#c4553a', '#7d2e28', w); },
    dragao: function (b, t, w) { dragon(mul(b, trs(0, 0, 0, 0, 0, 0, 1.9)), '#b3212f', '#4d0f1c', w); },
    esqueleto: function (b, t, w) {
      var s = Math.sin(w) * 0.6, c = '#e9e4d2';
      [-1, 1].forEach(function (k) { P(J(b, k * 0.11, 0.45, 0, k * s), 'cyl', 0, -0.22, 0, 0.08, 0.44, 0.08, c); P(J(b, k * 0.26, 0.86, 0, -k * s), 'cyl', 0, -0.2, 0, 0.07, 0.4, 0.07, c); });
      P(b, 'cyl', 0, 0.68, 0, 0.09, 0.45, 0.09, c); for (var i = 0; i < 3; i++) P(b, 'box', 0, 0.65 + i * 0.11, 0, 0.36 + i * 0.03, 0.05, 0.2, c);
      P(b, 'ball', 0, 1.1, 0, 0.36, 0.36, 0.34, c); eyes(b, 0.07, 1.12, 0.15, 0.08, '#7dfce0', 1);
      P(b, 'box', 0.32, 0.55, 0.25, 0.04, 0.04, 0.6, '#9aa3ad');
    },
    cavaleiro_sombrio: function (b, t, w) { human(mul(b, trs(0, 0, 0, 0, 0, 0, 1.08)), { body: 'm', outfit: 1, skin: '#3a3548', cloth: '#24202e', hair: '#111018', style: 0, sword: true }, w, 0); eyes(b, 0.09, 1.18, 0.25, 0.07, '#ff3b55', 1); },
    rei_sombrio: function (b, t, w) {
      human(mul(b, trs(0, 0, 0, 0, 0, 0, 1.6)), { body: 'm', outfit: 1, skin: '#c9bfd6', cloth: '#3a1556', hair: '#e8e4f0', style: 1, sword: true, crown: '#ffc83d' }, w, 0);
      eyes(b, 0.14, 1.75, 0.37, 0.09, '#d26bff', 1);
      for (var i = 0; i < 4; i++) { var a = t * 1.5 + i * 1.57; P(b, 'rock', Math.sin(a) * 1.1, 1 + Math.sin(t * 2 + i) * 0.2, Math.cos(a) * 1.1, 0.2, 0.3, 0.2, '#b14bff', { e: 0.9 }); }
    },
    javali: function (b, t, w) { quadruped(b, '#8a5a3c', '#5e3a28', w, 0.72); [-1, 1].forEach(function (k) { P(b, 'cone', k * 0.09, 0.56, 0.62, 0.06, 0.2, 0.06, '#fff4dc', { rx: -0.5 }); }); },
    abelha: function (b, t) {
      var h = J(b, 0, 0.8 + Math.sin(t * 6) * 0.1, 0), f = Math.sin(t * 30) * 0.5;
      P(h, 'ball', 0, 0, -0.12, 0.38, 0.36, 0.46, '#ffc928'); P(h, 'cyl', 0, 0, -0.14, 0.39, 0.09, 0.37, '#2a1d10', { rx: 1.57 });
      P(h, 'ball', 0, 0.05, 0.19, 0.28, 0.28, 0.26, '#ffc928'); eyes(h, 0.08, 0.08, 0.3, 0.09, '#1a1010'); P(h, 'cone', 0, 0, -0.42, 0.1, 0.22, 0.1, '#2a1d10', { rx: -1.57 });
      [-1, 1].forEach(function (k) { P(J(h, k * 0.12, 0.18, -0.05, 0, 0, k * f), 'ball', k * 0.2, 0.05, 0, 0.36, 0.04, 0.2, '#e8f8ff', { a: 0.7, e: 0.5 }); });
    },
    caranguejo: function (b, t, w) {
      P(b, 'ball', 0, 0.3, 0, 0.72, 0.36, 0.52, '#e0502e');
      [-1, 1].forEach(function (k) {
        for (var i = 0; i < 3; i++) P(b, 'box', k * 0.42, 0.14, -0.18 + i * 0.16, 0.26, 0.06, 0.06, '#a8341c', { rz: -k * (0.5 + Math.sin(w + i) * 0.2) });
        P(b, 'ball', k * 0.4, 0.38 + Math.sin(t * 3) * 0.05, 0.32, 0.27, 0.22, 0.3, '#f0683e'); P(b, 'cyl', k * 0.12, 0.54, 0.18, 0.05, 0.18, 0.05, '#e0502e');
      });
      eyes(b, 0.12, 0.66, 0.18, 0.11, '#141018');
    },
    agua_viva: function (b, t) {
      var y = 0.75 + Math.sin(t * 3) * 0.14;
      P(b, 'ball', 0, y, 0, 0.56, 0.44, 0.56, '#ff8ade', { a: 0.75, e: 0.6 }); eyes(b, 0.11, y, 0.27, 0.08, '#40103a');
      for (var i = 0; i < 6; i++) P(b, 'cyl', Math.sin(i) * 0.18, y - 0.36 + Math.sin(t * 5 + i) * 0.04, Math.cos(i) * 0.18, 0.05, 0.36, 0.05, '#c98aff', { e: 0.7, rz: Math.sin(t * 4 + i) * 0.3 });
    },
    sapo: function (b, t) {
      var j = Math.max(0, Math.sin(t * 3)) * 0.22, h = J(b, 0, j, 0);
      P(h, 'ball', 0, 0.3, 0, 0.66, 0.46, 0.6, '#5fae3a'); P(h, 'ball', 0, 0.24, 0.14, 0.46, 0.28, 0.4, '#d8e86a');
      [-1, 1].forEach(function (k) { P(h, 'ball', k * 0.18, 0.55, 0.16, 0.2, 0.2, 0.2, '#5fae3a'); P(h, 'ball', k * 0.3, 0.1, -0.05, 0.22, 0.16, 0.36, '#43872a'); P(h, 'ball', k * 0.14, 0.45, -0.18, 0.12, 0.09, 0.12, '#a84fd0', { e: 0.5 }); });
      eyes(h, 0.18, 0.57, 0.25, 0.1, '#ffe14d', 0.6); eyes(h, 0.18, 0.57, 0.3, 0.05, '#101010');
    },
    planta: function (b, t) {
      var s = Math.sin(t * 2) * 0.18, open = 0.3 + Math.max(0, Math.sin(t * 4)) * 0.4, h = J(b, 0, 0.7, 0, s * 0.6, 0, s);
      P(b, 'cyl', 0, 0.35, 0, 0.13, 0.7, 0.13, '#3a7a2a');
      for (var i = 0; i < 4; i++) P(b, 'ball', Math.sin(i * 1.57) * 0.28, 0.08, Math.cos(i * 1.57) * 0.28, 0.4, 0.07, 0.22, '#4f9a32', { ry: i * 1.57 + 1.57 });
      [-1, 1].forEach(function (k) { var j = J(h, 0, 0.12, 0, -k * open, 0, 0); P(j, 'ball', 0, k * 0.12, 0.12, 0.56, 0.26, 0.56, '#d8305a'); for (var i = -2; i <= 2; i++) P(j, 'cone', i * 0.1, k * 0.02, 0.33, 0.05, 0.12, 0.05, '#fff', { rx: k > 0 ? 3.14 : 0 }); });
    },
    lobo_gelo: function (b, t, w) { quadruped(b, '#a8e4ff', '#4a8ac8', w, 0.72); for (var i = 0; i < 3; i++) P(b, 'cone', 0, 0.68, 0.2 - i * 0.2, 0.1, 0.24, 0.1, '#e8fbff', { e: 0.6 }); },
    boneco_neve: function (b, t) {
      var y = Math.abs(Math.sin(t * 4)) * 0.08, h = J(b, 0, y, 0);
      P(h, 'ball', 0, 0.3, 0, 0.66, 0.6, 0.66, '#f4f8ff'); P(h, 'ball', 0, 0.74, 0, 0.46, 0.42, 0.46, '#f4f8ff'); P(h, 'ball', 0, 1.08, 0, 0.34, 0.32, 0.34, '#f4f8ff');
      P(h, 'cone', 0, 1.08, 0.24, 0.08, 0.24, 0.08, '#ff8a2a', { rx: 1.57 }); eyes(h, 0.07, 1.14, 0.15, 0.06, '#ff2a3a', 1); P(h, 'cyl', 0, 1.28, 0, 0.26, 0.2, 0.26, '#23202e');
      [-1, 1].forEach(function (k) { P(h, 'cyl', k * 0.36, 0.76, 0, 0.05, 0.44, 0.05, '#6a4426', { rz: k * 1.1 }); });
    },
    yeti: function (b, t, w) {
      var m = mul(b, trs(0, 0, 0, 0, 0, 0, 1.45)), s = Math.sin(w) * 0.5;
      [-1, 1].forEach(function (k) { P(J(m, k * 0.2, 0.4, 0, k * s), 'cyl', 0, -0.2, 0, 0.27, 0.42, 0.29, '#cfe0f0'); var a = J(m, k * 0.45, 0.95, 0, -k * s, 0, k * 0.3); P(a, 'ball', 0, -0.25, 0, 0.3, 0.66, 0.3, '#e6f0fa'); P(a, 'ball', 0, -0.6, 0, 0.3, 0.26, 0.3, '#8fb0d0'); });
      P(m, 'ball', 0, 0.78, 0, 0.82, 0.86, 0.66, '#eef6ff'); P(m, 'ball', 0, 1.3, 0.06, 0.5, 0.46, 0.46, '#eef6ff'); P(m, 'ball', 0, 1.25, 0.24, 0.32, 0.26, 0.18, '#7fa8d0');
      eyes(m, 0.08, 1.33, 0.33, 0.07, '#20d0ff', 1); [-1, 1].forEach(function (k) { P(m, 'cone', k * 0.22, 1.55, 0, 0.11, 0.3, 0.11, '#7a94b0', { rz: -k * 0.5 }); });
    },
    sombra: function (b, t) {
      var y = 0.3 + Math.sin(t * 3) * 0.1;
      P(b, 'cone', 0, y + 0.45, 0, 0.62, 1.1, 0.62, '#1a1030', { a: 0.85 }); P(b, 'ball', 0, y + 0.9, 0, 0.36, 0.36, 0.36, '#24163e');
      eyes(b, 0.08, y + 0.94, 0.17, 0.08, '#5affb0', 1);
      [-1, 1].forEach(function (k) { P(b, 'ball', k * 0.42, y + 0.55 + Math.sin(t * 4 + k) * 0.1, 0.1, 0.18, 0.18, 0.18, '#3a2460'); });
    },
    morvan: function (b, t, w) {
      human(mul(b, trs(0, 0, 0, 0, 0, 0, 1.6)), { body: 'm', outfit: 1, skin: '#b8c9a8', cloth: '#14603f', hair: '#10241c', style: 1, sword: true, hat: '#0f4a30' }, w, 0);
      eyes(b, 0.14, 1.75, 0.37, 0.09, '#5affb0', 1);
      for (var i = 0; i < 6; i++) { var a = t * 2 + i * 1.047; P(b, 'rock', Math.sin(a) * 1.3, 0.9 + Math.sin(t * 3 + i) * 0.4, Math.cos(a) * 1.3, 0.22, 0.34, 0.22, '#3fffb0', { e: 0.9, a: 0.9 }); }
    },
    colosso: function (b, t, w) {
      var m = mul(b, trs(0, 0, 0, 0, 0, 0, 1.9));
      DRAW.golem_pedra(m, t, w);
      P(m, 'rock', 0, 1.75, 0, 0.3, 0.5, 0.3, '#ff3d6a', { e: 1 });
      for (var i = 0; i < 8; i++) { var a = t * 1.3 + i * 0.785; P(b, 'rock', Math.sin(a) * 2, 1.4 + Math.sin(t * 2 + i) * 0.5, Math.cos(a) * 2, 0.3, 0.5, 0.3, i % 2 ? '#ff3d6a' : '#a86bff', { e: 0.9 }); }
    },
    nyx: function (b, t, w) {
      human(mul(b, trs(0, 0, 0, 0, 0, 0, 1.75)), { body: 'f', outfit: 2, skin: '#d9d2ff', cloth: '#2a1456', hair: '#c9c2ff', style: 1, crown: '#c9e8ff' }, w, 0);
      for (var i = 0; i < 7; i++) { var a = -t * 1.6 + i * 0.9; P(b, 'rock', Math.sin(a) * 1.4, 1.1 + Math.sin(t * 2 + i) * 0.5, Math.cos(a) * 1.4, 0.2, 0.36, 0.2, '#bfe4ff', { e: 1, a: 0.9 }); }
      P(b, 'ball', 0, 2.55, -0.3, 1.1, 1.1, 0.1, '#e8f6ff', { e: 1, a: 0.35 });
    },
    pirata: function (b, t, w, c) {
      human(mul(b, trs(0, 0, 0, 0, 0, 0, 1.12)), { body: 'm', outfit: 1, skin: '#9fc8b0', cloth: c || '#2a6a6a', hair: '#1a2a24', style: 1, sword: true, hat: c || '#1a3a4a', wpn: { id: 'ferro', kind: 'espada', color: '#a8c8c0' } }, w, 0);
      eyes(b, 0.11, 1.22, 0.27, 0.07, '#7dffd0', 1);
    },
    escorpiao: function (b, t, w, c) {
      c = c || '#59c8e0';
      for (var i = 0; i < 6; i++) { var k = i < 3 ? -1 : 1, l = J(b, k * 0.22, 0.24, (i % 3 - 1) * 0.2, 0, 0, k * (-0.5 + Math.sin(w + i * 2) * 0.22)); P(l, 'box', k * 0.2, 0.02, 0, 0.42, 0.06, 0.07, '#3a6a78'); }
      P(b, 'ball', 0, 0.28, 0, 0.58, 0.3, 0.72, c);
      [-1, 1].forEach(function (k) { P(b, 'box', k * 0.3, 0.26, 0.42, 0.09, 0.09, 0.34, c, { ry: k * 0.4 }); P(b, 'ball', k * 0.42, 0.28, 0.62, 0.24, 0.16, 0.3, c, { e: 0.2 }); });
      for (var s = 0; s < 5; s++) P(b, 'ball', 0, 0.36 + s * 0.17, -0.38 - Math.sin(s * 0.75) * 0.22 + s * s * 0.012, 0.22 - s * 0.022, 0.2 - s * 0.02, 0.22 - s * 0.022, c);
      P(b, 'cone', 0, 1.14 + Math.sin(t * 5) * 0.05, -0.2, 0.13, 0.3, 0.13, '#ff5a7a', { rx: 2.2, e: 0.8 }); eyes(b, 0.1, 0.4, 0.32, 0.07, '#ffe36b', 1);
    },
    farao: function (b, t, w) {
      var m = mul(b, trs(0, 0, 0, 0, 0, 0, 1.9));
      human(m, { body: 'm', outfit: 2, skin: '#8a7a5a', cloth: '#e3b64f', hair: '#2a4ac0', style: 1, sword: true, armor: 'areia', arm: '#e3b64f', wpn: { id: 'vidro', kind: 'espada', color: '#ffe36b', glow: true } }, w, 0);
      P(m, 'box', 0, 1.42, -0.06, 0.62, 0.2, 0.3, '#ffd84a', { e: 0.4 }); [-1, 1].forEach(function (k) { P(m, 'box', k * 0.3, 1.02, -0.02, 0.12, 0.6, 0.2, '#2a4ac0'); }); P(m, 'cone', 0, 1.62, 0.16, 0.1, 0.24, 0.1, '#ff5a3a', { e: 0.9 }); eyes(m, 0.085, 1.09, 0.24, 0.07, '#ffef9a', 1);
    },
    kraken: function (b, t) {
      var y = 1.3 + Math.sin(t * 1.5) * 0.12;
      P(b, 'ball', 0, y + 0.4, -0.2, 1.7, 2.0, 1.5, '#7a2a8a'); P(b, 'ball', 0, y - 0.1, 0.2, 1.5, 0.9, 1.3, '#94389f');
      [-1, 1].forEach(function (k) { P(b, 'ball', k * 0.4, y + 0.2, 0.62, 0.4, 0.5, 0.24, '#fff6c0', { e: 0.9 }); P(b, 'ball', k * 0.4, y + 0.18, 0.76, 0.1, 0.36, 0.06, '#1a0a20'); });
      for (var i = 0; i < 8; i++) { var a = i * 0.785; for (var s = 0; s < 6; s++) { var r = 0.7 + s * 0.27; P(b, 'ball', Math.sin(a + Math.sin(t * 2 + i + s * 0.5) * 0.22) * r, Math.max(0.1, 0.8 - s * 0.16) + (s > 3 ? Math.abs(Math.sin(t * 3 + i)) * 0.4 * (s - 3) : 0), Math.cos(a + Math.sin(t * 2 + i + s * 0.5) * 0.22) * r, 0.44 - s * 0.055, 0.4 - s * 0.05, 0.44 - s * 0.055, s % 2 ? '#94389f' : '#7a2a8a'); } }
    },
    fenix_negra: function (b, t) {
      var h = J(b, 0, 1.5 + Math.sin(t * 2) * 0.18, 0), f = Math.sin(t * 4) * 0.5;
      P(h, 'ball', 0, 0, 0, 0.8, 0.95, 0.9, '#1c1024'); P(h, 'ball', 0, 0.62, 0.3, 0.5, 0.5, 0.5, '#2a1834'); P(h, 'cone', 0, 0.56, 0.68, 0.18, 0.4, 0.18, '#ffb02e', { rx: 1.57, e: 0.8 }); eyes(h, 0.13, 0.72, 0.52, 0.1, '#ff3a3a', 1);
      [-1, 1].forEach(function (k) { var wg = J(h, k * 0.3, 0.15, -0.1, 0, 0, k * f); for (var i = 0; i < 6; i++) { P(wg, 'box', k * (0.3 + i * 0.3), 0, -i * 0.05, 0.34, 0.05, 0.8 - i * 0.09, i % 2 ? '#2a1834' : '#1c1024'); P(wg, 'cone', k * (0.3 + i * 0.3), 0, -0.45 + i * 0.01, 0.2, 0.36, 0.06, i % 2 ? '#c0306a' : '#ff6a2a', { rx: -1.57, e: 0.9 }); } });
      for (var j = 0; j < 5; j++) P(h, 'cone', (j - 2) * 0.17, -0.5 - Math.abs(Math.sin(t * 6 + j)) * 0.15, -0.55, 0.2, 0.75, 0.14, j % 2 ? '#ff6a2a' : '#c0306a', { rx: -2.3, e: 1 });
      for (var k2 = 0; k2 < 3; k2++) P(h, 'cone', (k2 - 1) * 0.14, 1.02, 0.18, 0.11, 0.36, 0.11, '#ff5a3a', { rx: -0.4, e: 1 });
    },
    devorador: function (b, t) {
      var h = J(b, 0, 1.9 + Math.sin(t * 1.2) * 0.15, 0), i;
      P(h, 'ball', 0, 0, -0.2, 2.6, 2.6, 2.0, '#0c0416'); P(h, 'ball', 0, -0.25, 0.75, 1.5, 0.9 + Math.sin(t * 2) * 0.2, 0.3, '#ff3a8a', { e: 0.9 }); P(h, 'ball', 0, -0.25, 0.86, 1.1, 0.6, 0.18, '#1a0010');
      for (i = 0; i < 10; i++) P(h, 'cone', -0.6 + (i % 5) * 0.3, -0.25 + (i < 5 ? 0.33 : -0.33), 0.96, 0.16, 0.3, 0.1, '#f4ecff', { rz: i < 5 ? 3.14 : 0, e: 0.5 });
      [[-0.5, 0.45], [0.5, 0.45], [0, 0.8], [-0.82, 0.12], [0.82, 0.12]].forEach(function (e, k) { P(h, 'ball', e[0], e[1], 0.68, 0.26, 0.2 + Math.abs(Math.sin(t * 2 + k)) * 0.06, 0.12, '#ffd23f', { e: 1 }); });
      for (i = 0; i < 12; i++) { var a = t * 0.8 + i * 0.524; P(h, 'rock', Math.sin(a) * 2.0, Math.sin(t * 2 + i) * 0.4, Math.cos(a) * 2.0 - 0.2, 0.3, 0.46, 0.3, i % 3 ? '#7a2aff' : '#ffd23f', { e: 0.95 }); }
      [-1, 1].forEach(function (k) { P(h, 'cone', k * 0.95, 1.35, -0.2, 0.45, 1.2, 0.45, '#3a1060', { rz: -k * 0.6 }); });
    },
    /* pets */
    coelho: function (b, t) { var y = Math.abs(Math.sin(t * 5)) * 0.14, h = J(b, 0, y, 0); P(h, 'ball', 0, 0.26, -0.05, 0.42, 0.38, 0.5, '#fff4f0'); P(h, 'ball', 0, 0.54, 0.18, 0.34, 0.32, 0.32, '#fff4f0'); [-1, 1].forEach(function (k) { P(h, 'ball', k * 0.09, 0.86, 0.14, 0.11, 0.42, 0.08, '#ffc0d0', { rz: -k * 0.2 }); }); eyes(h, 0.08, 0.57, 0.33, 0.06, '#c0305a'); P(h, 'ball', 0, 0.3, -0.32, 0.18, 0.18, 0.18, '#fff'); },
    fagulha: function (b, t) {
      var h = J(b, 0, 0.45 + Math.sin(t * 4) * 0.1, 0);
      P(h, 'ball', 0, 0, 0, 0.34, 0.34, 0.34, '#ff8a2a', { e: 0.9 });
      P(h, 'ball', 0, 0, 0, 0.5, 0.5, 0.5, '#ffd23f', { e: 1, a: 0.28 });
      P(h, 'cone', 0, 0.27, -0.04, 0.22, 0.3 + Math.sin(t * 11) * 0.06, 0.22, '#ffd23f', { e: 1 });
      eyes(h, 0.07, 0.02, 0.16, 0.055, '#3a1204');
    },
    brotinho: function (b, t, w) {
      var s = Math.sin(w) * 0.5;
      [-1, 1].forEach(function (k) { P(J(b, k * 0.1, 0.18, 0, k * s), 'cyl', 0, -0.08, 0, 0.11, 0.18, 0.11, '#7a5230'); });
      P(b, 'ball', 0, 0.38, 0, 0.42, 0.44, 0.4, '#8ad66a');
      [-1, 1].forEach(function (k) { P(b, 'ball', k * 0.16, 0.72, 0, 0.3, 0.06, 0.16, '#3fae4a', { rz: k * 0.5 }); });
      P(b, 'cyl', 0, 0.66, 0, 0.04, 0.16, 0.04, '#3f7a30');
      eyes(b, 0.09, 0.42, 0.19, 0.065, '#12301a');
    },
    morcegaz: function (b, t) {
      var h = J(b, 0, 0.75 + Math.sin(t * 5) * 0.1, 0), f = Math.sin(t * 13) * 0.6;
      P(h, 'ball', 0, 0, 0, 0.36, 0.36, 0.34, '#6b2f9e');
      [-1, 1].forEach(function (k) {
        var wg = J(h, k * 0.16, 0.04, -0.04, 0, 0, k * f);
        P(wg, 'box', k * 0.24, 0, 0, 0.46, 0.03, 0.26, '#2c1248');
        P(h, 'cone', k * 0.11, 0.24, 0, 0.1, 0.24, 0.08, '#ff5a6e', { rz: -k * 0.3 });
      });
      eyes(h, 0.08, 0.03, 0.17, 0.07, '#ffe94d', 1);
    },
    cogumelo: function (b, t, w) {
      var s = Math.sin(w) * 0.5;
      [-1, 1].forEach(function (k) { P(J(b, k * 0.11, 0.16, 0, k * s), 'ball', 0, -0.08, 0.03, 0.17, 0.14, 0.2, '#c9a878'); });
      P(b, 'taper', 0, 0.34, 0, 0.36, 0.42, 0.36, '#f4e4c0');
      P(b, 'ball', 0, 0.62, 0, 0.78, 0.4, 0.78, '#d8405a');
      [[0.2, 0.78, 0.18], [-0.22, 0.76, 0.06], [0.04, 0.82, -0.2]].forEach(function (p) { P(b, 'ball', p[0], p[1], p[2], 0.13, 0.07, 0.13, '#ffffff', { e: 0.4 }); });
      eyes(b, 0.08, 0.36, 0.18, 0.065, '#3a1a20');
    },
    kitsune: function (b, t, w) {
      quadruped(b, '#eef6ff', '#4ab8e8', w, 0.56);
      [-1, 0, 1].forEach(function (k) {
        var tail = J(b, k * 0.1, 0.5, -0.28, -0.8, k * 0.5 + Math.sin(t * 3 + k) * 0.15, 0);
        P(tail, 'ball', 0, 0.1, -0.16, 0.18, 0.2, 0.42, '#eef6ff');
        P(tail, 'ball', 0, 0.14, -0.38, 0.14, 0.14, 0.18, '#7ad7ff', { e: 0.9 });
      });
      P(b, 'ball', 0, 0.84, 0.42, 0.07, 0.07, 0.07, '#7ad7ff', { e: 1 });
    },
    golem_cristal: function (b, t, w) {
      DRAW.golem_pedra(mul(b, trs(0, 0, 0, 0, 0, 0, 0.44)), t, w);
      [[0, 1.05, 0], [-0.22, 0.82, 0], [0.24, 0.78, -0.05]].forEach(function (p, i) { P(b, 'cone', p[0], p[1], p[2], 0.16, 0.38 - i * 0.05, 0.16, '#7ae8ff', { e: 0.8, rz: -p[0] }); });
    },
    grifo: function (b, t, w) {
      var up = J(b, 0, 0.12 + Math.sin(t * 4) * 0.05, 0), f = Math.sin(t * 6) * 0.35;
      quadruped(up, '#d99a3c', '#f6e3b0', w, 0.66);
      P(up, 'ball', 0, 0.64, 0.34, 0.42, 0.42, 0.4, '#fdfaf0');
      P(up, 'cone', 0, 0.55, 0.62, 0.14, 0.24, 0.14, '#ffb02e', { rx: 1.9 });
      [-1, 1].forEach(function (k) {
        var wg = J(up, k * 0.2, 0.62, -0.06, 0, 0, k * (0.5 + f));
        P(wg, 'box', k * 0.34, 0, 0, 0.66, 0.04, 0.32, '#fdfaf0');
        P(wg, 'box', k * 0.62, 0, -0.1, 0.36, 0.03, 0.2, '#d99a3c');
      });
    },
    cerbero: function (b, t, w) {
      quadruped(b, '#2e2636', '#151018', w, 0.72);
      [-1, 0, 1].forEach(function (k) {
        var hd = J(b, k * 0.27, k ? 0.6 : 0.74, 0.4 + (k ? 0 : 0.06), 0, k * 0.4, 0);
        P(hd, 'ball', 0, 0, 0, 0.27, 0.25, 0.27, '#3a3044');
        P(hd, 'ball', 0, -0.05, 0.15, 0.14, 0.11, 0.17, '#151018');
        [-1, 1].forEach(function (j) { P(hd, 'cone', j * 0.08, 0.15, 0, 0.08, 0.15, 0.06, '#151018'); });
        eyes(hd, 0.065, 0.03, 0.12, 0.055, '#ff3a3a', 1);
      });
      P(b, 'cyl', 0, 0.58, 0.3, 0.5, 0.06, 0.3, '#ff7a2f', { e: 0.6 });
    },
    raiju: function (b, t, w) {
      quadruped(b, '#ffd23f', '#3a3450', w, 0.72);
      for (var i = 0; i < 4; i++) P(b, 'box', 0, 0.63, 0.22 - i * 0.15, 0.3, 0.04, 0.06, '#3a3450');
      [-1, 1].forEach(function (k) { P(b, 'cone', k * 0.2, 0.95, 0.3, 0.07, 0.36, 0.07, '#fff7a0', { e: 1, rz: -k * 0.6 }); });
      for (var j = 0; j < 3; j++) P(b, 'box', Math.sin(t * 9 + j * 2) * 0.4, 0.5 + Math.cos(t * 7 + j) * 0.3, Math.cos(t * 9 + j * 2) * 0.4, 0.04, 0.18, 0.04, '#bff4ff', { e: 1, rz: t * 6 + j });
    },
    leviata: function (b, t) {
      for (var i = 0; i < 7; i++) {
        var x = Math.sin(t * 3 - i * 0.8) * 0.16, y = 0.42 + Math.sin(t * 2.4 - i * 0.7) * 0.1 + (i < 2 ? 0.25 - i * 0.1 : 0), z = 0.32 - i * 0.17, r = 0.3 - i * 0.028;
        P(b, 'ball', x, y, z, r, r, r * 1.2, i % 2 ? '#1f8f9a' : '#35d0c0');
        P(b, 'cone', x, y + r * 0.6, z, 0.04, 0.16, 0.1, '#bff4ff', { e: 0.5 });
      }
      var hd = J(b, Math.sin(t * 3) * 0.16, 0.8 + Math.sin(t * 2.4) * 0.1, 0.42);
      P(hd, 'ball', 0, 0, 0.04, 0.34, 0.28, 0.4, '#35d0c0');
      [-1, 1].forEach(function (k) { P(hd, 'box', k * 0.24, 0.04, -0.06, 0.2, 0.18, 0.02, '#bff4ff', { e: 0.6, rz: k * 0.6 }); });
      eyes(hd, 0.09, 0.05, 0.2, 0.065, '#ffe94d', 1);
    },
    glacius: function (b, t, w) {
      dragon(mul(b, trs(0, 0.2 + Math.sin(t * 3) * 0.08, 0, 0, 0, 0, 0.78)), '#a8e4ff', '#3a7ac8', w);
      for (var i = 0; i < 3; i++) P(b, 'cone', 0, 0.86, 0.12 - i * 0.18, 0.11, 0.3, 0.11, '#eaffff', { e: 0.8 });
    },
    fenix: function (b, t) {
      var h = J(b, 0, 0.8 + Math.sin(t * 4) * 0.12, 0), f = Math.sin(t * 8) * 0.5;
      P(h, 'ball', 0, 0, 0, 0.34, 0.38, 0.46, '#ff6a2a', { e: 0.5 });
      P(h, 'ball', 0, 0.26, 0.2, 0.26, 0.26, 0.26, '#ffb52e', { e: 0.6 });
      P(h, 'cone', 0, 0.24, 0.4, 0.09, 0.18, 0.09, '#ffe94d', { rx: 1.7 });
      P(h, 'cone', 0, 0.5, 0.14, 0.12, 0.26, 0.12, '#ffe94d', { e: 1, rx: -0.5 });
      eyes(h, 0.07, 0.29, 0.31, 0.05, '#3a0a04');
      [-1, 1].forEach(function (k) {
        var wg = J(h, k * 0.14, 0.06, 0, 0, 0, k * (0.25 + f));
        P(wg, 'box', k * 0.3, 0, 0, 0.56, 0.04, 0.3, '#ff4a2a', { e: 0.5 });
        P(wg, 'box', k * 0.66, 0, -0.06, 0.34, 0.03, 0.2, '#ffd23f', { e: 1 });
      });
      for (var i = -1; i <= 1; i++) P(h, 'ball', i * 0.11, -0.14, -0.42 - Math.abs(i) * -0.06, 0.09, 0.07, 0.5, i ? '#ff4a2a' : '#ffd23f', { e: 0.9, ry: i * 0.3 });
    },
    umbra: function (b, t, w) {
      var up = mul(b, trs(0, 0.24 + Math.sin(t * 3) * 0.08, 0, 0, 0, 0, 0.86));
      dragon(up, '#1c1230', '#6b2fc4', w);
      eyes(up, 0.11, 0.66, 0.7, 0.08, '#ff5aff', 1);
      for (var i = 0; i < 5; i++) P(b, 'rock', Math.sin(t * 2 + i * 1.26) * 0.6, 0.5 + Math.sin(t * 3 + i) * 0.2, Math.cos(t * 2 + i * 1.26) * 0.6, 0.11, 0.15, 0.11, '#c95bff', { e: 1 });
    },
    serafim: function (b, t) {
      var h = J(b, 0, 0.62 + Math.sin(t * 3) * 0.1, 0);
      P(h, 'taper', 0, 0, 0, 0.42, 0.62, 0.36, '#fdfaf0', { e: 0.3 });
      P(h, 'ball', 0, 0.48, 0, 0.32, 0.32, 0.3, '#ffe0bd');
      P(h, 'ball', 0, 0.56, -0.04, 0.36, 0.26, 0.34, '#ffd95a');
      eyes(h, 0.065, 0.47, 0.14, 0.045, '#3a2a60');
      for (var i = 0; i < 8; i++) P(h, 'ball', Math.cos(i * 0.785) * 0.19, 0.78, Math.sin(i * 0.785) * 0.19, 0.08, 0.05, 0.08, '#ffe36b', { e: 1 });
      [-1, 1].forEach(function (k) {
        [0, 1, 2].forEach(function (j) {
          var wg = J(h, k * 0.16, 0.22 - j * 0.16, -0.14, 0, 0, k * (0.65 - j * 0.55 + Math.sin(t * 5 + j) * 0.15));
          P(wg, 'box', k * 0.3, 0, 0, 0.58 - j * 0.09, 0.05, 0.14, j ? '#fdfaf0' : '#ffe9a0', { e: 0.6 });
        });
      });
    },
    solaris: function (b, t, w) {
      var up = mul(b, trs(0, 0.3 + Math.sin(t * 3) * 0.1, 0, 0, 0, 0, 0.92));
      dragon(up, '#ffcf3f', '#ff6a1c', w);
      var halo = J(up, 0, 0.98, 0.3);
      for (var i = 0; i < 10; i++) { var a = i * 0.628 + t; P(halo, 'cone', Math.cos(a) * 0.42, Math.sin(a) * 0.42, -0.1, 0.09, 0.2, 0.05, '#fff3a0', { e: 1, rz: a - 1.57 }); }
      P(b, 'ball', 0, 0.75, 0, 1.3, 1.1, 1.3, '#ffd23f', { e: 1, a: 0.13 });
    },
    nyx: function (b, t) {
      var h = J(b, 0, 0.7 + Math.sin(t * 2.6) * 0.12, 0);
      P(h, 'cone', 0, -0.05, 0, 0.66, 0.78, 0.6, '#221452', { e: 0.2 });
      P(h, 'ball', 0, 0.44, 0, 0.32, 0.32, 0.3, '#d8ccff');
      P(h, 'ball', 0, 0.5, -0.07, 0.44, 0.34, 0.34, '#4a2fa0');
      eyes(h, 0.065, 0.43, 0.145, 0.055, '#2a0a5a');
      [-1, 0, 1].forEach(function (k) { P(h, 'cone', k * 0.11, 0.74 - Math.abs(k) * 0.05, 0, 0.07, 0.22, 0.05, '#bff4ff', { e: 1 }); });
      P(h, 'ball', 0, 0.2, -0.3, 1.0, 1.0, 0.06, '#8f7bff', { e: 1, a: 0.3 });
      for (var i = 0; i < 7; i++) P(b, 'rock', Math.sin(t * 1.6 + i * 0.9) * 0.72, 0.4 + (i % 4) * 0.28, Math.cos(t * 1.6 + i * 0.9) * 0.72, 0.09, 0.12, 0.09, i % 2 ? '#fff3a0' : '#bff4ff', { e: 1 });
    }
  };

  /* ---------- cenário estático ---------- */
  var THEME = {
    vila: { g: ['#6fbf4f', '#66b449'], path: '#d6ab6c', sky: '#f7a97a', fog: '#d98d86', sun: [0.75, 0.55, 0.38], amb: [0.66, 0.6, 0.72], mote: '#ffe58a' },
    floresta: { g: ['#3f9a55', '#39904f'], path: '#a98a5a', sky: '#3f6f7a', fog: '#31545f', sun: [0.55, 0.6, 0.45], amb: [0.55, 0.68, 0.74], mote: '#b8ff9a' },
    caverna: { g: ['#6a6478', '#645e72'], path: '#8a7d70', sky: '#120f1e', fog: '#1a1530', sun: [0.35, 0.35, 0.55], amb: [0.55, 0.55, 0.75], mote: '#7fe9ff' },
    vulcao: { g: ['#6b4a45', '#63443f'], path: '#9a6a52', sky: '#3a0f12', fog: '#4a1a17', sun: [0.75, 0.42, 0.3], amb: [0.68, 0.52, 0.5], mote: '#ff8a3c' },
    castelo: { g: ['#66668a', '#5c5c80'], path: '#9a4a66', sky: '#17132f', fog: '#221b44', sun: [0.45, 0.42, 0.7], amb: [0.58, 0.55, 0.8], mote: '#d29bff' },
    campos: { g: ['#c9c253', '#c0b84a'], path: '#c99a62', sky: '#ffc27a', fog: '#e8a878', sun: [0.75, 0.6, 0.35], amb: [0.68, 0.62, 0.65], mote: '#fff0a0' },
    praia: { g: ['#e8d596', '#e2cc8a'], path: '#c8a46a', sky: '#6fb8d8', fog: '#8fc4d8', sun: [0.7, 0.62, 0.5], amb: [0.66, 0.68, 0.76], mote: '#ffffff' },
    pantano: { g: ['#5a7048', '#536842'], path: '#7a6a48', sky: '#4a5a3a', fog: '#4f5f42', sun: [0.45, 0.55, 0.3], amb: [0.58, 0.66, 0.55], mote: '#c8ff5a' },
    neve: { g: ['#e6eef8', '#dbe5f2'], path: '#aebbd0', sky: '#8fa8d0', fog: '#a8bcdc', sun: [0.45, 0.45, 0.5], amb: [0.62, 0.68, 0.82], mote: '#ffffff' },
    torre: { g: ['#3a3450', '#342e48'], path: '#2f6a5a', sky: '#05140f', fog: '#0c2a22', sun: [0.3, 0.6, 0.45], amb: [0.5, 0.62, 0.66], mote: '#5affb0' },
    arena: { g: ['#d6b77c', '#cdae72'], path: '#b9925a', sky: '#1c1a3a', fog: '#2a2550', sun: [0.7, 0.6, 0.5], amb: [0.65, 0.62, 0.75], mote: '#ffe58a' }
  };
  function rnd(x, y, s) { var v = Math.sin(x * 127.1 + y * 311.7 + (s || 0) * 74.7) * 43758.5453; return v - Math.floor(v); }
  function tint(h, k) { var c = color(h); return [c[0] * k, c[1] * k, c[2] * k]; }
  var ROOFS = ['#c4483c', '#3f6fb8', '#c47a2c', '#7a4fa8', '#2f9a62', '#b8456f'];

  function build(id) {
    var map = G.data.maps[id], lairId = id, d = [];
    id = map.theme || id;
    var th = THEME[id] || THEME.vila;
    decor = [];
    var houses = map.houses.map(function (h, i) { return h.concat(ROOFS[i % ROOFS.length]); });
    function house(x, y) { return houses.some(function (h) { return x >= h[0] && x < h[0] + h[2] && y >= h[1] && y < h[1] + h[3]; }); }
    for (var y = -4; y < map.h + 4; y++) for (var x = -4; x < map.w + 4; x++) {
      var out = x < 0 || y < 0 || x >= map.w || y >= map.h;
      var t = out ? map.tiles[0][0] : map.tiles[y][x], r = rnd(x, y), k = 0.93 + r * 0.14;
      var ground = tint(t === 'd' ? th.path : th.g[(x + y) & 1], k);
      if (t === '~' || t === 'L') {
        var lava = t === 'L';
        quad(d, [x, -0.18, y + 1], [x + 1, -0.18, y + 1], [x + 1, -0.18, y], [x, -0.18, y], color(lava ? '#ff6a1c' : '#35a7e0'), lava ? 2 : 1);
        box(d, x, -0.5, y - 0.001, x + 1, -0.3, y + 0.001, tint(th.g[0], 0.55));
        quad(d, [x, -0.18, y], [x + 1, -0.18, y], [x + 1, 0, y], [x, 0, y], tint(th.g[0], 0.6));
        if (lava && r > 0.8) decor.push({ x: x + 0.5, z: y + 0.5, c: '#ff9a3c' });
        continue;
      }
      quad(d, [x, 0, y + 1], [x + 1, 0, y + 1], [x + 1, 0, y], [x, 0, y], ground);
      if (!out && (t === '.' || t === ',') && rnd(x, y, 21) > 0.5) for (var g3 = 0; g3 < 3; g3++) frustum(d, x + 0.15 + rnd(x, y, 22 + g3) * 0.7, 0, y + 0.15 + rnd(x, y, 27 + g3) * 0.7, 0.035, 0, 0.1 + rnd(x, y, 31 + g3) * 0.08, 3, tint(th.g[0], 1.16 + g3 * 0.06), g3);
      if (!out && t === 'd' && rnd(x, y, 40) > 0.6) frustum(d, x + rnd(x, y, 41) * 0.8 + 0.1, 0, y + rnd(x, y, 42) * 0.8 + 0.1, 0.09, 0.05, 0.05, 6, tint(th.path, 0.82), x);
      if (t === '#') {
        if (house(x, y)) continue;
        var hh = out ? 0.9 : 0.95 + (id === 'caverna' ? r * 0.8 : 0);
        var wc = id === 'caverna' ? '#4c4560' : id === 'castelo' ? '#8a86ac' : '#9a948c';
        box(d, x, 0, y, x + 1, hh, y + 1, tint(wc, k));
        if (id === 'castelo' && (x + y) % 2) box(d, x + 0.2, hh, y + 0.2, x + 0.8, hh + 0.3, y + 0.8, tint(wc, 1.1));
        if (id === 'caverna' && r > 0.86) { frustum(d, x + 0.5, hh, y + 0.5, 0.18, 0, 0.7, 5, tint('#59e0ff', 1.2), r * 6); }
        if (id === 'castelo' && !out && r > 0.9) decor.push({ x: x + 0.5, z: y + 0.5, y: hh + 0.5, c: '#c77bff', torch: 1 });
      } else if (t === 'T') {
        var tx = x + 0.5 + (r - 0.5) * 0.2, tz = y + 0.5 + (rnd(x, y, 2) - 0.5) * 0.2, s = 0.85 + rnd(x, y, 3) * 0.5;
        frustum(d, tx, 0, tz, 0.14, 0.1, 0.55 * s, 6, color('#7a4e2c'));
        var leaf = id === 'neve' ? '#cfe8f2' : id === 'praia' ? '#3fae6a' : id === 'campos' ? (r > 0.7 ? '#e0a23a' : '#5fae3f') : id === 'pantano' ? '#4f6f3a' : id === 'vila' ? (r > 0.75 ? '#f08a6a' : '#4aa84a') : (r > 0.8 ? '#2f8f7a' : '#2e7d3e');
        [0, 1, 2].forEach(function (i) { frustum(d, tx, (0.4 + i * 0.36) * s, tz, (0.56 - i * 0.12) * s, 0, 0.66 * s, 7, tint(leaf, 0.9 + i * 0.14), r * 6 + i); });
      } else if (t === 'R') {
        var rc = id === 'vulcao' ? '#4a3230' : '#8d879a';
        frustum(d, x + 0.5, 0, y + 0.5, 0.48, 0.28, 0.42 + r * 0.3, 6, tint(rc, k), r * 6);
        frustum(d, x + 0.45, 0.4 + r * 0.3, y + 0.5, 0.28, 0, 0.3, 6, tint(rc, 1.15), r * 9);
      } else if (t === ',') {
        for (var i = 0; i < 6; i++) frustum(d, x + 0.1 + rnd(x, y, i) * 0.8, 0, y + 0.1 + rnd(x, y, i + 9) * 0.8, 0.06, 0, 0.22 + rnd(x, y, i + 3) * 0.2, 3, tint('#9be05a', id === 'castelo' ? 0.6 : 0.95), i);
      } else if (r > 0.86 && !out) {
        var fx = x + 0.2 + rnd(x, y, 4) * 0.6, fz = y + 0.2 + rnd(x, y, 5) * 0.6;
        if (id === 'vila' || id === 'floresta' || id === 'campos') { frustum(d, fx, 0, fz, 0.015, 0.015, 0.14, 3, color('#2f7a30')); frustum(d, fx, 0.13, fz, 0.02, 0.09, 0.06, 5, color(['#ff6fa5', '#ffe14d', '#ffffff', '#9a8cff'][Math.floor(rnd(x, y, 6) * 4)])); }
        else frustum(d, fx, 0, fz, 0.1, 0.04, 0.07, 5, tint(th.path, 0.8), r);
      }
    }
    {
      houses.forEach(function (h) {
        var x0 = h[0], z0 = h[1], x1 = x0 + h[2], z1 = z0 + h[3], rc = color(h[4]), mz = (z0 + z1) / 2;
        box(d, x0 + 0.1, 0, z0 + 0.1, x1 - 0.1, 1.15, z1 - 0.1, color('#f0dcbb'));
        quad(d, [x0 - 0.15, 1.1, z1 + 0.15], [x1 + 0.15, 1.1, z1 + 0.15], [x1 + 0.15, 2.2, mz], [x0 - 0.15, 2.2, mz], rc);
        quad(d, [x1 + 0.15, 1.1, z0 - 0.15], [x0 - 0.15, 1.1, z0 - 0.15], [x0 - 0.15, 2.2, mz], [x1 + 0.15, 2.2, mz], tint(h[4], 0.8));
        tri(d, [x0 + 0.1, 1.15, z0 + 0.1], [x0 + 0.1, 1.15, z1 - 0.1], [x0 + 0.1, 2.15, mz], color('#e0c8a0'));
        tri(d, [x1 - 0.1, 1.15, z1 - 0.1], [x1 - 0.1, 1.15, z0 + 0.1], [x1 - 0.1, 2.15, mz], color('#e0c8a0'));
        box(d, x0 + 2.1, 0, z1 - 0.12, x0 + 2.9, 0.82, z1 - 0.06, color('#7a4a2a'));
        [0.7, 3.7].forEach(function (o) { if (o + 0.6 < h[2]) box(d, x0 + o, 0.45, z1 - 0.12, x0 + o + 0.6, 0.9, z1 - 0.07, color('#ffd667')); });
        box(d, x1 - 1.1, 1.5, mz - 0.5, x1 - 0.75, 2.45, mz - 0.15, color('#8a6a5c'));
      });
      map.lamps.forEach(function (p) {
        frustum(d, p[0] + 0.5, 0, p[1] + 0.5, 0.07, 0.05, 1.1, 6, color('#4a3728'));
        decor.push({ x: p[0] + 0.5, z: p[1] + 0.5, y: 1.22, c: '#ffcf5a', torch: 1 });
      });
    }
    if (world) gl.deleteBuffer(world.b);
    world = upload(d);
    worldId = lairId;
  }

  /* ---------- partículas ---------- */
  function spark(x, y, z, col, n, spd, size, up, life) {
    var c = color(col);
    for (var i = 0; i < n && parts.length < 450; i++) {
      var a = Math.random() * 6.283, v = Math.random() * spd;
      parts.push({ x: x, y: y, z: z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (up || 0) + Math.random() * spd * 0.7, g: up ? 0.5 : 4, c: c, s: size || 0.2, t: 0, d: (life || 0.7) * (0.6 + Math.random() * 0.6) });
    }
  }
  function drawParts(dt, H) {
    var data = [];
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.t += dt;
      if (p.t >= p.d) { parts.splice(i, 1); continue; }
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      var k = p.t / p.d;
      data.push(p.x, p.y, p.z, p.c[0], p.c[1], p.c[2], Math.min(1, (1 - k) * 1.6), p.s);
    }
    if (!data.length) return;
    gl.useProgram(pprog);
    gl.uniformMatrix4fv(ploc.vp, false, VP);
    gl.uniform1f(ploc.k, H * 1.2);
    gl.bindBuffer(gl.ARRAY_BUFFER, pbuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    for (var a = 0; a < 4; a++) gl.disableVertexAttribArray(a);
    [['p', 3, 0], ['c', 4, 12], ['s', 1, 28]].forEach(function (q) {
      gl.enableVertexAttribArray(ploc[q[0]]);
      gl.vertexAttribPointer(ploc[q[0]], q[1], gl.FLOAT, false, 32, q[2]);
    });
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.drawArrays(gl.POINTS, 0, data.length / 8);
    gl.depthMask(true);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (var b = 0; b < 4; b++) gl.disableVertexAttribArray(b);
  }

  /* ---------- texto sobre a cena ---------- */
  function project(x, y, z) {
    var w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15];
    if (w <= 0) return null;
    var px = (VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w, py = (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w;
    return [(px * 0.5 + 0.5) * ov.clientWidth, (0.5 - py * 0.5) * ov.clientHeight];
  }
  function label(t, x, y, z, col, size) {
    if (G.cut && G.cut.active()) return;
    var p = project(x, y, z);
    if (!p) return;
    ctx.font = 'bold ' + (size || 12) + 'px system-ui,sans-serif';
    ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,5,20,.85)';
    ctx.fillStyle = col || '#fff';
    G.icons.draw(ctx, t, p[0], p[1], size || 12);
  }
  function hpbar(x, y, z, k, w) {
    if (G.cut && G.cut.active()) return;
    var p = project(x, y, z);
    if (!p) return;
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(p[0] - w / 2 - 1, p[1] - 1, w + 2, 7);
    ctx.fillStyle = k > 0.5 ? '#5fe06a' : k > 0.25 ? '#ffc43d' : '#ff4d5e'; ctx.fillRect(p[0] - w / 2, p[1], w * Math.max(0, k), 5);
  }

  /* ---------- quadro ---------- */
  var walkers = new WeakMap(), heroAnim = { x: 0, z: 0, w: 0, yaw: 0, atk: 0 };
  function anim(o, x, z, dt) {
    var a = walkers.get(o);
    if (!a) walkers.set(o, a = { x: x, z: z, w: 0, yaw: 0 });
    var dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz);
    if (d > 0.002 && d < 1) { a.w += d * 7; var to = Math.atan2(dx, dz); a.yaw += Math.atan2(Math.sin(to - a.yaw), Math.cos(to - a.yaw)) * Math.min(1, dt * 12); } else a.w *= 0.8;
    a.x = x; a.z = z;
    return a;
  }
  function begin(th, eye, at, fov) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(2, Math.round(cv.clientWidth * dpr)), h = Math.max(2, Math.round(cv.clientHeight * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; ov.width = w; ov.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    VP = mul(persp(fov, w / h, 0.5, 80), lookAt(eye, at));
    var f = color(th.fog), s = color(th.sky);
    gl.viewport(0, 0, w, h);
    gl.clearColor(s[0], s[1], s[2], 1);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(loc.vp, false, VP);
    gl.uniform3fv(loc.fog, f); gl.uniform3fv(loc.sun, th.sun); gl.uniform3fv(loc.sky, th.amb);
    gl.uniform3fv(loc.eye, eye); gl.uniform3fv(loc.hero, [at[0], 0.6, at[2]]);
    gl.uniform1f(loc.t, clock);
    return h;
  }

  function look(h) { var o = { sword: true }; for (var k in h) o[k] = h[k]; return G.gear ? G.gear.look(o) : o; }

  function preview(hero, pet) {
    if (!ok && !setup()) return;
    clock = performance.now() / 1000;
    var wide = cv.clientWidth > cv.clientHeight;
    var H = begin(THEME.arena, wide ? [1.5, 1.7, 5.6] : [0, 1.6, 7.4], wide ? [1.5, 0.4, 0] : [0, -0.85, 0], 0.7);
    var turn = Math.sin(clock * 0.8) * 0.7;
    put(mesh.cyl, trs(0, -0.1, 0, 0, 0, 0, 2.7, 0.18, 2.7), color('#6d5bd0'));
    put(mesh.cyl, trs(0, 0, 0, 0, 0, 0, 2.3, 0.04, 2.3), color('#8f7bf0'), { e: 0.3 });
    human(trs(-0.35, 0.02, 0, turn, 0, 0, 1.15), look(hero), 0, 0);
    if (pet && DRAW[pet]) DRAW[pet](trs(0.65, 0.02, 0.25, turn - 0.4, 0, 0, 0.9), clock, 0);
    if (Math.random() < 0.25) spark((Math.random() - 0.5) * 2.4, 0.1, (Math.random() - 0.5) * 2, '#c9b8ff', 1, 0.1, 0.16, 0.5, 1.6);
    var dt = lastT ? Math.min(0.05, clock - lastT) : 0;
    lastT = clock;
    drawParts(dt, H);
  }

  /* a vila vive no escuro até Morvan cair; depois amanhece de verdade */
  function mixHex(a, b, k) {
    var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), o = 0;
    [16, 8, 0].forEach(function (d) { o |= Math.round((x >> d & 255) * (1 - k) + (y >> d & 255) * k) << d; });
    return '#' + (o + 16777216).toString(16).slice(1);
  }
  function village(k) {
    k = Math.round(k * 40) / 40;
    var night = { sky: '#1d1840', fog: '#332c5c', sun: [0.36, 0.3, 0.42], amb: [0.56, 0.5, 0.74] };
    var day = { sky: '#ffd29a', fog: '#f4c4a0', sun: [0.88, 0.68, 0.42], amb: [0.72, 0.66, 0.68] };
    function v(a, b) { return a.map(function (n, i) { return n * (1 - k) + b[i] * k; }); }
    return { g: THEME.vila.g, path: THEME.vila.path, mote: THEME.vila.mote, sky: mixHex(night.sky, day.sky, k), fog: mixHex(night.fog, day.fog, k), sun: v(night.sun, day.sun), amb: v(night.amb, day.amb) };
  }
  function danger(z) {
    var k = Math.min(1, z.t / z.wait);
    put(mesh.cyl, trs(z.x, 0.03, z.y, 0, 0, 0, z.r * 2, 0.01, z.r * 2), color('#ff2d4a'), { e: 1, a: 0.25 });
    put(mesh.cyl, trs(z.x, 0.04, z.y, 0, 0, 0, z.r * 2 * k, 0.01, z.r * 2 * k), color('#ff7a2a'), { e: 1, a: 0.45 });
  }
  function frustumProps(b, on) {
    P(b, 'rock', 0, 0.2, 0, 0.9, 0.4, 0.9, '#5a5470');
    if (on) [[-0.2, 0.55, 0], [0.18, 0.65, 0.1], [0.05, 0.5, -0.2]].forEach(function (c) { P(b, 'rock', c[0], c[1], c[2], 0.22, 0.6, 0.22, '#59e0ff', { e: 0.9 }); });
  }
  function actor(a) {
    var x = a.x, z = a.y, yaw = a.yaw || 0;
    if (a.gem) {
      var big = a.big ? 1.8 : 1, gy = (a.big ? 1.7 : 1.5) + Math.sin(clock * 2) * 0.12;
      put(mesh.rock, trs(x, gy, z, clock * 1.5, 0, 0, 0.3 * big, 0.45 * big, 0.3 * big), color('#ffd23f'), { e: 1 });
      put(mesh.ball, trs(x, gy, z, 0, 0, 0, 1.1 * big), color('#ffb300'), { e: 1, a: 0.22 });
      if (a.big) for (var i = 0; i < 5; i++) { var an = clock * 2 + i * 1.257; put(mesh.rock, trs(x + Math.sin(an) * 1.1, gy + Math.sin(clock * 3 + i) * 0.2, z + Math.cos(an) * 1.1, clock * 3, 0, 0, 0.18, 0.28, 0.18), color('#ffe36b'), { e: 1 }); }
      return;
    }
    shadow(x, z, a.monster ? 0.7 : 0.32);
    if (a.monster) {
      var base = a.kneel ? trs(x, -0.12, z, yaw, 0.22, 0, 0.92) : trs(x, 0, z, yaw, 0, 0, a.small ? 0.8 : 1);
      (DRAW[a.monster] || DRAW.slime)(base, clock * (a.kneel ? 0.25 : 1), 0);
      return;
    }
    var hop = a.cheer ? Math.abs(Math.sin(clock * 6 + x * 3)) * 0.18 : Math.sin(clock * 2 + x) * 0.012;
    var h = a.sword ? look(a.look) : a.look;
    human(trs(x, hop, z, yaw, 0, 0, a.small ? 0.78 : 1), h, a.cheer ? clock * 6 : 0, a.cheer ? 0.4 : 0);
    if (a.mirror) {
      P(trs(x, 0, z), 'box', 0, 0.85, 0.4, 1.15, 1.75, 0.04, '#9fe8ff', { a: 0.25, e: 0.8 });
      [-0.62, 0.62].forEach(function (k) { P(trs(x, 0, z), 'box', k, 0.85, 0.4, 0.1, 1.85, 0.1, '#e8b83a', { e: 0.3 }); });
      [0, 1.78].forEach(function (y) { P(trs(x, 0, z), 'box', 0, y, 0.4, 1.34, 0.11, 0.11, '#e8b83a', { e: 0.3 }); });
    }
    label(a.name, x, a.small ? 1.5 : 1.85, z, '#ffe9a8', 12);
  }

  function frame() {
    var s = G.state, cine = s && G.cut && G.cut.cam(), stage = (cine && cine.stage) || {};
    var view = s && (stage.map || s.mapId), away = s && view !== s.mapId, map = s && G.data.maps[view];
    if (!map || (!ok && !setup())) return;
    clock = performance.now() / 1000;
    var dt = lastT ? Math.min(0.05, clock - lastT) : 0.016;
    lastT = clock;
    if (worldId !== view) { build(view); parts.length = 0; texts.length = 0; }
    var th = THEME[map.theme || view] || THEME.vila;
    var dawn = stage.dawn ? stage.dawn[0] + (stage.dawn[1] - stage.dawn[0]) * cine.k : s.flags.boss_morvan ? 1 : 0;
    if (view === 'vila') th = village(!cine && G.mission && G.mission.night() ? 0 : dawn);
    var asp = cv.clientWidth / Math.max(1, cv.clientHeight);
    var dist = Math.max(11.5, Math.min(17, 4.6 / (Math.tan(0.36) * asp)));
    shake = Math.max(0, shake - dt * 3);
    var jx = Math.sin(clock * 70) * shake * 0.15;
    var at = [s.x + jx, 0.4, s.y + (asp < 1 ? 1 : 0.2)];
    var eye = [at[0], at[1] + dist * 0.79, at[2] + dist * 0.62];
    if (cine) {
      var cd = cine.dist * (asp < 1 ? 1.25 : 1);
      at = [cine.x, cine.y, cine.z];
      eye = [at[0] + Math.sin(cine.yaw) * cd * 0.8, at[1] + cd * cine.h, at[2] + Math.cos(cine.yaw) * cd * 0.8];
    }
    var H = begin(th, eye, at, 0.72);
    gl.uniform3fv(loc.hero, [s.x, 0.7, s.y]);
    put(world, trs(0, 0, 0), [1, 1, 1]);

    decor.forEach(function (q) {
      if (Math.abs(q.x - (cine ? cine.x : s.x)) > 16 || Math.abs(q.z - (cine ? cine.z : s.y)) > 16) return;
      if (q.torch && view === 'vila' && dawn > 0.7) return;
      if (q.torch) {
        put(mesh.ball, trs(q.x, q.y, q.z, 0, 0, 0, 0.24, 0.28, 0.24), color(q.c), { e: 1 });
        put(mesh.ball, trs(q.x, q.y, q.z, 0, 0, 0, 0.6 + Math.sin(clock * 7 + q.x) * 0.05), color(q.c), { e: 1, a: 0.18 });
      } else if (Math.random() < dt * 1.5) spark(q.x, 0, q.z, q.c, 1, 0.3, 0.18, 0.8, 1.2);
    });
    /* rastro dourado até o objetivo */
    var guide = !cine && G.journey && G.journey.guide();
    if (guide) {
      guide.path.forEach(function (q, i) {
        var bob = Math.sin(clock * 5 - i * 0.7);
        put(mesh.rock, trs(q[0], 0.18 + bob * 0.07, q[1], clock * 2, 0, 0, 0.2 + bob * 0.05, 0.15, 0.2 + bob * 0.05), color(i % 2 ? '#ffffff' : '#ffb300'), { e: 1, a: Math.max(0.4, 1 - i * 0.05) });
      });
      if (guide.end) {
        put(mesh.cyl, trs(guide.end[0], 1.6, guide.end[1], 0, 0, 0, 0.3 + Math.sin(clock * 3) * 0.05, 3.2, 0.3), color('#ffe36b'), { e: 1, a: 0.28 });
        if (Math.random() < dt * 8) spark(guide.end[0], 0.2, guide.end[1], '#ffe36b', 1, 0.3, 0.22, 1.4, 1.2);
      }
    }
    /* portais */
    (map.portals || []).forEach(function (p, i) {
      if (p.secret && !s.flags[p.requiresFlag]) return;
      var locked = (p.minLevel && s.level < p.minLevel) || (p.requiresFlag && !s.flags[p.requiresFlag]);
      var c = locked ? '#777788' : p.lair ? '#ff4d6e' : '#a86bff', x = p.x + 0.5, z = p.y + 0.5;
      if (Math.abs(x - s.x) > 20 || Math.abs(z - s.y) > 16) return;
      put(mesh.cyl, trs(x, 0.04, z, 0, 0, 0, 0.95, 0.06, 0.95), color(c), { e: 0.8 });
      for (var k = 0; k < 3; k++) put(mesh.rock, trs(x + Math.sin(clock * 2 + k * 2.1) * 0.38, 0.4 + k * 0.28, z + Math.cos(clock * 2 + k * 2.1) * 0.38, clock * 3, 0, 0, 0.14, 0.2, 0.14), color(c), { e: 0.9 });
      if (!locked && Math.random() < dt * 8) spark(x + Math.random() - 0.5, 0.1, z + Math.random() - 0.5, '#c9a0ff', 1, 0.15, 0.2, 1.2, 1);
      var area = G.data.lore.areas[p.to];
      if (p.lair && area) label('Chefe: ' + area.name, x, 1.9, z + 0.5, '#ffb3bd', 13);
      else if (i % 2 === 0 && area) label((locked ? '🔒 ' : '➜ ') + area.name, x, 1.6, z + 0.5, '#e6d4ff', 11);
    });
    /* baús do mapa e baús deixados por monstros */
    var TC = [['#9a5a28', '#ffe36b'], ['#2f9a52', '#9dffb0'], ['#2f6ab8', '#7ad7ff'], ['#d99a14', '#fff3a0']];
    function chest(x, z, tier, open, size, hop) {
      if (Math.abs(x - s.x) > 20 || Math.abs(z - s.y) > 14) return;
      var b = trs(x, hop, z, 0, 0, 0, size), c = TC[tier];
      shadow(x, z, 0.4 * size);
      P(b, 'box', 0, 0.2, 0, 0.66, 0.4, 0.46, c[0]);
      P(b, 'box', 0, 0.2, 0.235, 0.12, 0.4, 0.02, '#f2c441');
      P(b, 'box', 0, open ? 0.62 : 0.46, open ? -0.27 : 0, 0.7, 0.14, 0.5, c[0], { rx: open ? -1.4 : 0 });
      if (!open) { P(b, 'ball', 0, 0.34, 0.25, 0.14, 0.14, 0.09, c[1], { e: 1 }); if (Math.random() < dt * (2 + tier * 3)) spark(x, 0.5, z, c[1], 1, 0.3, 0.22, 0.7, 1); }
    }
    (map.chests || []).forEach(function (c) { chest(c.x + 0.5, c.y + 0.5, c.tier, s.flags['chest_' + s.mapId + '_' + c.id], 1, 0); });
    G.loot.drops.forEach(function (d) { chest(d.x, d.y, d.tier, false, 0.75, Math.abs(Math.sin(d.age * 4)) * 0.25); });
    /* NPCs */
    (stage.actors ? [] : map.npcs || []).forEach(function (n) {
      var x = n.x + 0.5, z = n.y + 0.5, info = G.data.lore.npcs[n.id];
      if (!info || Math.abs(x - s.x) > 20 || Math.abs(z - s.y) > 14) return;
      shadow(x, z, 0.32);
      human(trs(x, Math.sin(clock * 2 + x) * 0.012, z, Math.atan2(s.x - x, s.y - z)), info.look, 0, 0);
      if (info) label(info.name, x, 1.8, z, '#ffe9a8');
      put(mesh.cone, trs(x, 2.15 + Math.sin(clock * 4) * 0.08, z, clock * 2, Math.PI, 0, 0.2, 0.26, 0.2), color('#ffd23f'), { e: 1 });
      if (Math.hypot(x - s.x, z - s.y) <= 1.4) label('✋ Falar', x, 0.1, z + 0.8, '#fff');
    });
    /* objetos das missões */
    if (G.mission && !away && !stage.actors) {
      G.mission.objects().forEach(function (o) {
        var x = o.x + 0.5, z = o.y + 0.5;
        if (Math.abs(x - s.x) > 20 || Math.abs(z - s.y) > 14) return;
        var b = trs(x, 0, z), bob = Math.sin(clock * 3 + x) * 0.08;
        shadow(x, z, 0.35);
        if (o.type === 'person') human(trs(x, 0, z, Math.atan2(s.x - x, s.y - z)), o.look, 0, 0);
        else if (o.type === 'crystal') { P(b, 'rock', 0, 0.75 + bob, 0, 0.5, 1.2, 0.5, o.color, { e: o.on ? 1 : 0.35 }); if (o.on) P(b, 'ball', 0, 0.75, 0, 1.4, 1.4, 1.4, o.color, { e: 1, a: 0.18 }); }
        else if (o.type === 'stone') { P(b, 'box', 0, 0.55, 0, 0.8, 1.1, 0.22, '#8d879a'); P(b, 'box', 0, 0.7, 0.13, 0.5, 0.08, 0.02, '#ffe36b', { e: 1 }); P(b, 'box', 0, 0.5, 0.13, 0.4, 0.08, 0.02, '#ffe36b', { e: 1 }); }
        else if (o.type === 'anvil') { P(b, 'box', 0, 0.2, 0, 0.5, 0.4, 0.4, '#3a3444'); P(b, 'box', 0.05, 0.52, 0, 0.95, 0.24, 0.46, '#59606e'); P(b, 'ball', 0, 0.75, 0, 0.24, 0.2, 0.24, '#ff8a2a', { e: 1 }); }
        else if (o.type === 'paper') { P(b, 'box', 0, 0.6 + bob, 0, 0.5, 0.62, 0.03, '#fff6dc', { e: 0.8 }); P(b, 'ball', 0, 0.68 + bob, 0.03, 0.18, 0.18, 0.02, '#ffb300', { e: 1 }); P(b, 'ball', 0, 0.6, 0, 1.2, 1.2, 1.2, '#ffe36b', { e: 1, a: 0.14 }); }
        else if (o.type === 'brazier') { P(b, 'cyl', 0, 0.3, 0, 0.2, 0.6, 0.2, '#4a3728'); P(b, 'cyl', 0, 0.66, 0, 0.7, 0.18, 0.7, '#59606e'); if (o.on) { P(b, 'cone', 0, 1.05, 0, 0.5, 0.7 + Math.sin(clock * 11 + x) * 0.12, 0.5, '#ffb300', { e: 1 }); P(b, 'ball', 0, 1, 0, 1.3, 1.3, 1.3, '#ff8a2a', { e: 1, a: 0.18 }); } }
        else if (o.type === 'moon') { var k = 0.3 + o.size * 0.14; P(b, 'ball', 0, k / 2, 0, k, k, k, o.on ? '#e8f6ff' : '#7d86a8', { e: o.on ? 1 : 0.2 }); }
        else if (o.type === 'bell') { P(b, 'cone', 0, 0.9, 0, 0.7, 0.8, 0.7, '#dfe8f5', { e: 0.5 }); P(b, 'ball', 0, 0.45 + bob, 0, 0.18, 0.18, 0.18, '#ffd23f', { e: 1 }); }
        else if (o.type === 'rod') { P(b, 'cyl', 0, 0.7, 0, 0.06, 1.4, 0.06, '#8a5a32', { rz: 0.5 }); P(b, 'ball', -0.55, 0.25 + bob, 0, 0.16, 0.16, 0.16, '#ff5066', { e: 0.6 }); }
        else if (o.type === 'vein') { frustumProps(b, o.on); }
        if (Math.hypot(x - s.x, z - s.y) <= 2.6) label((o.type === 'person' ? '' : '✋ ') + o.label, x, 1.7, z, '#fff3b0', 12);
        else if (o.type === 'person') label(o.label, x, 1.8, z, '#ffe9a8', 12);
      });
      var es = G.mission.escort();
      if (es) {
        shadow(es.x, es.y, 0.32);
        human(trs(es.x, 0, es.y, es.yaw), es.look, es.w, 0);
        label('Nina ' + Math.ceil(es.hp) + '%', es.x, 1.8, es.y, es.hp > 40 ? '#9dffb0' : '#ff9a9a', 13);
        put(mesh.cone, trs(es.goal.x + 0.5, 0.5, es.goal.y + 0.5, 0, 0, 0, 0.8, 1 + Math.sin(clock * 9) * 0.15, 0.8), color('#ff8a2a'), { e: 1 });
      }
    }
    if (G.mission && !cine) G.mission.zones().forEach(danger);
    /* avisos de ataque e outros heróis do evento */
    if (G.event) {
      G.event.zones().forEach(danger);
      G.event.others().forEach(function (o) {
        shadow(o.x, o.y, 0.34);
        human(trs(o.x, 0, o.y, o.yaw), o.hero, o.w, 0);
        label(o.name, o.x, 1.85, o.y, '#9fe8ff');
      });
    }
    /* inimigos */
    var C = G.combat;
    (away ? [] : C.enemies).forEach(function (e) {
      if (Math.abs(e.x - s.x) > 13 || Math.abs(e.y - s.y) > 15) return;
      var a = anim(e, e.x, e.y, dt), near = Math.hypot(e.x - s.x, e.y - s.y) < 5;
      if (near) a.yaw = Math.atan2(s.x - e.x, s.y - e.y);
      shadow(e.x, e.y, e.boss ? 0.8 : 0.36);
      if (e.elite) { put(mesh.cyl, trs(e.x, 0.02, e.y, 0, 0, 0, 1.15, 0.01, 1.15), color('#ffd23f'), { e: 1, a: 0.45 }); if (Math.random() < dt * 6) spark(e.x, 0.3, e.y, '#ffe36b', 1, 0.4, 0.22, 0.9, 0.9); }
      flash = e.flash > 0 ? 1 : 0;
      var sc = e.elite ? 1.35 : 1, sq = e.flash > 0 && !e.boss ? Math.min(1, e.flash / 0.15) * 0.22 : 0;
      (DRAW[e.id] || DRAW.slime)(trs(e.x, 0, e.y, a.yaw, 0, 0, sc * (1 + sq), sc * (1 - sq), sc * (1 + sq)), e.frozen > 0 ? e.homeX : clock + e.homeX, e.frozen > 0 ? 0 : a.w);
      if (e.frozen > 0) put(mesh.rock, trs(e.x, 0.55, e.y, 0.4, 0, 0, e.boss ? 1.9 : 1, e.boss ? 2.4 : 1.3, e.boss ? 1.9 : 1), color('#bfefff'), { a: 0.42, e: 0.6 });
      flash = 0;
      var top = e.id === 'colosso' ? 4.2 : /kraken|devorador|rainha|fenix_negra/.test(e.id) ? 4 : e.id === 'farao' ? 3.2 : e.boss ? 2.6 : e.elite ? 1.9 : 1.35;
      if (e.boss || e.hp < e.maxHp) hpbar(e.x, top, e.y, e.hp / e.maxHp, e.boss ? 80 : 34);
      if (e.boss || e.elite) label(e.name, e.x, top + 0.3, e.y, e.elite ? '#ffd23f' : '#ff9a9a', 12);
    });
    /* herói */
    var f = s.facing || { x: 0, y: 1 }, yaw = Math.atan2(f.x, f.y);
    heroAnim.yaw += Math.atan2(Math.sin(yaw - heroAnim.yaw), Math.cos(yaw - heroAnim.yaw)) * Math.min(1, dt * 14);
    var moved = Math.hypot(s.x - heroAnim.x, s.y - heroAnim.z);
    if (moved > 0.002 && moved < 1) { heroAnim.w += moved * 4.5; if (Math.random() < dt * 9) spark(s.x, 0.05, s.y, '#d8c9a8', 1, 0.3, 0.16, 0.2, 0.5); } else heroAnim.w *= 0.75;
    heroAnim.x = s.x; heroAnim.z = s.y;
    heroAnim.atk = Math.max(0, heroAnim.atk - dt * 4);
    var acting = away || (stage.actors || []).some(function (a) { return a.sword; });
    if (!acting) {
      shadow(s.x, s.y, 0.34);
      human(trs(s.x, 0, s.y, heroAnim.yaw), look(s.hero), heroAnim.w, heroAnim.atk);
      label(s.name, s.x, 1.85, s.y, '#fff');
    }
    (stage.actors || []).forEach(actor);
    /* squad de pets */
    ((!stage.actors && G.pets && G.pets.bodies) || []).forEach(function (pet, i) {
      if (!DRAW[pet.id]) return;
      var pa = anim(pet, pet.x, pet.y, dt);
      shadow(pet.x, pet.y, 0.26);
      var info = G.pets.species[pet.id], tier = G.pets.ranks.indexOf(info.rank);
      if (tier >= 4) {
        put(mesh.cyl, trs(pet.x, 0.03, pet.y, 0, 0, 0, 0.85, 0.01, 0.85), color(G.pets.color[info.rank]), { e: 1, a: 0.4 });
        if (Math.random() < dt * (tier - 3) * 2.5) spark(pet.x, 0.2, pet.y, G.pets.color[info.rank], 1, 0.35, 0.2, 1, 1);
      }
      DRAW[pet.id](trs(pet.x, 0, pet.y, pa.yaw, 0, 0, 0.85), clock + i, pa.w);
      label('[' + info.rank + '] ' + info.name + ' ' + G.pets.level(pet.id), pet.x, 1.45 + i * 0.12, pet.y, G.pets.color[info.rank], 10);
    });
    /* projéteis e efeitos */
    C.projectiles.forEach(function (p) {
      put(mesh.ball, trs(p.x, 0.75, p.y, 0, 0, 0, 0.3), color('#ffffff'), { e: 1 });
      put(mesh.ball, trs(p.x, 0.75, p.y, 0, 0, 0, 0.65), color(p.color), { e: 1, a: 0.45 });
      spark(p.x, 0.75, p.y, p.color, 2, 0.6, 0.28, 0, 0.35);
    });
    /* poderes: campos no chão e auras no herói */
    (C.fields || []).forEach(function (f) {
      var i, a, k = f.t / f.dur;
      if (f.kind === 'meteor') {
        var y = 9 * (1 - k * k);
        put(mesh.cyl, trs(f.x, 0.04, f.y, 0, 0, 0, f.r * 2 * k, 0.01, f.r * 2 * k), color('#ff7a2a'), { e: 1, a: 0.4 });
        put(mesh.rock, trs(f.x + y * 0.25, y + 0.4, f.y, clock * 8, clock * 5, 0, 1.3), color('#5a2418'), { e: 0.4 });
        put(mesh.ball, trs(f.x + y * 0.25, y + 0.4, f.y, 0, 0, 0, 1.9), color('#ff8a2a'), { e: 1, a: 0.4 });
        spark(f.x + y * 0.25, y + 0.6, f.y, '#ffb02e', 4, 1.2, 0.5, 0.4, 0.5);
      } else if (f.kind === 'vortex') {
        put(mesh.ball, trs(f.x, 0.7, f.y, 0, 0, 0, 0.8 + Math.sin(clock * 9) * 0.1), color('#14062a'), { e: 1 });
        for (i = 0; i < 24; i++) { a = i * 0.8 + clock * 6; var r = ((i / 24 + 1 - (clock * 0.9) % 1) % 1) * f.r; put(mesh.rock, trs(f.x + Math.cos(a) * r, 0.25 + (1 - r / f.r) * 0.6, f.y + Math.sin(a) * r, a, 0, 0, 0.16), color(i % 3 ? '#b46bff' : '#ffffff'), { e: 1, a: 0.9 }); }
      } else for (i = 0; i < 6; i++) {
        a = clock * 5 + i * 1.047;
        var bx = f.x + Math.cos(a) * f.r * 0.8, bz = f.y + Math.sin(a) * f.r * 0.8;
        put(mesh.box, trs(bx, 0.7, bz, -a, 0, 0, 0.08, 0.06, 0.62), color('#e8fffa'), { e: 1 });
        put(mesh.ball, trs(bx, 0.7, bz, -a, 0, 0, 0.24, 0.16, 0.8), color(f.color), { e: 1, a: 0.3 });
      }
    });
    if (C.buffs && !stage.actors) {
      if (C.buffs.shield > 0) { put(mesh.ball, trs(s.x, 0.75, s.y, 0, 0, 0, 1.55, 1.9, 1.55), color('#ffd95a'), { e: 1, a: 0.2 + Math.sin(clock * 8) * 0.05 }); for (var sh = 0; sh < 5; sh++) put(mesh.rock, trs(s.x + Math.cos(clock * 3 + sh * 1.257) * 0.8, 0.9, s.y + Math.sin(clock * 3 + sh * 1.257) * 0.8, clock, 0, 0, 0.14), color('#fff3b0'), { e: 1 }); }
      if (C.buffs.fury > 0) { put(mesh.cyl, trs(s.x, 0.03, s.y, 0, 0, 0, 1.3, 0.01, 1.3), color('#ff3a1a'), { e: 1, a: 0.45 }); spark(s.x + Math.random() * 0.6 - 0.3, 0.2, s.y + Math.random() * 0.6 - 0.3, Math.random() < 0.5 ? '#ff5a2a' : '#ffd23f', 1, 0.2, 0.3, 1.6, 0.6); }
    }
    C.effects.forEach(function (e) {
      if (e.kind === 'bolt') {
        var px = e.x, pz = e.y;
        for (var j = 1; j <= 7; j++) {
          var u = j / 7, jx = j < 7 ? Math.random() * 0.5 - 0.25 : 0, qx = e.x + (e.tx - e.x) * u + jx, qz = e.y + (e.ty - e.y) * u + (j < 7 ? Math.random() * 0.5 - 0.25 : 0);
          var len = Math.hypot(qx - px, qz - pz), ya = Math.atan2(qx - px, qz - pz);
          put(mesh.box, trs((px + qx) / 2, 0.8, (pz + qz) / 2, ya, 0, 0, 0.08, 0.08, len), color('#ffffff'), { e: 1 });
          put(mesh.box, trs((px + qx) / 2, 0.8, (pz + qz) / 2, ya, 0, 0, 0.24, 0.24, len), color(e.color), { e: 1, a: 0.4 });
          px = qx; pz = qz;
        }
        return;
      }
      var k = Math.min(1, e.t / e.dur);
      if (!e.seen) {
        e.seen = true;
        if (e.kind === 'slash') heroAnim.atk = 1;
        else if (e.kind === 'ring') spark(e.x, 0.5, e.y, e.color, Math.min(60, Math.round(e.r * 18)), e.r * 2.5, 0.32, 0, 0.7);
        else if (e.kind === 'dot') spark(e.x, 0.6, e.y, e.color, 4, 0.5, 0.35, 0.2, 0.4);
        else if (e.kind === 'text') { if (e.color === '#ff6b6b') shake = 1; if (e.color === '#ffe066') spark(e.x, 0.7, e.y, '#ffd86b', 8, 2.2, 0.22, 0, 0.4); if (e.color === '#6f6') spark(e.x, 0.4, e.y + 0.4, '#7dff9a', 24, 0.6, 0.3, 1.2, 1); }
      }
      if (e.kind === 'text') label(e.str, e.x, 1.5 + k * 0.9, e.y + 0.4, e.color, e.size + 4);
      else if (e.kind === 'slash') for (var i = 0; i < 9; i++) {
        var a = e.a - 1.2 + i * 0.3 * Math.min(1, k * 1.8);
        put(mesh.ball, trs(e.x + Math.cos(a) * 0.95, 0.7, e.y + Math.sin(a) * 0.95, 0, 0, 0, 0.1 + i * 0.022), color('#e8fbff'), { e: 1, a: (1 - k) * 0.85 });
      } else if (e.kind === 'ring') for (var j = 0; j < 20; j++) {
        var b = j / 20 * 6.283, r = e.r * (0.2 + 0.8 * k);
        put(mesh.rock, trs(e.x + Math.cos(b) * r, 0.2, e.y + Math.sin(b) * r, clock * 6, 0, 0, 0.18, 0.3 * (1 - k) + 0.05, 0.18), color(e.color), { e: 1, a: 1 - k });
      }
    });
    if (Math.random() < dt * 7) spark(s.x + (Math.random() - 0.5) * 11, 0.3 + Math.random(), s.y + (Math.random() - 0.5) * 11, th.mote, 1, 0.12, 0.16, 0.25, 3);
    drawParts(dt, H);
    if (!cine) minimap(s, map);
  }

  /* criaturas dos capítulos: reaproveitam um modelo com cor e tamanho próprios */
  if (G.chapters) G.chapters.list.forEach(function (ch) {
    THEME[ch.id] = ch.theme;
    ch.mobs.map(function (m) { return [m[0], m[2], m[3], 1]; }).concat([[ch.boss[0], ch.boss[2], null, ch.boss[0] === 'rainha' ? 3 : 1]]).forEach(function (m) {
      var id = m[0], model = m[1], col = m[2], size = m[3], base = DRAW[model];
      if (id === model && size === 1) return;
      DRAW[id] = function (b, t, w) {
        var x = size === 1 ? b : mul(b, trs(0, 0, 0, 0, 0, 0, size));
        if (model === 'pirata' || model === 'escorpiao') return DRAW[model](x, t, w, col);
        if (model === 'dragao_menor') return dragon(mul(x, trs(0, 0, 0, 0, 0, 0, 1.15)), col || '#e0a23a', '#8a5a20', w);
        tintNow = col; base(x, t, w); tintNow = null;
        if (id === 'rainha') for (var i = 0; i < 6; i++) { var a = t + i * 1.047; P(x, 'rock', Math.sin(a) * 0.5, 0.75 + Math.sin(t * 3 + i) * 0.1, Math.cos(a) * 0.5 - 0.18, 0.08, 0.24, 0.08, '#e0b0ff', { e: 1 }); }
      };
    });
  });

  G.bus.on('kill', function (e) { if (ok) { spark(e.x, 0.6, e.y, '#ffffff', 14, 2.6, 0.3, 0.6, 0.6); spark(e.x, 0.4, e.y, '#b99cff', 14, 1.4, 0.36, 1.2, 0.9); if (e.boss) { spark(e.x, 1, e.y, '#ffd23f', 90, 4, 0.5, 1.4, 1.6); shake = 2; } } });
  G.bus.on('levelup', function () { var s = G.state; if (ok && s) spark(s.x, 0.1, s.y, '#ffe36b', 40, 0.9, 0.36, 3, 1.3); });

  var mini = null, miniId = '';
  function minimap(s, map) {
    var k = 2;
    if (miniId !== s.mapId) {
      miniId = s.mapId;
      mini = document.createElement('canvas'); mini.width = map.w * k; mini.height = map.h * k;
      var m = mini.getContext('2d'), th = THEME[map.theme || s.mapId] || THEME.vila;
      var col = { '#': '#3a3444', T: '#1f5a2c', R: '#77707f', '~': '#2f8fd0', L: '#ff6a1c', d: th.path };
      for (var y = 0; y < map.h; y++) for (var x = 0; x < map.w; x++) { m.fillStyle = col[map.tiles[y][x]] || th.g[0]; m.fillRect(x * k, y * k, k, k); }
    }
    var vw = ov.clientWidth, sc = vw > ov.clientHeight && ov.clientHeight < 600 ? 0.72 : Math.min(1.15, vw / 700 + 0.25), w = mini.width * sc, h = mini.height * sc;
    var ox = vw - w - 8, oy = vw > ov.clientHeight ? 52 : 150;
    ctx.save(); ctx.globalAlpha = 0.9; ctx.drawImage(mini, ox, oy, w, h); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.strokeRect(ox, oy, w, h);
    function dot(x, y, c, r) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(ox + x * k * sc, oy + y * k * sc, r, 0, 6.3); ctx.fill(); }
    map.portals.forEach(function (p) { if (p.secret && !s.flags[p.requiresFlag]) return; dot(p.x + 0.5, p.y + 0.5, p.lair ? '#ff4d6e' : '#c58bff', p.lair ? 4.5 : 3); });
    map.chests.forEach(function (c) { if (!s.flags['chest_' + s.mapId + '_' + c.id]) dot(c.x + 0.5, c.y + 0.5, '#ffe36b', 2.5); });
    map.npcs.forEach(function (n) { dot(n.x + 0.5, n.y + 0.5, '#6fe8ff', 2.5); });
    G.combat.enemies.forEach(function (e) { if (e.boss) dot(e.x, e.y, '#ff4d5e', 4); });
    dot(s.x, s.y, '#ffffff', 3.5);
    ctx.restore();
  }

  /* imagem de capa: heróis, pets e o dragão ao amanhecer */
  function cover(icon) {
    if (!ok && !setup()) return;
    clock = 1.3;
    begin({ sky: '#f39a6b', fog: '#c97a8a', sun: [0.85, 0.62, 0.4], amb: [0.62, 0.55, 0.75] }, icon ? [0, 1.9, 4.6] : [0, 2.6, 7.2], icon ? [0, 1.05, 0.6] : [0, 1.35, 0], 0.62);
    put(mesh.ball, trs(0, 1.6, -9, 0, 0, 0, 6), color('#ffd56a'), { e: 1 });
    put(mesh.ball, trs(0, -3.2, -0.5, 0, 0, 0, 16, 6.4, 8), color('#4a8a52'));
    for (var i = 0; i < 14; i++) { var x = (i - 6.5) * 1.05, z = -3 - (i % 3); if (Math.abs(x) < 1.6) continue; for (var j = 0; j < 3; j++) put(mesh.cone, trs(x, 0.3 + j * 0.45, z, 0, 0, 0, 1.2 - j * 0.3, 0.9, 1.2 - j * 0.3), color(j % 2 ? '#2e7d4e' : '#236a44')); }
    DRAW.dragao(trs(2.3, 0.6, -2.2, -0.5, 0, 0, 0.9), clock, 1);
    human(trs(-0.55, 0.05, 0.6, 0.25, 0, 0, 1.25), { body: 'm', outfit: 1, skin: '#c98d65', cloth: '#3b6fd4', hair: '#2a1a14', style: 0, sword: true }, 0.5, 0.6);
    human(trs(0.6, 0.05, 0.7, -0.25, 0, 0, 1.2), { body: 'f', outfit: 0, skin: '#f0c4a0', cloth: '#c23b4e', hair: '#b8431f', style: 2, sword: true }, -0.4, 0);
    DRAW.kitsune(trs(-1.7, 0.05, 1.1, 0.4), clock, 0.6); DRAW.cerbero(trs(1.75, 0.05, 1.1, -0.4), clock, 0); DRAW.fenix(trs(-2.2, 1.2, -0.4, 0.6), clock, 0);
  }

  G.render = { cover: cover, frame: frame, preview: preview, burst: function (x, y, c) { if (ok) spark(x, 0.8, y, c, 40, 2.5, 0.35, 0.8, 1.1); }, ok: function () { return ok || setup(); } };
})();
