// =====================================================================
// LAYOUT DA CASA
// Tudo aqui é medido em TILES (cada tile = 16 pixels do desenho).
// Cada retângulo é [x, y, largura, altura]. Pode usar números decimais.
//
// Dica: aperte F3 no jogo pra ver a grade com as coordenadas.
//       Aperte F2 pra ver as áreas coloridas.
// =====================================================================

export const TILE = 16;

// Onde a Magnólia PODE andar. Tudo fora disso vira parede.
export const WALKABLE = [
    [3, 5, 11, 4.7],        // quarto
    [14, 7.9, 5, 1.8],      // faixa de piso embaixo da parede da janela
    [19, 6, 8, 3.7],        // banheiro
    [14, 9, 4, 10.8],       // corredor
    [17.5, 16, 3.5, 3.2],   // piso entre o corredor e a sala
    [21, 14.5, 8.8, 5.2],   // sala
    [9, 17, 5, 2.2],        // piso embaixo da parede do relógio
    [1, 14.4, 8, 5.3]       // cozinha
];

// As áreas bege ao lado do corredor (janela com cortina, relógio e prateleira)
// são PAREDES, não chão. Por isso não aparecem na lista acima.

// Móveis: o que está dentro das áreas andáveis, mas é sólido.
export const FURNITURE = [
    // quarto
    [3.1, 4, 1.6, 1.5],     // escrivaninha
    [5, 4, 2, 4],           // cama
    [7.5, 4, 3, 2],         // móvel da TV
    [12.6, 4, 1, 2],        // cadeira
    [3, 6, 1, 3.7],         // guarda-roupa
    // banheiro
    [20.4, 5, 1.2, 1.8],    // pia
    [23.5, 5.3, 1, 1.6],    // vaso
    [25.1, 5.8, 1.9, 3.9],  // banheira
    // cozinha
    [1, 14.3, 1, 5.3],      // balcão da esquerda
    [3, 14, 2, 2],          // fogão
    [5.1, 13, 1.7, 3],      // geladeira
    [7, 14.3, 2, 1.7],      // armário
    // sala
    [21, 13, 1.9, 3],       // estante
    [23, 13.4, 5, 2.2],     // móvel da TV
    [28.4, 13, 1.5, 2.7],   // planta
    [23, 17.3, 5.8, 2.6]    // sofá
];

// Objetos que ela pode examinar (tecla E). A zona precisa passar um pouco
// da borda do móvel, pro lado em que ela chega.
export const TALKS = [
    {
        id: 'geladeira', rect: [5, 13, 2, 4],
        lines: [
            'A geladeira está vazia.',
            'Nem uma latinha esquecida. Que maravilha.',
            'Tá bom, vou ter que sair de casa. Que ódio.'
            
        ]
    },
    {
        id: 'fogao', rect: [3, 14, 2, 3],
        lines: ['Nem lembro da última vez que cozinhei algo que não fosse miojo.','Acho que ontem comi macarrão com salsicha.','Hoje vou cozinhar algo diferente... Vou cozinhar miojo com ovo.']
    },
    {
        id: 'cama', rect: [5, 4, 2, 5],
        lines: ['Bagunçada desde sempre.']
    },
    {
        id: 'tv-quarto', rect: [7.5, 4, 3, 3],
        lines: ['Só chiado.', 'Eu prefiro escutar Calcinha Preta.','Amor, eu sempre estive sozinhaaaaaa...♫']
    },
    {
        id: 'escrivaninha', rect: [3, 4, 2, 2.5],
        lines: ['Contas. Contas. Mais contas.', 'Deve ter alguma coisa boa aqui no meio. Não tem.','Acho que Deus colocou esse apocalipse pra eu não pagar minha fatura da Nubank.','Eles são piores que agiotas...']
    },
    {
        id: 'guarda-roupa', rect: [3, 6, 2, 4],
        lines: ['Roupas de piriguete. Combina comigo.']
    },
    {
        id: 'pia', rect: [20, 5, 2.4, 3],
        lines: ['A água sai meio marrom.', 'Deve ser só o encanamento. Deve.', 'Ou deve ter um corpo morto na caixa d\'água.']
    },
    {
        id: 'vaso', rect: [23, 5, 2, 3],
        lines: ['Não vou comentar.']
    },
    {
        id: 'banheira', rect: [23.9, 6, 3.1, 4],
        lines: ['Faz tempo que não uso.', 'Tomo banho de balde, igual o povo do jacintinho.']
    },
    {
        id: 'relogio', rect: [10, 14.5, 2.5, 3.2],
        lines: ['Parou. Não sei quando.', 'Faz diferença?']
    },
    {
        id: 'janela', rect: [15.5, 5, 3, 3.2],
        lines: ['O mato cresceu até a cerca.', 'Nem lembro quando foi a última vez que cortei.']
    },
    {
        id: 'prateleira', rect: [18, 13, 3, 3.5],
        lines: ['LIvros ruins auto ajuda.','Pai Rico, Pai Pobre. Augusto Cury. Pablo Maçal. A sutil arte de ligar o f*da-se. Os Segredos da mente milionária.', 'Livros ruins pra quem está desesperado e na merda.', 'Minha mãe que comprou, acredito que ela sequer leu algum.', 'Era apenas para se convencer que estava fazendo algo de bom para ela, pelo menos uma única vez da sua vida miserável, mas não funcionou.', 'Eu não sinto sua falta, não sinto falta de nada, não sinto falta de ninguém.']
    },
    {
        id: 'estante', rect: [21, 13, 2, 4],
        lines: ['Livros que eu nunca li.', 'Comprei pra encher parede.', 'Pra não dizer que eu não li nenhum, eu li um.', '50 tons de cinza.', 'Eu gosto de livro safado...']
    },
    {
        id: 'tv-sala', rect: [23, 13.4, 5, 3.2],
        lines: ['Sem sinal há dias.', 'Nem o jornal quer falar do que está acontecendo.','As vezes eu sinto falta daquele alerto de emergência que tocava na TV. Tanana Tananananananananananananana.']
    },
    {
        id: 'sofa', rect: [23, 16, 5.8, 2.2],
        lines: ['O sofá tem o formato da minha bunda. Esse é o único investimento que deu certo.']
    }
];

// Portas. destino = nome da cena | spawn = ponto onde ela aparece lá
export const DOORS = [
    {
        id: 'porta-da-frente', rect: [14.5, 17, 3, 2.8],
        destino: 'ExteriorScene', spawn: 'casa',
        lines: [
            'Sem cerveja. Sem cigarro. Isso é um absurdo.',
            'Cinco minutos. Vou e volto.'
        ]
    }
];

// Pontos de nascimento (centro, em tiles)
export const SPAWNS = {
    magnolia: [16, 13],   // começo do jogo: corredor
    porta: [16, 16]       // quando volta de fora: perto da porta
};