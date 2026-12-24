/* lore.js: história em capítulos */
(function () {
  'use strict';
  var G = window.G;
  function n(name, emoji, look, lines, after, role) {
    return { name: name, emoji: emoji, look: look, lines: lines, after: after, role: role };
  }
  function L(body, outfit, skin, cloth, hair, style, hat) { return { body: body, outfit: outfit, skin: skin, cloth: cloth, hair: hair, style: style, hat: hat }; }

  G.data.lore = {
    title: 'A Última Aurora',
    intro: [
      'O sol de Alvorim não mora no céu. Ele nasce todo dia de uma chama: a Brasa da Aurora, cuidada pela família real.',
      'Há um ano, o conselheiro Morvan prendeu a princesa Lia num espelho e quebrou a Brasa em cinco Fragmentos. Desde então, não amanhece.',
      'Ele entregou os Fragmentos a guardiões que enfeitiçou: o Golem, o Yeti, o dragão Ignar e o próprio rei. O quinto ficou com ele.',
      'Antes de sumir no espelho, Lia lançou um sino de prata ao vento. O sino procurou alguém com coragem... e encontrou você.',
      'Sua missão: recuperar os cinco Fragmentos, acender a Brasa e trazer Lia de volta. Siga o rastro dourado no chão.'
    ],
    npcs: {
      anciao: n('Ancião Teodoro', '🧙', L('m', 0, '#e8b791', '#5a4fb0', '#eeeeee', 1, '#5a4fb0'),
        ["O sino de Lia! Então você é quem ele escolheu. Escute com atenção.", "Morvan quebrou a Brasa da Aurora em cinco Fragmentos. Sem os cinco, o sol não volta.", "O primeiro está com Baruk, o Golem, na Caverna dos Ecos. Vá a leste pela floresta.", "Treine até o nível 5 antes. E siga o rastro dourado: ele sempre mostra o caminho."],
        ['boss_golem_pedra', ["O primeiro Fragmento voltou! Olhe o horizonte, já está mais claro.", "O segundo está com o Yeti, nos Picos Gelados, ao norte da caverna."]]),
      ferreira: n('Bruna, a Ferreira', '👩‍🏭', L('f', 0, '#8a5535', '#b8532e', '#2a1a14', 2),
        ["Toda arma boa começa aqui. Abra Equipamento no menu para comprar e melhorar.", "Meu irmão era guarda do castelo. Ele viu Morvan quebrando algo que brilhava como o sol."],
        ['boss_rei_sombrio', ["Meu irmão voltou para casa! Agora só falta Morvan. Leve sua melhor arma."]]),
      pipa: n('Dona Pipa, dos Pets', '👩‍🌾', L('f', 0, '#f0c4a0', '#e06aa0', '#b8431f', 3, '#f6c453'),
        ["Bem-vindo ao Cantinho dos Bichos! Ninguém deveria enfrentar um guardião sem um amigo.", "Tenho filhotes e ovos misteriosos. Pague com o ouro das suas aventuras."], null, 'petshop'),
      mercador: n('Zeca, o Mercador', '🧔', L('m', 0, '#c98d65', '#2f9a62', '#2a1a14', 0, '#7a4a2c'),
        ["Poções! Inclusive a Poção da Fortuna, que dobra o seu ouro.", "Antes de um chefe, leve poções de cura. Sempre."], null, 'loja'),
      crianca: n('Tico', '🧒', L('m', 0, '#a5673f', '#c23b4e', '#17120f', 3),
        ["Você já viu o sol? Eu não lembro a cor dele.", "A Lia brincava comigo. Ela dizia que o homem de manto verde dava medo.", "Se você achar a Lia, fala que eu guardei o lugar dela."]),
      guarda: n('Sargento Rocha', '💂', L('m', 1, '#e8b791', '#3b6fd4', '#4a2c1a', 0),
        ["Os campos ficam a oeste, a floresta a leste, e a praia ao sul.", "A caverna fica depois da floresta. Lá dentro, o portal vermelho leva ao chefe."]),
      fazendeira: n('Dona Cida', '👩‍🌾', L('f', 0, '#a5673f', '#7b4fc9', '#e9e9ee', 2, '#e3b64f'),
        ['Os javalis estão acabando com a plantação!', 'Limpe os campos e a vila volta a ter pão.']),
      apicultor: n('Seu Bento', '🧑‍🌾', L('m', 0, '#f0c4a0', '#e3b64f', '#c9c9c9', 0, '#e9e9ee'),
        ['Minhas abelhas cresceram sem o sol. Cresceram MUITO.', 'Há baús escondidos pelos campos. O que tem brilho roxo é o melhor.']),
      pescador: n('Velho Nico', '🎣', L('m', 0, '#c98d65', '#35607a', '#e9e9ee', 1, '#35607a'),
        ["Na noite em que a princesa sumiu, um barco saiu sem lanterna.", "Dentro ia o homem de manto verde, com um espelho coberto. O espelho chorava."]),
      marinheira: n('Capitã Maré', '⚓', L('f', 1, '#7a4a2c', '#1f4f8a', '#17120f', 1),
        ['Caranguejos do tamanho de carroças. Belo dia para ser marinheira.', 'Derrote campeões dourados: eles sempre deixam um baú.']),
      viajante: n('Íris, a Viajante', '🧝', L('f', 1, '#f0c4a0', '#2f8a62', '#d9a441', 1),
        ["A caverna fica a leste daqui. Baruk protegia os mineiros, até Morvan enfeitiçá-lo.", "Você não vai matar o Baruk: vai quebrar o feitiço. O mesmo vale para os outros guardiões."],
        ['boss_golem_pedra', ["Baruk acordou do feitiço. Ele agradeceu, do jeito calado dele."]]),
      druida: n('Druida Folha', '🌿', L('m', 0, '#8a5535', '#2f6a3a', '#3fbf4a', 3),
        ["A floresta lembra de tudo. Ela viu cinco luzes voando para cinco cantos do reino.", "Uma entrou na pedra, uma no gelo, uma no fogo, uma na coroa. A última seguiu Morvan."]),
      bruxa: n('Bruxa Mirtes', '🧙‍♀️', L('f', 0, '#e8b791', '#3a1f55', '#2f9a62', 1, '#3a1f55'),
        ["Morvan me pediu um feitiço para prender alguém num espelho. Recusei.", "Ele achou outro jeito. Mas todo espelho quebra quando a Brasa se acende inteira."]),
      eremita: n('Eremita Severino', '🧓', L('m', 0, '#c98d65', '#7a6a58', '#c9c9c9', 3),
        ["Eu era o astrônomo do rei. Morvan quer uma noite eterna, pois só no escuro ele manda.", "Depois do Golem, o caminho do norte leva ao Yeti. O do leste só abre depois.", "Ele convenceu Aldemar de que Lia morreu. O rei nem sabe que a filha está viva."]),
      minerador: n('Gil, o Minerador', '⛏️', L('m', 1, '#e8b791', '#b87a2c', '#4a2c1a', 0, '#e3b64f'),
        ["Os cristais guardam memórias. Num deles ouvi uma menina cantando.", "Ao norte, os Picos Gelados, para quem já venceu o Golem. Nível 11, e leve poções."]),
      montanhista: n('Ayla, a Montanhista', '🧗', L('f', 1, '#c98d65', '#c23b4e', '#4a2c1a', 2),
        ["O Yeti dorme abraçado num espelho e num pedaço de sol.", "Procure o portal vermelho e tenha cuidado."],
        ['boss_yeti', ["Dois Fragmentos! O próximo está com o dragão, no Monte Ignar, a leste da caverna."]]),
      xama: n('Xamã Uru', '🔮', L('m', 0, '#7a4a2c', '#4ab5c4', '#e9e9ee', 1, '#1f6f8a'),
        ["O frio conserva. Uma alma presa também.", "O sino que você carrega foi feito para chamar Lia de volta."]),
      ferreiro_fogo: n('Brasão, o Forjador', '🔥', L('m', 1, '#4f2f1f', '#8a2a1a', '#17120f', 4),
        ["Morvan acorrentou Ignar no fundo da cratera, com um Fragmento no peito dele.", "Quebre a corrente e o portão do castelo se abrirá."]),
      cavaleiro_nobre: n('Sir Elian', '🛡️', L('m', 1, '#f0c4a0', '#c9a23a', '#e3b64f', 1),
        ["O quarto Fragmento está na coroa do rei. Vença o feitiço, mas não odeie Aldemar."],
        ['boss_rei_sombrio', ["O rei está livre! Morvan fugiu para a Torre do Eclipse, a leste. Termine isso."]]),
      lia: n('Eco de Lia', '👧', L('f', 0, '#ffdfc4', '#9ff3ff', '#ffe9a8', 1),
        ["Você trouxe o meu sino! Eu sabia que ele ia achar alguém.", "Morvan tem o último Fragmento. Com os cinco, a Brasa acende e o espelho quebra.", "Vença Morvan e eu volto para casa."],
        ['boss_morvan', ["Estou livre. Obrigada. Venha ver o amanhecer comigo."]])
    },
    areas: {
      vila: { name: 'Vila das Lanternas' }, campos: { name: 'Campos Dourados' }, praia: { name: 'Costa das Marés' },
      floresta: { name: 'Floresta do Crepúsculo' }, pantano: { name: 'Pântano Sussurrante' }, caverna: { name: 'Caverna dos Ecos' },
      neve: { name: 'Picos Gelados' }, vulcao: { name: 'Monte Ignar' }, castelo: { name: 'Castelo Sem Manhã' },
      torre: { name: 'Torre do Eclipse' }, arena: { name: 'Arena das Estrelas' }
    },
    bossScenes: {
      golem_pedra: ['O feitiço se quebra. Os olhos de Baruk voltam a ser azuis.', '"Obrigado, pequeno. Leve a luz que escondi no meu peito." Você recupera o primeiro Fragmento.', 'Ao norte, uma nevasca se abre. O Yeti guarda o segundo, nos Picos Gelados.'],
      yeti: ['O Yeti solta o espelho e adormece em paz. Você recupera o segundo Fragmento.', 'No espelho aparece um rosto: "Sou a Lia! Ele acorrentou o dragão. Depressa!"', 'A leste da caverna, o caminho do Monte Ignar está livre.'],
      dragao: ['A corrente se parte, e Ignar ruge livre pela primeira vez em um ano.', '"A luz é sua, Portador do Sino." Você recupera o terceiro Fragmento.', 'O dragão sopra o portão do castelo, que se abre. O rei espera lá dentro.'],
      rei_sombrio: ['A coroa de sombras cai no chão. O quarto Fragmento brilha dentro dela.', '"Morvan me disse que minha filha tinha morrido..." Aldemar chora. "Ela está viva?"', '"Vá à Torre do Eclipse, a leste. Traga a minha Lia para casa."'],
      nyx: ['Nyx se desfaz em poeira prateada.', 'A lua volta a ficar inteira.', 'O sino toca sozinho, chamando do outro lado do mar. Capítulo 3 em breve.'],
      morvan: ['O manto verde vira fumaça, e o quinto Fragmento salta das mãos de Morvan.', 'Os cinco pedaços giram e se unem. A Brasa da Aurora acende, e o espelho se quebra.', 'Lia corre para casa. O céu fica roxo, depois rosa, depois dourado.', 'Na vila, alguém apaga a primeira lanterna. Alvorim amanheceu, graças a você. Fim... e há muito ainda para explorar!']
    }
  };
})();
