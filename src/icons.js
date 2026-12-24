/* icons.js: troca todos os emojis por desenhos próprios do jogo (SVG) */
(function () {
  'use strict';
  var G = window.G, O = '#241542';
  var GOLD = '#ffc93c', RED = '#ff5468', BLUE = '#4aa8ff', GREEN = '#52d67a', PURPLE = '#a66bff', WHITE = '#fff', STEEL = '#d5dcee', WOOD = '#b0703a', ORANGE = '#ff8a2a', PINK = '#ff8fc0', CYAN = '#6fe3ff', GRAY = '#9a97ad';

  function P(d, f, w) { return '<path d="' + d + '" fill="' + (f || 'none') + '" stroke="' + O + '" stroke-width="' + (w || 1.8) + '" stroke-linejoin="round" stroke-linecap="round"/>'; }
  function L(d, c, w) { return '<path d="' + d + '" fill="none" stroke="' + (c || O) + '" stroke-width="' + (w || 2.4) + '" stroke-linejoin="round" stroke-linecap="round"/>'; }
  function C(x, y, r, f, w) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '" stroke="' + O + '" stroke-width="' + (w == null ? 1.8 : w) + '"/>'; }
  function D(x, y, r, f) { return C(x, y, r || 1.6, f || O, 0); }
  function R(x, y, w, h, f, r) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r == null ? 2 : r) + '" fill="' + f + '" stroke="' + O + '" stroke-width="1.8"/>'; }
  function eyes(y, dx) { return D(16 - (dx || 4), y) + D(16 + (dx || 4), y); }
  function smile(y) { return L('M13 ' + y + 'q3 2.6 6 0', O, 1.6); }

  /* personagens: rosto + cabelo/chapéu */
  function person(skin, hair, extra, shirt) {
    return P('M6 31q1-9 10-9t10 9z', shirt || BLUE) + C(16, 14, 9, skin) + P('M7 14Q6 4 16 4t9 10q-4-1-6-5-4 5-12 5z', hair) + eyes(15, 3.5) + smile(18) + (extra || '');
  }
  /* bichos: orelhas + cabeça */
  function animal(body, ears, muzzle, extra) {
    return ears + C(16, 18, 11, body) + (muzzle ? '<ellipse cx="16" cy="22" rx="6" ry="4.5" fill="' + muzzle + '"/>' : '') + eyes(17, 4.5) + P('M14.4 20.5h3.2L16 22.5z', O, 1) + (extra || '');
  }
  function points(c, a) { return P('M5 16L6 3l9 7z', c) + P('M27 16L26 3l-9 7z', c) + (a ? D(8.5, 9, 1.8, a) + D(23.5, 9, 1.8, a) : ''); }
  function flask(liq) { return R(12, 3, 8, 4, WOOD) + P('M13 7v6L6 24q-2 5 4 5h12q6 0 4-5l-7-11V7z', '#e8f6ff') + P('M9 20h14l3 5q1 3-3 3H9q-4 0-3-3z', liq) + D(13, 23, 1.5, WHITE) + D(18, 25, 1, WHITE); }
  function medal(c, n) { return P('M8 2h6l4 10h-6z', RED) + P('M24 2h-6l-4 10h6z', BLUE) + C(16, 20, 10, c) + '<text x="16" y="24.5" font-family="sans-serif" font-size="13" font-weight="900" text-anchor="middle" fill="' + O + '">' + n + '</text>'; }
  function gem(c, hi) { return P('M9 5h14l6 8-13 15L3 13z', c) + P('M3 13h26M9 5l3 8 4 15 4-15 3-8M12 13l4-8 4 8', null, 1.2) + L('M9 8l-2 3', hi || WHITE, 2); }
  function heart(c) { return P('M16 28C2 19 2 6 10 6q4 0 6 4 2-4 6-4c8 0 8 13-6 22z', c) + L('M8 11q1-2 3-2', WHITE, 2); }
  function scroll(c) { return R(7, 5, 18, 22, '#fbe7b5') + P('M4 5q0-3 3-3h18q3 0 3 3t-3 3H7Q4 8 4 5z', c) + P('M4 27q0-3 3-3h18q3 0 3 3t-3 3H7q-3 0-3-3z', c) + L('M11 13h10M11 17h10M11 21h6', WOOD, 1.8); }
  function bag(c) { return P('M11 9V6q0-3 5-3t5 3v3', null, 2.4) + P('M7 12q0-4 9-4t9 4l2 14q0 4-4 4H9q-4 0-4-4z', c) + R(10, 18, 12, 8, '#8a4f28', 3) + D(16, 22, 2, GOLD); }

  var I = {
    '🪙': C(16, 16, 13, GOLD) + C(16, 16, 8.5, '#ffe07a', 1.4) + P('M16 9.5l2 4.3 4.6.5-3.5 3.2 1 4.6-4.1-2.4-4.1 2.4 1-4.6-3.500-3.2 4.6-.5z', GOLD, 1.2),
    '💰': P('M12 8l-3-5h14l-3 5z', WOOD) + P('M12 8h8q9 8 9 15 0 7-13 7T3 23q0-7 9-15z', '#d99a4e') + C(16, 20, 6, GOLD) + L('M16 17v6', O, 2),
    '⚔️': P('M4 4l5 1 15 16-3 3L5 9z', STEEL) + P('M28 4l-5 1L8 21l3 3 16-15z', STEEL) + P('M19 25l8-8M13 25l-8-8', null, 4) + P('M23 23l5 5M9 23l-5 5', null, 4.5),
    '🛠️': P('M6 26L20 12', null, 6) + L('M6 26L20 12', WOOD, 3) + P('M14 6l6-4 10 10-4 6z', STEEL) + P('M5 5l6 0 3 5-4 4-5-3z', STEEL) + L('M11 11l15 15', O, 5) + L('M12 12l13 13', STEEL, 2),
    '🛡️': P('M16 2l12 4v10q0 10-12 14Q4 26 4 16V6z', BLUE) + P('M16 6l8 3v7q0 7-8 10z', '#2f7fd6', 1.2) + P('M16 9l2 5 5 .5-4 3.500 1 5-4-2.500-4 2.500 1-5-4-3.500 5-.5z', GOLD, 1.3),
    '🏆': P('M9 6H3q0 9 8 9M23 6h6q0 9-8 9', null, 2.4) + P('M8 3h16v9q0 8-8 8t-8-8z', GOLD) + R(13, 20, 6, 5, GOLD) + R(8, 25, 16, 5, WOOD) + L('M12 6v6', WHITE, 2),
    '🤖': L('M16 8V3') + D(16, 3, 2, RED) + R(5, 8, 22, 18, STEEL, 5) + C(11, 16, 3, CYAN) + C(21, 16, 3, CYAN) + L('M11 22h10'),
    '🧝': person('#f0c9a0', '#e8c14a', P('M7 15L1 10l7 1zM25 15l6-5-7 1z', '#f0c9a0'), GREEN),
    '💀': P('M16 3Q4 3 4 15q0 6 5 8v5q0 2 2 2h10q2 0 2-2v-5q5-2 5-8Q28 3 16 3z', '#f2eee0') + C(11, 15, 3.500, O) + C(21, 15, 3.500, O) + P('M16 19l-2 3h4z', O, 1) + L('M13 26v4M16 26v4M19 26v4', O, 1.4),
    '✨': P('M13 3q2 9 10 11-8 2-10 11-2-9-10-11 8-2 10-11z', GOLD) + P('M25 19q1 4 5 5-4 1-5 6-1-5-5-6 4-1 5-5z', CYAN, 1.4) + P('M25 2q.6 3 3.500 4-3 .8-3.500 4-.6-3-3.500-4 3-1 3.500-4z', PINK, 1.2),
    '🧪': flask(RED),
    '🍷': flask(PURPLE),
    '🏳️': L('M7 3v27', WOOD, 3) + P('M8 5q6-3 10 0t10 0v13q-6 3-10 0t-10 0z', WHITE),
    '👾': P('M6 26V14q0-10 10-10t10 10v12l-4-3-3 4-3-4-3 4-3-4z', PURPLE) + C(12, 14, 3, WHITE) + C(20, 14, 3, WHITE) + D(12, 14) + D(20, 14),
    '🧙': person('#f0c9a0', '#e8e8f0', P('M3 10h26q-3 2-5 1L19 0l-8 11q-4 1-8-1z', PURPLE) + P('M10 18q6 14 12 0-3 4-6 1-3 3-6-1z', '#eef0f8') + D(17, 6, 1.6, GOLD), PURPLE),
    '👩‍🏭': person('#d9a06c', '#3a2418', P('M6 10q1-8 10-8t10 8z', ORANGE) + C(16, 7, 2.500, CYAN), '#7a5a46'),
    '👩‍🌾': person('#f0c9a0', '#b8431f', P('M3 10q13 5 26 0l-5-2q-1-6-8-6T8 8z', '#e8c25a'), PINK),
    '🧑‍🌾': person('#c98d65', '#3a2418', P('M3 10q13 5 26 0l-5-2q-1-6-8-6T8 8z', '#e8c25a'), GREEN),
    '🧔': person('#e0ac80', '#4a2c1c', P('M9 16q7 4 14 0 0 10-7 10t-7-10z', '#4a2c1c') + L('M13 20h6', '#f0c4a0', 1.6), '#8a5a3a'),
    '🧒': person('#f0c9a0', '#c4702c', L('M16 5q1-4 5-3', '#c4702c', 3), ORANGE),
    '👧': person('#f0c9a0', '#6a3a22', C(5, 14, 3.500, '#6a3a22') + C(27, 14, 3.500, '#6a3a22') + D(7, 11, 2, RED) + D(25, 11, 2, RED), RED),
    '💂': person('#e0ac80', '#2a1a14', P('M7 11q-1-11 9-11t9 11z', RED) + L('M7 11h18', GOLD, 2.500), '#c23b4e'),
    '🎣': L('M5 29L24 4', WOOD, 3) + L('M24 4v18', STEEL, 1.4) + P('M24 22q0 5-4 4', null, 2) + P('M8 12q6-6 12 0-6 6-12 0zM8 12l-5-4v8z', ORANGE) + D(17, 11),
    '⚓': C(16, 6, 3.500, GOLD) + P('M16 10v19M9 14h14', null, 5) + P('M4 19q2 11 12 11t12-11', null, 5) + L('M16 10v19M9 14h14M4 19q2 11 12 11t12-11', STEEL, 2.200),
    '🌿': L('M16 30Q15 16 24 4', '#2f8f4a', 2.500) + P('M16 24Q4 24 4 14q11 0 12 10zM18 17q0-11 12-11 0 11-12 11zM18 12Q8 11 9 2q10 1 9 10z', GREEN),
    '🧙‍♀️': person('#a8d08a', '#3a2a5a', P('M2 11h28q-4 2-6 1L20 0 10 11q-4 1-8 0z', '#4a2a7a') + L('M10 10h13', ORANGE, 2), '#5a3a8a'),
    '🧓': person('#e0ac80', '#d8d8e4', C(12, 15, 3.200, 'none', 1.2) + C(20, 15, 3.200, 'none', 1.2) + P('M11 20q5 9 10 0-5 3-10 0z', '#d8d8e4'), '#5a7a6a'),
    '⛏️': L('M8 29L22 9', WOOD, 3.500) + P('M5 9Q16-1 29 13q-9-6-14-3T5 9z', STEEL),
    '🧗': person('#c98d65', '#2a1a14', P('M7 10q0-8 9-8t9 8z', '#e8483c') + L('M7 10h18', WHITE, 2), '#3a8ad0'),
    '🔮': C(16, 13, 11, PURPLE) + D(12, 9, 2.500, '#e8d0ff') + L('M11 17q5 4 10 0', '#e8d0ff', 1.6) + P('M8 30l2-6q6 3 12 0l2 6z', GOLD),
    '🔥': P('M16 2q2 7 8 11t3 12q-3 6-11 6T5 25q-3-7 3-13 0 4 3 5-1-9 5-15z', ORANGE) + P('M16 15q8 8 4 13-4 3-8 0-3-5 4-13z', GOLD, 1.2),
    '💚': heart(GREEN) + L('M16 13v8M12 17h8', WHITE, 2.500),
    '💨': P('M4 11h15q6 0 5-5t-6-2M2 17h23q6 0 5 5t-6 3M6 23h8q5 0 4 4t-5 2', null, 4) + L('M4 11h15q6 0 5-5t-6-2M2 17h23q6 0 5 5t-6 3M6 23h8q5 0 4 4t-5 2', CYAN, 1.8),
    '⚡': P('M18 2L5 18h8l-3 12 17-19h-9l5-9z', GOLD),
    '🌐': C(16, 16, 13, BLUE) + P('M3 16h26M16 3q-13 13 0 26M16 3q13 13 0 26', null, 1.400) + P('M7 8q4 3 7 0l2 4-5 3zM19 19l6 1-3 6z', GREEN, 1),
    '🟢': C(16, 16, 9, GREEN) + D(13, 13, 2.500, '#d8ffe4'),
    '🥇': medal(GOLD, 1), '🥈': medal(STEEL, 2), '🥉': medal('#e09a62', 3),
    '👑': P('M4 24L2 8l8 7 6-11 6 11 8-7-2 16z', GOLD) + R(4, 24, 24, 5, GOLD) + D(16, 18, 2.500, RED) + D(9, 20, 1.8, BLUE) + D(23, 20, 1.8, GREEN),
    '💬': P('M4 6q0-3 3-3h18q3 0 3 3v14q0 3-3 3H15l-8 7v-7q-3 0-3-3z', WHITE) + D(10, 13, 2, PURPLE) + D(16, 13, 2, PURPLE) + D(22, 13, 2, PURPLE),
    '🦊': animal(ORANGE, points(ORANGE, WHITE), WHITE),
    '🐺': animal('#8f9ac0', points('#8f9ac0', '#e8ecff'), '#e8ecff'),
    '🐱': animal('#f2b25a', points('#f2b25a', PINK), WHITE, L('M3 20l6 1M3 24l6-1M29 20l-6 1M29 24l-6-1', O, 1.200)),
    '🐰': animal(WHITE, P('M11 14Q5 1 10 1t5 12zM21 14q6-13 1-13t-5 12z', WHITE) + L('M10 5l2 7M22 5l-2 7', PINK, 2), null, D(9, 22, 2, PINK) + D(23, 22, 2, PINK)),
    '🐼': animal(WHITE, C(7, 9, 5, O) + C(25, 9, 5, O), null, '<ellipse cx="11" cy="17" rx="3.500" ry="4" fill="' + O + '"/><ellipse cx="21" cy="17" rx="3.500" ry="4" fill="' + O + '"/>' + D(11.500, 16.500, 1.300, WHITE) + D(20.500, 16.500, 1.300, WHITE)),
    '🐢': C(26, 17, 5, GREEN) + P('M3 23Q4 8 14 8t10 15z', '#2f9a62') + P('M8 14l6-3 6 4-2 6h-8z', '#7ad99a', 1.200) + R(5, 22, 5, 6, GREEN) + R(17, 22, 5, 6, GREEN) + D(28, 16),
    '🦉': P('M5 6l6 3q5-2 10 0l6-3v15q0 10-11 10T5 21z', '#9a6a4a') + C(11, 15, 5, WHITE) + C(21, 15, 5, WHITE) + D(11, 15, 2) + D(21, 15, 2) + P('M14 19h4l-2 4z', GOLD),
    '🐧': P('M16 2Q6 2 6 17q0 13 10 13t10-13Q26 2 16 2z', '#2c3560') + P('M16 10q-7 0-7 9t7 9q7 0 7-9t-7-9z', WHITE) + D(12.500, 10, 1.800, WHITE) + D(19.500, 10, 1.800, WHITE) + P('M13 13h6l-3 4z', ORANGE) + P('M9 30h5M18 30h5', null, 3),
    '🦄': P('M6 30q0-20 12-21l9 10q2 6-4 6l-6-3q-1 3 0 8z', WHITE) + P('M18 9l8-8-3 11z', GOLD) + P('M17 9Q4 7 4 22l5-4-1 6 6-10z', PINK) + D(20, 16),
    '🐦‍🔥': P('M16 9Q7 10 2 3q0 14 10 17l-4 10 8-6 8 6-4-10q10-3 10-17-5 7-14 6z', ORANGE) + C(16, 9, 5, GOLD) + D(14, 8) + D(18, 8) + P('M14.500 11h3L16 14z', RED, 1) + P('M16 4q-2-3 1-4 0 2 2 3z', RED, 1),
    '🗿': P('M8 4h16l3 12-3 14H8L5 16z', GRAY) + L('M8 12h16', O, 2) + D(12, 15, 2, CYAN) + D(20, 15, 2, CYAN) + L('M16 14v8M12 25h8'),
    '🐲': P('M9 9L5 1l8 6zM23 9l4-8-8 6z', GOLD) + P('M6 15q0-9 10-9t10 9l-3 12q-7 6-14 0z', GREEN) + P('M11 14l4 2-4 1zM21 14l-4 2 4 1z', GOLD, 1) + D(13, 23) + D(19, 23) + L('M11 27q5 2 10 0'),
    '🐉': P('M18 12Q28 2 31 6q-4 1-3 5-3-1-4 3-2-2-6 2z', '#c22a3a') + P('M3 8q6-6 12-1v6q9 2 9 10t-10 8q-9 0-10-6 5 4 10 2t1-7q-10 0-9-8l-5-1z', RED) + P('M7 5L4 0l8 4z', GOLD) + D(9, 9),
    '🔷': P('M16 2l13 14-13 14L3 16z', BLUE) + P('M16 7l8 9-8 9-8-9z', CYAN, 1.200),
    '🍯': R(9, 4, 14, 5, WOOD) + P('M7 10h18q4 4 3 11t-7 9H11q-6-2-7-9t3-11z', GOLD) + R(8, 15, 16, 8, '#fff1c0') + P('M16 16.500q4 5 0 5.500-4-.5 0-5.500z', ORANGE, 1),
    '📘': R(6, 3, 21, 26, BLUE, 3) + L('M10 3v26', O, 1.800) + R(13, 8, 10, 6, '#dff1ff') + P('M18 17l2 4 4 .5-3 3-6-3z', GOLD, 1.200),
    '💎': gem(CYAN), '🔒': P('M9 15V9q0-7 7-7t7 7v6', null, 5) + L('M9 15V9q0-7 7-7t7 7v6', STEEL, 2.200) + R(5, 14, 22, 16, GOLD, 4) + C(16, 21, 2.500, O) + L('M16 22v4'),
    '➜': P('M3 12h14V5l13 11-13 11v-7H3z', PURPLE),
    '✋': P('M9 17V8q0-4 3-2v8-11q3-3 4 0v11-10q3-3 4 0v10-7q3-3 4 0v14q0 9-9 9-6 0-8-6l-4-7q1-4 6 1z', '#f0c9a0'),
    '🐾': '<g fill="' + PINK + '">' + P('M16 15q9 4 8 11t-8 3q-7 4-8-3t8-11z', PINK) + C(6, 14, 3.500, PINK) + C(12, 7, 3.800, PINK) + C(20, 7, 3.800, PINK) + C(26, 14, 3.500, PINK) + '</g>',
    '🎁': R(4, 13, 24, 17, RED) + R(2, 8, 28, 7, '#ff7a88') + R(13, 8, 6, 22, GOLD, 0) + P('M16 8Q6 8 8 3t8 5q6-10 8-5t-8 5z', GOLD),
    '🔑': C(10, 11, 8, GOLD) + C(10, 11, 3, O) + P('M14 15l14 13v2h-6v-4h-4v-4h-4l-3-3z', GOLD),
    '🎫': P('M2 8h28v5q-4 0-4 3t4 3v5H2v-5q4 0 4-3t-4-3z', ORANGE) + P('M16 10l2 4 4 .5-3 3 1 4-4-2-4 2 1-4-3-3 4-.5z', GOLD, 1.200),
    '✔': C(16, 16, 13, GREEN) + L('M9 16l5 5 9-10', WHITE, 4),
    '🎯': C(15, 17, 13, RED) + C(15, 17, 8.500, WHITE) + C(15, 17, 4, RED) + L('M15 17L28 4', O, 3) + P('M25 2v5h5z', GOLD, 1.400),
    '▶': P('M8 4l20 12L8 28z', WHITE),
    '✕': P('M8 3l8 8 8-8 5 5-8 8 8 8-5 5-8-8-8 8-5-5 8-8-8-8z', WHITE),
    '🏹': P('M8 3q22 13 0 26', null, 4.500) + L('M8 3q22 13 0 26', WOOD, 2) + L('M8 3v26', STEEL, 1.200) + L('M4 16h24', O, 2.200) + P('M24 11l7 5-7 5z', STEEL, 1.400) + P('M2 12l5 4-5 4z', RED, 1.200),
    '📍': P('M16 31Q5 19 5 12q0-10 11-10t11 10q0 7-11 19z', RED) + C(16, 12, 4.500, WHITE),
    '🥚': P('M16 2C8 2 5 14 5 20q0 11 11 11t11-11C27 14 24 2 16 2z', '#fff4d8') + P('M6 19l4-3 4 4 4-4 4 4 4-3', null, 1.800) + D(12, 10, 2, PINK) + D(20, 25, 2.500, CYAN),
    '💾': P('M3 5q0-2 2-2h19l5 5v19q0 2-2 2H5q-2 0-2-2z', BLUE) + R(9, 3, 13, 8, STEEL, 1) + R(7, 16, 18, 13, WHITE, 1) + L('M11 21h10M11 25h10', GRAY, 1.600),
    '🎩': R(8, 3, 16, 21, '#2c2548', 3) + R(8, 17, 16, 5, RED, 0) + '<ellipse cx="16" cy="26" rx="14" ry="4" fill="#2c2548" stroke="' + O + '" stroke-width="1.800"/>',
    '🎀': P('M16 14Q2 2 3 14t13 2q12 10 13-2T16 14z', PINK) + P('M13 18l-5 11 6-3 3 4 1-11z', PINK) + C(16, 15, 4, RED),
    '👓': C(9, 17, 7, '#bfe8ff') + C(23, 17, 7, '#bfe8ff') + P('M15 16q1-2 2 0M2 16L1 9M30 16l1-7', null, 2),
    '🦋': P('M15 16Q2-2 3 11q0 7 9 7-10 3-5 10t8-8zM17 16q13-18 12-5 0 7-9 7 10 3 5 10t-8-8z', CYAN) + L('M16 9v18M16 10l-4-6M16 10l4-6', O, 2),
    '😇': C(16, 19, 11, '#ffd95a') + '<ellipse cx="16" cy="5" rx="10" ry="3" fill="none" stroke="' + GOLD + '" stroke-width="2.800"/>' + L('M9 18q3-3 5 0M18 18q3-3 5 0', O, 1.800) + smile(23),
    '🔊': P('M3 11h6l8-7v24l-8-7H3z', STEEL) + L('M21 11q4 5 0 10M25 7q7 9 0 18', CYAN, 2.600),
    '🎵': P('M11 24V7l17-4v17', null, 3) + C(8, 25, 5, PURPLE) + C(24, 21, 5, PINK) + L('M11 12l17-4', O, 2.600),
    '🗣️': person('#e0ac80', '#3a2418', '', GREEN) + L('M26 14q3 3 0 7M29 11q4 6 0 13', CYAN, 2),
    '📲': R(8, 2, 16, 28, '#3a3358', 4) + R(11, 6, 10, 18, CYAN, 1) + P('M16 9v9M12 15l4 4 4-4', null, 2.400) + D(16, 27, 1.400, WHITE),
    '⛶': L('M4 11V4h7M21 4h7v7M28 21v7h-7M11 28H4v-7', CYAN, 4),
    '☁️': P('M8 26q-6 0-6-6t7-6q1-9 9-8t7 8q6 0 6 6t-6 6z', WHITE),
    '🔐': P('M9 15V9q0-7 7-7t7 7v6', null, 3.500) + R(5, 14, 22, 16, GREEN, 4) + P('M12 21l3 3 6-6', null, 2.600),
    '☰': L('M5 8h22M5 16h22M5 24h22', WHITE, 4.200),
    '🎒': bag(RED),
    '💪': P('M4 26q0-8 8-9l2-9q-3-6 3-6 6 0 5 8l-2 5q8 0 8 8t-12 7q-10 0-12-4z', '#f0c9a0') + L('M14 17q5-2 8 2', O, 1.8),
    '🗡️': P('M28 2L13 17l2 4 3 1L30 7z', STEEL) + L('M27 5L16 19', WHITE, 1.5) + P('M7 16l11 11M5 29l7-7', null, 6) + L('M7 16l11 11', GOLD, 2.6) + L('M5 29l7-7', WOOD, 3) + D(5, 29, 2.5, GOLD),
    '🍀': P('M16 15Q4 16 6 8q3-4 6 0 0-7 4-6t4 6q4-4 6 0 2 8-10 7zM16 17q12-1 10 7-3 4-6 0 0 7-4 6t-4-6q-4 4-6 0-2-8 10-7z', GREEN) + L('M16 16q2 9 8 13', '#2f8f4a', 2),
    '📜': scroll(WOOD),
    '🗺️': P('M3 7l8-4 10 4 8-4v22l-8 4-10-4-8 4z', '#fbe7b5') + P('M11 3v22M21 7v22', null, 1.200) + L('M6 21q5-10 10-6t9-5', RED, 2) + D(25, 10, 2.500, RED),
    '🏪': R(5, 13, 22, 17, '#f0dcbb') + P('M3 4h26l2 8q-3 4-6 0-3 4-6 0-3 4-6 0-3 4-6 0-3 4-6 0z', RED) + R(13, 20, 7, 10, WOOD) + R(7, 18, 4, 5, CYAN, 1) + R(22, 18, 3, 5, CYAN, 1),
    '🛒': P('M2 4h5l4 17h15l4-12H9', null, 2.600) + P('M10 11h18l-3 8H12z', GOLD) + C(13, 27, 3, STEEL) + C(24, 27, 3, STEEL),
    '❔': C(16, 16, 13.500, PURPLE) + L('M11.500 12q0-5 5-5t4.500 5q0 3-5 5v3', WHITE, 3.600) + D(16, 25.500, 2.200, WHITE)
  };

  /* retratos dos pets (códigos reservados \uE001 a \uE010) */
  function wings(c) { return P('M11 16Q2 2 1 16q5-2 4 3 4-2 6 2zM21 16q9-14 10 0-5-2-4 3-4-2-6 2z', c); }
  function horns(c) { return P('M9 11L5 1l9 7zM23 11l4-10-9 7z', c); }
  function face(c, y, eye) { return C(16, y, 10, c) + D(12.5, y - 1, 2, eye) + D(19.5, y - 1, 2, eye); }
  function drake(body, horn, eye) { return wings(horn) + horns(horn) + P('M7 16q0-10 9-10t9 10l-3 11q-6 6-12 0z', body) + P('M10 14l5 2-5 2zM22 14l-5 2 5 2z', eye, 1) + D(13.5, 24, 1.4) + D(18.5, 24, 1.4); }
  function crown(c) { return P('M9 9L8 2l5 4 3-6 3 6 5-4-1 7z', c); }
  var PET = [
    P('M16 1q1 7 8 11t4 12q-4 7-12 7T4 24q-3-8 4-13 0 4 3 5-1-9 5-15z', ORANGE) + C(16, 22, 7, GOLD) + D(13.5, 21) + D(18.5, 21),
    P('M16 10Q4 10 5 1q10 0 11 9 1-9 11-9 1 9-11 9z', GREEN) + face('#9be57a', 20) + smile(23),
    wings('#4a2378') + horns(RED) + face('#8a46c8', 18, GOLD) + P('M13 23l2 3 1-3 1 3 2-3', WHITE, 1),
    R(10, 16, 12, 14, '#f4e4c0', 5) + P('M2 18Q3 2 16 2t14 16q-14 4-28 0z', RED) + D(10, 9, 2.5, WHITE) + D(20, 7, 2, WHITE) + D(24, 13, 2.2, WHITE) + D(13, 23) + D(19, 23),
    P('M5 16L4 1l10 8zM27 16l1-15-10 8z', CYAN) + face('#eef6ff', 18, BLUE) + P('M10 22q6 10 12 0-6 3-12 0z', CYAN) + P('M16 9l2 3-2 3-2-3z', CYAN, 1),
    P('M10 8l3-7 3 7 3-7 3 7z', CYAN) + P('M6 12l10-5 10 5 2 12-6 7H10l-6-7z', '#7ab8d8') + P('M9 16h5v3H9zM18 16h5v3h-5z', WHITE, 1) + L('M12 25h8'),
    wings(WHITE) + face('#fdfaf0', 16) + P('M12 17q4-3 8 0l-4 11z', GOLD) + P('M8 9L6 1l8 6zM24 9l2-8-8 6z', '#d99a3c'),
    C(6, 13, 6, '#3a3044') + C(26, 13, 6, '#3a3044') + D(5, 12, 1.6, RED) + D(27, 12, 1.6, RED) + P('M9 12L8 3l6 6zM23 12l1-9-6 6z', '#251c30') + face('#4a3c58', 19, RED) + P('M12 24q4 5 8 0z', '#151018'),
    points(GOLD) + face(GOLD, 18) + L('M16 8v6M7 18h4M25 18h-4', '#3a3450', 2.6) + P('M19 1l-5 8h4l-3 8 9-11h-4l3-5z', '#fff7a0', 1.2) + P('M13 22h6l-3 3z', O, 1),
    P('M2 12l8 2-6 6zM30 12l-8 2 6 6z', CYAN) + P('M7 13q0-10 9-10t9 10q2 14-9 18Q5 27 7 13z', '#35d0c0') + D(12, 14, 2.2, GOLD) + D(20, 14, 2.2, GOLD) + L('M11 23q5 4 10 0') + P('M13 3l3-3 3 3z', CYAN),
    drake('#a8e4ff', '#3a7ac8', BLUE) + P('M16 7l2 4-2 4-2-4z', WHITE, 1),
    P('M16 8Q7 9 1 1q0 15 10 18l-4 12 9-7 9 7-4-12Q31 16 31 1q-6 8-15 7z', RED) + face(GOLD, 14) + P('M13 6q3-9 6 0z', ORANGE) + P('M14 16h4l-2 4z', ORANGE, 1),
    drake('#2c1c4a', PURPLE, '#ff5aff'),
    wings(WHITE) + P('M9 19Q0 20 2 30q4-7 9-6zM23 19q9 1 7 11-4-7-9-6z', '#ffe9a0') + face('#ffe0bd', 17) + P('M6 17Q5 7 16 7t10 10q-10-1-10-6-3 6-10 6z', GOLD) + '<ellipse cx="16" cy="3" rx="8" ry="2.5" fill="none" stroke="' + GOLD + '" stroke-width="2.4"/>' + smile(22),
    C(16, 16, 15, '#ffe9a0') + drake(GOLD, ORANGE, RED) + crown('#fff3a0'),
    C(16, 16, 15, '#2a1a66') + D(5, 9, 1.3, WHITE) + D(27, 8, 1.3, WHITE) + D(26, 26, 1, CYAN) + face('#d8ccff', 19) + P('M5 20Q4 8 16 8t11 12q-9-2-11-8-2 7-11 8z', '#5a3ab8') + crown(CYAN) + smile(24)
  ];
  PET.forEach(function (svg, i) { I[String.fromCharCode(0xE001 + i)] = svg; });

  var urls = {}, imgs = {};
  function bare(s) { return s.replace(/\uFE0F/g, ''); }
  var MAP = {};
  Object.keys(I).forEach(function (k) { MAP[bare(k)] = I[k]; });
  var re = new RegExp('(' + Object.keys(MAP).sort(function (a, b) { return b.length - a.length; })
    .map(function (k) { return Array.from(k).join('\\uFE0F?') + '\\uFE0F?'; }).join('|') + ')', 'u');

  function url(e) {
    var k = bare(e);
    return urls[k] || (urls[k] = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 34 34" width="64" height="64">' + MAP[k] + '</svg>'));
  }
  function img(e) {
    var k = bare(e), i = imgs[k];
    if (!i) { i = imgs[k] = new Image(); i.src = url(e); }
    return i;
  }

  /* texto na tela (canvas), com os desenhos no lugar dos emojis */
  function draw(ctx, text, x, y, size) {
    var parts = String(text).split(re), s = size * 1.45;
    var widths = parts.map(function (p, i) { return i % 2 ? s : ctx.measureText(p).width; });
    var cx = x - widths.reduce(function (a, b) { return a + b; }, 0) / 2;
    ctx.textAlign = 'left';
    parts.forEach(function (p, i) {
      if (i % 2) { var im = img(p); if (im.complete && im.naturalWidth) ctx.drawImage(im, cx, y - s * 0.8, s, s); }
      else if (p) { ctx.strokeText(p, cx, y); ctx.fillText(p, cx, y); }
      cx += widths[i];
    });
    ctx.textAlign = 'center';
  }

  /* na página: troca o emoji por <img> assim que o texto aparece */
  function swap(node) {
    var parts = node.nodeValue.split(re);
    if (parts.length < 2 || !node.parentNode || /^(SCRIPT|STYLE|TEXTAREA|OPTION|TITLE)$/.test(node.parentNode.nodeName)) return;
    var f = document.createDocumentFragment();
    parts.forEach(function (p, i) {
      if (i % 2) { var e = document.createElement('img'); e.className = 'ico'; e.alt = ''; e.src = url(p); f.appendChild(e); }
      else if (p) f.appendChild(document.createTextNode(p));
    });
    node.parentNode.replaceChild(f, node);
  }
  function scan(n) {
    if (n.nodeType === 3) { swap(n); return; }
    if (n.nodeType !== 1) return;
    var w = document.createTreeWalker(n, 4), list = [];
    while (w.nextNode()) list.push(w.currentNode);
    list.forEach(swap);
  }
  new MutationObserver(function (all) {
    all.forEach(function (m) { if (m.type === 'characterData') swap(m.target); else m.addedNodes.forEach(scan); });
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  if (document.body) scan(document.body);

  G.icons = { draw: draw, url: url, has: function (e) { return !!MAP[bare(e)]; }, list: Object.keys(MAP) };
})();
