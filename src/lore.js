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
      'No reino de Alvorim, o sol nascia de uma chama: a Brasa da Aurora, acesa todas as manhãs pela família real.',
      'Há um ano, a princesa Lia desapareceu numa noite de inverno. O rei Aldemar trancou a Brasa no castelo e vestiu a coroa de sombras.',
      'O céu parou num crepúsculo sem fim. Mas há quem diga que o rei não fez isso sozinho...',
      'Você chega à Vila das Lanternas sem lembrar de onde veio. Só traz no bolso um pequeno sino de prata com a letra L.'
    ],
    npcs: {
      anciao: n('Ancião Teodoro', '🧙', L('m', 0, '#e8b791', '#5a4fb0', '#eeeeee', 1, '#5a4fb0'),
        ['Esse sino... onde você o conseguiu? Ele era da princesa Lia.', 'Para acordar a manhã, você precisa chegar ao castelo, além da floresta, da caverna e do vulcão.', 'Antes, ajude a vila. Gente com esperança luta ao seu lado.'],
        ['boss_golem_pedra', ['O guardião caiu? Então os caminhos antigos estão se abrindo.', 'Severino, o eremita da caverna, sabe algo sobre o conselheiro do rei. Um tal de Morvan.']]),
      ferreira: n('Bruna, a Ferreira', '👩‍🏭', L('f', 0, '#8a5535', '#b8532e', '#2a1a14', 2),
        ['Minha forja é o único sol que sobrou por aqui.', 'Meu irmão era guarda do castelo. Na noite em que Lia sumiu, ele viu um manto verde na torre.'],
        ['boss_rei_sombrio', ['Meu irmão voltou! Ele jura que quem levou a menina foi Morvan.']]),
      pipa: n('Dona Pipa, dos Pets', '👩‍🌾', L('f', 0, '#f0c4a0', '#e06aa0', '#b8431f', 3, '#f6c453'),
        ['Bem-vindo ao Cantinho dos Bichos! Aqui todo pet acha um dono.', 'Tenho filhotes e ovos misteriosos. Pague com o ouro das suas aventuras.'], null, 'petshop'),
      mercador: n('Zeca, o Mercador', '🧔', L('m', 0, '#c98d65', '#2f9a62', '#2a1a14', 0, '#7a4a2c'),
        ['Poções! Inclusive a famosa Poção da Fortuna, que dobra o seu ouro.', 'Beba antes de caçar, não depois. Aprendi do jeito caro.'], null, 'loja'),
      crianca: n('Tico', '🧒', L('m', 0, '#a5673f', '#c23b4e', '#17120f', 3),
        ['Você já viu o sol? Eu não lembro a cor dele.', 'A Lia brincava comigo. Ela dizia que o homem de manto verde dava medo.']),
      guarda: n('Sargento Rocha', '💂', L('m', 1, '#e8b791', '#3b6fd4', '#4a2c1a', 0),
        ['A leste fica a floresta, a oeste os campos, ao sul a praia (nível 4).', 'No mapa pequeno, amarelo é baú e roxo é portal. Não diga que não avisei.']),
      fazendeira: n('Dona Cida', '👩‍🌾', L('f', 0, '#a5673f', '#7b4fc9', '#e9e9ee', 2, '#e3b64f'),
        ['Os javalis estão acabando com a plantação!', 'Limpe os campos e a vila volta a ter pão.']),
      apicultor: n('Seu Bento', '🧑‍🌾', L('m', 0, '#f0c4a0', '#e3b64f', '#c9c9c9', 0, '#e9e9ee'),
        ['Minhas abelhas cresceram sem o sol. Cresceram MUITO.', 'Há baús escondidos pelos campos. O que tem brilho roxo é o melhor.']),
      pescador: n('Velho Nico', '🎣', L('m', 0, '#c98d65', '#35607a', '#e9e9ee', 1, '#35607a'),
        ['Na noite em que a princesa sumiu, um barco saiu sem lanterna.', 'Dentro ia um homem de manto verde. E nenhuma criança. Então ela ficou em terra.']),
      marinheira: n('Capitã Maré', '⚓', L('f', 1, '#7a4a2c', '#1f4f8a', '#17120f', 1),
        ['Caranguejos do tamanho de carroças. Belo dia para ser marinheira.', 'Derrote campeões dourados: eles sempre deixam um baú.']),
      viajante: n('Íris, a Viajante', '🧝', L('f', 1, '#f0c4a0', '#2f8a62', '#d9a441', 1),
        ['Na caverna há um guardião de pedra, Baruk. Ele protegia os mineiros.', 'Ao norte fica o pântano. Só vá se estiver no nível 8.'],
        ['boss_golem_pedra', ['Baruk descansa. Vi um vaga-lume hoje, o primeiro em muito tempo.']]),
      druida: n('Druida Folha', '🌿', L('m', 0, '#8a5535', '#2f6a3a', '#3fbf4a', 3),
        ['A floresta lembra de tudo. Ela viu a menina passar, chorando e correndo.', 'Fugia de alguém, rumo ao castelo. Queria voltar para o pai.']),
      bruxa: n('Bruxa Mirtes', '🧙‍♀️', L('f', 0, '#e8b791', '#3a1f55', '#2f9a62', 1, '#3a1f55'),
        ['Morvan me pediu um feitiço para guardar uma alma num espelho. Recusei.', 'Se ele achou outro jeito, a princesa não morreu. Está presa.']),
      eremita: n('Eremita Severino', '🧓', L('m', 0, '#c98d65', '#7a6a58', '#c9c9c9', 3),
        ['Eu era o astrônomo do rei. Morvan me expulsou quando fiz perguntas.', 'Ele convenceu Aldemar de que só a escuridão traria Lia de volta.', 'O dragão Ignar obedece a quem segura a Brasa. Cuidado.']),
      minerador: n('Gil, o Minerador', '⛏️', L('m', 1, '#e8b791', '#b87a2c', '#4a2c1a', 0, '#e3b64f'),
        ['Os cristais guardam memórias. Num deles ouvi uma menina cantando.', 'Ao norte, os Picos Gelados. Nível 14, e leve poções.']),
      montanhista: n('Ayla, a Montanhista', '🧗', L('f', 1, '#c98d65', '#c23b4e', '#4a2c1a', 2),
        ['O Yeti guarda um espelho antigo na neve.', 'Derrote-o e talvez você ouça quem está do outro lado.'],
        ['boss_yeti', ['Do espelho saiu uma voz: "Estou na torre. Não confie no manto verde."']]),
      xama: n('Xamã Uru', '🔮', L('m', 0, '#7a4a2c', '#4ab5c4', '#e9e9ee', 1, '#1f6f8a'),
        ['O frio conserva. Uma alma presa também.', 'O sino que você carrega foi feito para chamar Lia de volta.']),
      ferreiro_fogo: n('Brasão, o Forjador', '🔥', L('m', 1, '#4f2f1f', '#8a2a1a', '#17120f', 4),
        ['Forjei a coroa de sombras. O manto verde pagou em ouro, não o rei.', 'Vença Ignar e o portão do castelo se abrirá.']),
      cavaleiro_nobre: n('Sir Elian', '🛡️', L('m', 1, '#f0c4a0', '#c9a23a', '#e3b64f', 1),
        ['O rei luta contra a própria coroa. Vença-o, mas não o odeie.'],
        ['boss_rei_sombrio', ['A coroa caiu. Morvan fugiu para a Torre do Eclipse, a leste. Termine isso.']]),
      lia: n('Eco de Lia', '👧', L('f', 0, '#ffdfc4', '#9ff3ff', '#ffe9a8', 1),
        ['Você trouxe o meu sino! Eu te dei para que alguém pudesse me achar.', 'Morvan me prendeu no espelho para que meu pai lhe entregasse a Brasa.', 'Vença Morvan e eu volto para casa.'],
        ['boss_morvan', ['Estou livre. Obrigada. Venha ver o amanhecer comigo.']])
    },
    areas: {
      vila: { name: 'Vila das Lanternas' }, campos: { name: 'Campos Dourados' }, praia: { name: 'Costa das Marés' },
      floresta: { name: 'Floresta do Crepúsculo' }, pantano: { name: 'Pântano Sussurrante' }, caverna: { name: 'Caverna dos Ecos' },
      neve: { name: 'Picos Gelados' }, vulcao: { name: 'Monte Ignar' }, castelo: { name: 'Castelo Sem Manhã' },
      torre: { name: 'Torre do Eclipse' }, arena: { name: 'Arena das Estrelas' }
    },
    bossScenes: {
      golem_pedra: ['Baruk desaba. Entre as pedras, um bilhete: "Deixe ninguém chegar ao castelo. Ordem de M."'],
      dragao: ['A corrente de Ignar se parte. "O manto verde me prendeu", ruge o dragão antes de adormecer. O portão do castelo está aberto.'],
      yeti: ['O espelho do Yeti brilha. Uma voz de criança sussurra: "Estou na torre..."'],
      rei_sombrio: ['A coroa de sombras se parte. Aldemar volta a si, chorando.', '"Morvan me disse que ela tinha morrido... e que só a escuridão a traria de volta."', 'Um riso ecoa a leste. A Torre do Eclipse se abriu, e o conselheiro levou a Brasa.'],
      morvan: ['O espelho se quebra. Lia corre para os braços do pai.', 'Juntos, eles acendem a Brasa da Aurora, e o céu fica roxo, depois rosa, depois dourado.', 'Na vila, alguém apaga a primeira lanterna. Alvorim tem um novo dia, e se lembrará de quem o trouxe. Fim... e há muito ainda para explorar!']
    }
  };
})();
