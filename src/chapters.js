/* chapters.js: capítulos 3 a 7 (níveis 30 a 100), novas terras, monstros, chefes e história */
(function () {
  'use strict';
  var G = window.G, D = G.data;

  function P(body, outfit, skin, cloth, hair, style, hat) { return { body: body, outfit: outfit, skin: skin, cloth: cloth, hair: hair, style: style, hat: hat }; }
  function mon(name, hp, atk, def, xp, gold, speed, boss) {
    var o = { name: name, hp: hp, atk: atk, def: def, xp: xp, gold: gold, speed: speed, drops: [{ item: boss ? 'elixir' : 'superpotion', chance: boss ? 1 : 0.08 }] };
    if (boss) o.boss = true;
    return o;
  }

  /* n: capítulo; level: nível de entrada; art: modelo base e cor de cada criatura */
  var LIST = [
    { n: 3, id: 'ilha', level: 32, name: 'Ilha do Coral', chapter: 'Capítulo 3 · Além do Mar', from: 'praia', gate: 'boss_nyx', lairName: 'Fossa do Kraken',
      theme: { g: ['#3fbf9a', '#38b08e'], path: '#f2dca0', sky: '#66d0e8', fog: '#8fdcea', sun: [0.75, 0.68, 0.5], amb: [0.66, 0.72, 0.8], mote: '#e8ffff' },
      gen: { seed: 113, blobs: [['~', 30, 3], ['T', 24, 2], ['R', 14, 1], [',', 20, 2]], edge: '~' },
      mobs: [['siri', 'Siri Couraçado', 'aranha', '#e8603a', [1900, 190, 55, 720, 210, 1.7]], ['sereia', 'Sereia do Abismo', 'agua_viva', '#4ad8d0', [1700, 210, 45, 760, 220, 1.6]], ['pirata', 'Pirata Afogado', 'pirata', '#2a6a6a', [2300, 200, 60, 820, 260, 1.5]]],
      boss: ['kraken', 'Kraken, o Abraço do Mar', 'kraken', [42000, 260, 70, 60000, 20000, 1.0]],
      npc: ['capitao', 'Capitão Barbosa', P('m', 1, '#a5673f', '#1f4f8a', '#e9e9ee', 1, '#17120f'), ['Portador do Sino! Foi você que respondeu ao chamado do mar.', 'O Kraken engoliu o mapa da Segunda Aurora. Sem ele, ninguém chega lá.', 'Primeiro, ajude-me a proteger o farol. As criaturas odeiam aquela luz.']],
      task: { type: 'defend', title: 'O último farol', why: 'Acenda o farol da ilha e resista a 4 ondas.', label: 'Acender o farol', obj: 'brazier', waves: 4,
        intro: ['O farol está apagado há cem anos. Quando a luz voltar, tudo que vive no mar virá para cá.'], end: ['A luz varre o oceano. Uma sombra enorme se mexe: o Kraken acordou.'] },
      pre: [['Narrador', 'A água escurece. Tentáculos maiores que torres sobem da fossa.'], ['boss', 'GRUUUMMM. O mapa é meu. O mar é meu.'], ['hero', 'Então vou pegar o mapa de volta, um tentáculo de cada vez.']],
      end: [['narr', 'O Kraken afunda, e o mapa da Segunda Aurora flutua até as suas mãos.'], ['lia', 'O mapa aponta para um deserto onde o sol nunca se põe. E nunca esquenta.'], ['narr', 'Capítulo 3 completo. O Deserto de Vidro está aberto.']] },
    { n: 4, id: 'deserto', level: 46, name: 'Deserto de Vidro', chapter: 'Capítulo 4 · O Sol Gelado', from: 'ilha', gate: 'boss_kraken', lairName: 'Tumba do Faraó',
      theme: { g: ['#e8c172', '#dfb668'], path: '#b98a5a', sky: '#f3b36a', fog: '#e8b880', sun: [0.85, 0.66, 0.4], amb: [0.7, 0.62, 0.62], mote: '#fff0b0' },
      gen: { seed: 127, blobs: [['R', 40, 2], ['#', 16, 2], [',', 10, 2], ['~', 3, 3]], edge: 'R' },
      mobs: [['escorpiao', 'Escorpião de Vidro', 'escorpiao', '#59c8e0', [3400, 300, 90, 1500, 420, 1.9]], ['mumia', 'Múmia Errante', 'pirata', '#d8caa0', [4400, 310, 80, 1650, 450, 1.2]], ['chacal', 'Chacal de Areia', 'lobo', '#c08a3a', [3100, 330, 70, 1550, 430, 2.4]]],
      boss: ['farao', 'Amun, o Faraó sem Sombra', 'farao', [90000, 420, 110, 160000, 45000, 1.4]],
      npc: ['zahra', 'Zahra, a Arqueóloga', P('f', 1, '#c98d65', '#c47a2c', '#17120f', 2, '#e3b64f'), ['Você tem o mapa! Procuro essa terra há vinte anos.', 'O Faraó guarda a chave do céu. A tumba só abre com as cinco tábuas do nome dele.', 'As tábuas estão espalhadas pelo deserto e pela ilha.']],
      task: { type: 'collect', title: 'O nome do Faraó', why: 'Junte as 5 tábuas de pedra: três no deserto e duas na ilha.', label: 'Tábua antiga', obj: 'stone',
        at: [['deserto', 8, 8], ['deserto', 43, 9], ['ilha', 40, 30], ['deserto', 10, 29], ['ilha', 8, 7]],
        texts: ['"Ele foi rei antes de haver noite."', '"Trocou a própria sombra por não morrer."', '"O mar guardou a parte que ele quis esquecer."', '"Sem sombra, o sol não o aquece."', '"Seu nome é Amun. Dito inteiro, a tumba se abre."'], end: ['As cinco tábuas formam o nome AMUN. A tumba range e se abre.'] },
      pre: [['Narrador', 'Na tumba, um rei de ouro abre olhos vazios. Ele não faz sombra no chão.'], ['boss', 'Quem ousa dizer o meu nome depois de três mil anos?'], ['hero', 'Alguém que precisa da chave do céu.']],
      end: [['boss', 'Minha sombra... estou sentindo calor outra vez. Leve a chave, criança.'], ['lia', 'A chave abre a Floresta de Cristal, onde a luz nasce antes de ter cor.'], ['narr', 'Capítulo 4 completo.']] },
    { n: 5, id: 'cristalia', level: 60, name: 'Floresta de Cristal', chapter: 'Capítulo 5 · A Canção Quebrada', from: 'deserto', gate: 'boss_farao', lairName: 'Ninho da Tecelã',
      theme: { g: ['#6a5ac8', '#6050bc'], path: '#9fd8e8', sky: '#2a1e68', fog: '#40308a', sun: [0.55, 0.5, 0.8], amb: [0.66, 0.64, 0.92], mote: '#9ff6ff' },
      gen: { seed: 139, blobs: [['T', 60, 3], ['R', 24, 2], [',', 24, 2], ['~', 8, 3]] },
      mobs: [['vespa', 'Vespa Prisma', 'abelha', '#c070ff', [6000, 470, 130, 3000, 800, 2.6]], ['golemzinho', 'Golem de Cristal', 'golem_pedra', '#7ad7ff', [9000, 450, 170, 3400, 900, 1.1]], ['tecela', 'Aranha Tecelã', 'aranha', '#ff6ad0', [6800, 480, 140, 3200, 850, 2.0]]],
      boss: ['rainha', 'Vidrina, a Rainha Tecelã', 'aranha', [190000, 620, 180, 420000, 90000, 1.5]],
      npc: ['bardo', 'Melo, o Bardo Mudo', P('m', 0, '#f0c4a0', '#2f8a62', '#3fbf4a', 3, '#7b4fc9'), ['(Ele escreve num caderno.) A Tecelã roubou a minha voz e a canção da floresta.', 'Cinco sinos de cristal guardam as notas. Toque do MENOR para o MAIOR.', 'Errar acorda as vespas.']],
      task: { type: 'order', title: 'A canção roubada', why: 'Toque os 5 sinos de cristal, do menor para o maior.', label: 'Sino de cristal', obj: 'moon', end: ['A canção volta inteira. As teias que fechavam o ninho se desfazem.'] },
      pre: [['Narrador', 'Fios de luz cobrem tudo. No centro, algo enorme tece sem parar.'], ['boss', 'Que voz bonita você tem. Vou guardar junto das outras.'], ['Lia', 'Não deixe ela cantar para você!'], ['hero', 'A canção volta hoje para quem é dono dela.']],
      end: [['narr', 'A teia se rompe e mil vozes voltam para casa.'], ['bardo', 'Minha voz! Então escute: a Segunda Aurora está acima das nuvens.'], ['narr', 'Capítulo 5 completo. As Ilhas do Céu estão abertas.']] },
    { n: 6, id: 'ceu', level: 74, name: 'Ilhas do Céu', chapter: 'Capítulo 6 · Acima das Nuvens', from: 'cristalia', gate: 'boss_rainha', lairName: 'Ninho da Fênix Negra',
      theme: { g: ['#9fe08a', '#94d680'], path: '#f4ecd0', sky: '#7fb8ff', fog: '#e6f0ff', sun: [0.8, 0.74, 0.6], amb: [0.72, 0.76, 0.9], mote: '#ffffff' },
      gen: { seed: 149, blobs: [['~', 34, 3], ['T', 20, 2], ['R', 12, 1], [',', 36, 3]], edge: '~' },
      mobs: [['harpia', 'Harpia Cinzenta', 'morcego', '#e8e8f0', [12000, 700, 210, 6500, 1600, 2.7]], ['grifo_bravo', 'Grifo Selvagem', 'dragao_menor', '#e0a23a', [17000, 720, 230, 7200, 1800, 2.0]], ['anjo', 'Sentinela Caída', 'pirata', '#e8e8ff', [15000, 750, 250, 7000, 1700, 1.6]]],
      boss: ['fenix_negra', 'Cinza, a Fênix Negra', 'fenix_negra', [420000, 960, 280, 1100000, 200000, 1.7]],
      npc: ['aurel', 'Aurel, o Último Vigia', P('m', 1, '#f0c4a0', '#c9a23a', '#ffffff', 1), ['Ninguém de baixo pisa aqui há mil anos.', 'A Fênix Negra come o amanhecer antes que ele desça. Os quatro sinos de vento a enfraquecem.', 'Toque os quatro depressa. O vento não espera.']],
      task: { type: 'timed', title: 'Os sinos de vento', why: 'Toque os 4 sinos de vento em menos de 90 segundos.', label: 'Sino de vento', obj: 'bell', end: ['Os quatro sinos cantam juntos. A Fênix grita e desce ao ninho.'] },
      pre: [['Narrador', 'Penas negras caem como neve. A última ilha treme.'], ['boss', 'Toda aurora que nasce, eu engulo. A sua não será diferente.'], ['hero', 'Então engasgue com ela.']],
      end: [['narr', 'A Fênix vira cinza, e da cinza nasce um pássaro dourado.'], ['boss', 'Obrigada. Havia um buraco na noite me obrigando a comer a luz.'], ['lia', 'Um buraco... O Devorador. É ele que está por trás de tudo.'], ['narr', 'Capítulo 6 completo. O Abismo se abriu.']] },
    { n: 7, id: 'abismo', level: 86, name: 'Abismo da Primeira Noite', chapter: 'Capítulo 7 · O Devorador de Sóis', from: 'ceu', gate: 'boss_fenix_negra', lairName: 'Boca do Devorador',
      theme: { g: ['#241a3a', '#1e1532'], path: '#6a2f5a', sky: '#05020c', fog: '#14082a', sun: [0.55, 0.32, 0.62], amb: [0.56, 0.48, 0.74], mote: '#ff6ad0' },
      gen: { seed: 163, blobs: [['#', 30, 2], ['L', 24, 2], ['R', 22, 1]], edge: '#' },
      mobs: [['vazio', 'Cria do Vazio', 'sombra', '#5a1a7a', [24000, 1050, 330, 13000, 3200, 2.3]], ['devota', 'Sombra Devota', 'esqueleto', '#2a1040', [28000, 1100, 360, 14000, 3400, 1.9]], ['colosso_menor', 'Gigante Oco', 'golem_pedra', '#3a1a4a', [42000, 1150, 380, 16000, 4000, 1.2]]],
      boss: ['devorador', 'Umbros, o Devorador de Sóis', 'devorador', [1400000, 1500, 420, 3000000, 600000, 1.5]],
      npc: ['sem_nome', 'A Voz Sem Nome', P('f', 2, '#d9d2ff', '#14082a', '#c9c2ff', 1), ['Eu fui a primeira pessoa a ver um sol nascer. E a primeira a perder um.', 'Umbros só pode ser ferido se o sino tocar no fundo do abismo.', 'Defenda o sino até a última onda. Ninguém chegou até o fim.']],
      task: { type: 'defend', title: 'O sino no fim do mundo', why: 'Toque o sino no abismo e resista a 6 ondas.', label: 'Tocar o sino de prata', obj: 'bell', waves: 6,
        intro: ['O sino brilha mais do que nunca. Tudo que vive no escuro está vindo.'], end: ['A última onda cai. O som do sino abre a boca do Devorador.'] },
      pre: [['Narrador', 'Não há chão, não há céu. Só uma boca do tamanho do horizonte.'], ['boss', 'Eu comi mil sóis. O seu será um grão de açúcar.'], ['Lia', 'Todo mundo que você ajudou está torcendo daqui!'], ['hero', 'Por Alvorim. Por todas as manhãs.']],
      end: [['boss', 'Luz... demais...'], ['narr', 'Umbros se desfaz, e mil sóis engolidos voltam ao céu de uma só vez.'], ['lia', 'Olhe! Cada estrela é um mundo que vai amanhecer. Você fez isso.'], ['narr', 'Você é a Lenda da Aurora. Agora busque o nível 100, os pets SSS e o Colosso nos eventos.']] }
  ];

  var P7 = { ilha: 'A Ilha do Coral. O mar responde ao seu sino.', deserto: 'O Deserto de Vidro. O sol brilha, mas não aquece.', cristalia: 'A Floresta de Cristal. Aqui nasceu a primeira canção.',
    ceu: 'As Ilhas do Céu. Acima das nuvens, a luz ainda está em guerra.', abismo: 'O Abismo da Primeira Noite. Ninguém voltou daqui para contar.' };
  /* ajuste de dificuldade por capítulo: [vida, ataque, XP] dos monstros e [vida, ataque, XP] do chefe */
  var TUNE = { 3: [[1.7, 2.3, 0.75], [2.6, 2.4, 0.8]], 4: [[1.7, 2.4, 0.6], [2.6, 2.6, 0.6]], 5: [[1.7, 2.8, 0.5], [2.6, 2.9, 0.5]],
    6: [[1.6, 2.1, 0.42], [2.4, 2.2, 0.4]], 7: [[1.5, 2.3, 0.38], [2.0, 2.4, 0.25]] };
  LIST.forEach(function (c) {
    var t = TUNE[c.n];
    c.mobs.forEach(function (m) { var v = m[4]; v[0] = Math.round(v[0] * t[0][0]); v[1] = Math.round(v[1] * t[0][1]); v[3] = Math.round(v[3] * t[0][2]); });
    var bv = c.boss[3]; bv[0] = Math.round(bv[0] * t[1][0]); bv[1] = Math.round(bv[1] * t[1][1]); bv[3] = Math.round(bv[3] * t[1][2]);
    D.lore.areas[c.id] = { name: c.name };
    D.lore.npcs[c.npc[0]] = { name: c.npc[1], emoji: '🧙', look: c.npc[2], lines: c.npc[3] };
    c.mobs.forEach(function (m) { var v = m[4]; D.monsters[m[0]] = mon(m[1], v[0], v[1], v[2], v[3], v[4], v[5]); });
    var b = c.boss[3];
    D.monsters[c.boss[0]] = mon(c.boss[1], b[0], b[1], b[2], b[3], b[4], b[5], true);
    D.levels[c.id] = { spawns: c.mobs.map(function (m) { return { monster: m[0], count: 7 }; }).concat([{ monster: c.boss[0], count: 1 }]) };
    D.lore.bossScenes[c.boss[0]] = c.end.map(function (l) { return l[1]; });

    var q = D.progression.quests, big = D.monsters[c.mobs[0][0]];
    c.mobs.forEach(function (m, i) {
      q.push({ id: 'c' + c.n + '_' + m[0], chapter: c.chapter, name: 'Caça: ' + m[1], desc: 'Derrote ' + (30 + i * 5) + '× ' + m[1] + '.', type: 'kill', target: m[0], count: 30 + i * 5,
        reward: { xp: big.xp * 12, gold: big.gold * 15, item: 'superpotion', itemN: 3 } });
    });
    q.push({ id: 'c' + c.n + '_boss', chapter: c.chapter, name: c.boss[1], desc: 'Derrote o chefe do capítulo.', type: 'kill', target: c.boss[0], count: 1,
      reward: { xp: Math.round(b[3] * 0.3), gold: b[4], item: 'elixir', itemN: 5 } });
  });
  LIST.forEach(G.addLand);
  D.progression.maxLevel = 100;

  G.chapters = { list: LIST, area: P7, byId: function (id) { return LIST.filter(function (c) { return c.id === id; })[0]; },
    byBoss: function (id) { return LIST.filter(function (c) { return c.boss[0] === id; })[0]; } };
})();
