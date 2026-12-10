// Guarda o que a Magnólia leva de uma cena pra outra (vida e mochila)
export const playerState = { saved: false, health: 0, items: [], selected: -1 };

export function resetPlayerState() {
    playerState.saved = false;
    playerState.health = 0;
    playerState.items = [];
    playerState.selected = -1;
}
