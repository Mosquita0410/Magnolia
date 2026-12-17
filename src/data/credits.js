import { assetUrl } from '../assetUrl.js';

// Edite aqui. A tela de créditos lê tudo deste arquivo.
export const TEAM = [
    {
        role: 'Criação, roteiro e direção',
        people: [{
            name: 'Mosquita',
            handle: '@papa_mosquita',
            photo: assetUrl('assets/ui/mosquita.jpg')
        }]
    },
    { role: 'Programação', people: [{ name: 'Mosquita' }, { name: 'Melyssa' }] },
    { role: 'Música', people: [{ name: 'Kelly' }] }
];

export const DEDICATION = {
    name: 'Ísis Gabryelle',
    text: 'Amor, eu te amo. Obrigada por tudo, por me apoiar e me incentivar a criar este jogo. Você é a melhor pessoa do mundo e eu sou muito grata por ter você na minha vida.'
};

// Arte e sons de terceiros: preencha autor e licença de cada um
export const ASSETS = [
    { what: 'Personagem', author: '?', license: 'CC0' },
    { what: 'Zumbi', author: 'Raijin', license: 'CC0' },
    { what: 'Interiores (InteriorTilesLITE)', author: 'Unknown', license: 'CC0' },
    { what: 'Armas (MiniGunPack1)', author: '6666', license: 'CC0' },
    { what: 'Explosão', author: 'Daniel Cook', license: 'CC0' }
];