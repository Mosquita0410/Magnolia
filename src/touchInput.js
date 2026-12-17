// Ponte entre os controles de toque (React) e o jogo (Phaser).
// A interface escreve aqui; o Player lê daqui, junto com o teclado.

// Direções seguradas (D-pad): ficam verdadeiras enquanto o dedo está lá
export const touch = { left: false, right: false, up: false, down: false };

// Botões de toque único: ficam "pendentes" até o jogo ler (uma vez só)
const pending = { interact: false, attack: false, switchWeapon: false };

export function pressTouch(name) {
    if (name in pending) pending[name] = true;
}

// O jogo chama isso a cada frame: devolve true UMA vez por toque
export function consumeTouch(name) {
    const value = pending[name];
    pending[name] = false;
    return value;
}

export function clearTouchPresses() {
    for (const key of Object.keys(pending)) pending[key] = false;
}

// Solta tudo (usado ao pausar, sair do jogo ou perder o foco)
export function releaseAllTouch() {
    touch.left = false;
    touch.right = false;
    touch.up = false;
    touch.down = false;
    clearTouchPresses();
}

// O aparelho é de toque? (celular e tablet respondem "pointer: coarse")
export function isTouchDevice() {
    return typeof window !== 'undefined'
        && !!window.matchMedia
        && window.matchMedia('(pointer: coarse)').matches;
}