// =====================================================================
// LAYOUT DO EXTERIOR (a rua)
// Tudo aqui é medido em TILES (cada tile = 16 pixels do desenho).
// Cada retângulo é [x, y, largura, altura]. Pode usar números decimais.
//
// No jogo: F2 mostra as cores, F3 mostra a grade com as coordenadas.
// =====================================================================

export const TILE = 16;

// Aumenta um retângulo pra todos os lados (usado nas zonas de examinar,
// pra ela conseguir "encostar" no objeto, que é sólido).
const pad = ([x, y, w, h], p = 0.9) => [x - p, y - p, w + p * 2, h + p * 2];

// ---------- Coisas sólidas (a Magnólia não passa) ----------
export const SOLIDS = [
    // bancos
    [28.25, 0.2, 3.5, 2.6],   // banco do topo (esquerda)
    [32.25, 0.2, 3.5, 2.6],   // banco do topo (direita)
    [57.2, 5.2, 1.8, 3.2],    // banco vertical (direita, cima)
    [57.2, 9.8, 1.8, 3.1],    // banco vertical (direita, baixo)
    [1.2, 22.1, 1.7, 3.9],    // banco vertical (esquerda, cima)
    [1.2, 26.1, 1.7, 3.8],    // banco vertical (esquerda, baixo)
    // pedras
    [54.4, 2, 3.4, 2.4],      // pedra grande (topo direita)
    [52.2, 3.2, 1.7, 1.5],    // pedra pequena (topo direita)
    [15.3, 17.8, 3.4, 2.5],   // pedra (meio esquerda)
    [19.3, 20.5, 1.4, 1.1],   // pedrinha
    [2.25, 30.9, 3.6, 2.5],   // pedra grande (esquerda baixo)
    [50.2, 35.2, 1.7, 1.7],   // pedra (direita baixo)
    // cruz, lápides e urnas
    [43.2, 5.9, 1.4, 2.5],    // cruz
    [19.1, 17.5, 1.8, 2.7],   // lápide (meio)
    [8.1, 21, 1.9, 2.4],      // lápide pequena (esquerda)
    [49.1, 18, 1.8, 2.4],     // lápide pequena (direita)
    [51.3, 16.6, 1.6, 3.8],   // lápide grande (direita)
    [2.3, 19.8, 1.4, 2],      // urna (esquerda)
    [14.3, 20.8, 1.4, 2],     // urna (meio)
    // pilar e poço
    [56.1, 30.9, 1.9, 4.7],   // pilar
    [52.2, 35.5, 3.4, 2.9],   // poço
    // árvores (copa e tronco)
    [54.7, 18.1, 4.7, 4.7],   // copa (direita)
    [56.7, 22.6, 0.9, 2.7],   // tronco (direita)
    [29.4, 32.2, 5, 4.7],     // copa (baixo)
    [31.4, 36.6, 1.2, 2.8]    // tronco (baixo)
];

// ---------- A casa da Magnólia (canto superior esquerdo) ----------
// x, y = ponto no CENTRO da base da casa, em tiles.
export const HOUSE = {
    x: 6.5,
    y: 9,
    scale: 3,                       // mesmo zoom da Magnólia
    solid: [3.125, 3.375, 6.75, 5.625], // a casa inteira bloqueia
    door: [5.2, 9, 2.6, 1.4]        // zona da porta (logo abaixo da casa)
};

// ---------- Objetos que ela pode examinar (tecla E) ----------
export const TALKS = [
    {
        id: 'cruz', rect: pad([43.2, 5.9, 1.4, 2.5]),
        lines: ['Uma cruz de pedra no meio da rua.', 'Antes era a praça. Agora é isso.', 'Deve ter sido algum fanático religioso que morreu.']
    },
    {
        id: 'lapide-grande', rect: pad([51.3, 16.6, 1.6, 3.8]),
        lines: ['O nome gastou. Ou alguém raspou.', 'Deus têm seus preferidos. E eu não sou um deles.', 'Não sei quem era.']
    },
    {
        id: 'lapide-pequena', rect: pad([49.1, 18, 1.8, 2.4]),
        lines: ['Terra ainda mole.', 'Faz pouco tempo.', 'Não sei quem era.']
    },
    {
        id: 'lapide-esquerda', rect: pad([8.1, 21, 1.9, 2.4]),
        lines: ['Conheço esse nome.', 'Do mercadinho. Ele me fiava cerveja.', 'Ótimo. Agora quem vai fiar?', 'Só queria que ele tivesse me dado mais cerveja.']
    },
    {
        id: 'banco', rect: pad([32.25, 0.2, 3.5, 2.6]),
        lines: ['Banco da praça.', 'Os velhos sentavam aqui pra falar mal de mim.', 'Ainda bem que não estão mais aqui.']
    },
    {
        id: 'urna', rect: pad([14.3, 20.8, 1.4, 2]),
        lines: ['Vaso de barro com terra seca.', 'Uma senhora esquisita regava a rua inteira.', 'Acredito que morreu fazendo isso.', 'Velha drogada.']
    },
    {
        id: 'poco', rect: pad([52.2, 35.5, 3.4, 2.9]),
        lines: ['O poço, ou o que sobrou dele.', 'Nem água tem mais. Só lama.', 'Acho que a água acabou quando o povoado foi abandonado.', 'Ou talvez tenha secado antes disso.']
    }
];

// ---------- Armas espalhadas pelo chão: [x, y, 'tipo'] ----------
export const ITEMS = [
    [11, 12, 'garrafa'],
    [24, 14, 'faca'],
    [44, 22, 'facao'],
    [10, 29, 'garrafa']
];

// ---------- Zumbis: [x, y] ----------
export const ZOMBIES = [
    [22, 8],
    [38, 13],
    [30, 27],
    [45, 30]
];

// ---------- Saída da demo (lado direito da rua) ----------
export const EXIT = {
    rect: [57.4, 26.5, 2.5, 3.5],
    lines: [
        'A estrada segue pra além do povoado.',
        'Mas hoje não. Hoje já deu.',
        '(Fim da demo. Obrigada por jogar!)'
    ]
};

// ---------- Onde a Magnólia aparece (centro, em tiles) ----------
export const SPAWNS = {
    casa: [6.5, 11]   // logo abaixo da porta da casa
};