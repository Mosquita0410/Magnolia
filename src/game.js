import Phaser from 'phaser';
import HouseScene from './scenes/HouseScene.js';
import WorldScene from './scenes/WorldScene.js';
import { resetPlayerState } from './systems/playerState.js';
import ExteriorScene from './scenes/ExteriorScene.js';
// ...
scene: [HouseScene, ExteriorScene],


let game = null;

// Cada cena avisa o nome dela quando começa; aqui a gente lê
function currentScene() {
    const key = game.registry.get('currentScene') || 'HouseScene';
    return game.scene.getScene(key);
}

export function startGame() {
    if (game) return;
    resetPlayerState();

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
            arcade: { debug: false }
        },
        scene: [HouseScene, WorldScene], // a primeira é a que começa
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
    const scene = currentScene();
    scene.input.keyboard.enabled = false;
    game.scene.pause(scene.sys.settings.key);
}

export function resumeGame() {
    if (!game) return;
    const scene = currentScene();
    game.scene.resume(scene.sys.settings.key);
    scene.input.keyboard.enabled = true;
    scene.input.keyboard.resetKeys();
}

// "Tentar de novo": recomeça da casa, com vida e mochila zeradas
export function restartGame() {
    if (!game) return;
    resetPlayerState();
    game.scene.stop(currentScene().sys.settings.key);
    game.scene.start('HouseScene');
}