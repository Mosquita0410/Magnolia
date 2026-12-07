import Phaser from 'phaser';
import WorldScene from './scenes/WorldScene.js';
import HouseScene from './scenes/HouseScene.js';

// Cena que o jogo usa pra pausar, continuar e reiniciar
const MAIN_SCENE = 'HouseScene';

let game = null;

export function startGame() {
    if (game) return;

    game = new Phaser.Game({
        type: Phaser.AUTO,
        width: 960,
        height: 540,
        parent: 'game',
        backgroundColor: '#303b32',
        pixelArt: true,
        roundPixels: true,
        physics: {
            default: 'arcade',
            arcade: { debug: true } // desligue no final
        },
        scene: [HouseScene, WorldScene],
        scale: {
            mode: Phaser.Scale.FIT,
            autoCenter: Phaser.Scale.CENTER_BOTH
        }
    });
}

export function stopGame() {
    if (!game) return;
    game.destroy(true);
    game = null;
}

export function pauseGame() {
    if (!game) return;
    const scene = game.scene.getScene('WorldScene');
    scene.input.keyboard.enabled = false; // não ouve teclas enquanto pausado
    game.scene.pause('WorldScene');
}

export function resumeGame() {
    if (!game) return;
    const scene = game.scene.getScene('WorldScene');
    game.scene.resume('WorldScene');
    scene.input.keyboard.enabled = true;
    // Esquece teclas apertadas durante a pausa (evita ataque fantasma)
    scene.input.keyboard.resetKeys();
}

export function restartGame() {
    if (!game) return;
    game.scene.getScene('WorldScene').scene.restart();
}