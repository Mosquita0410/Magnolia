// Atravessa uma porta: fala (se tiver), some a tela e troca de cena
export function useDoor(scene, door) {
    if (scene.leaving) return;

    const go = () => {
        scene.leaving = true;
        scene.player.saveState();

        scene.cameras.main.fadeOut(400, 0, 0, 0);
        scene.cameras.main.once('camerafadeoutcomplete', () => {
            scene.scene.start(door.destino, { spawn: door.spawn });
        });
    };

    if (door.lines && door.lines.length > 0) {
        scene.dialog.open(door.lines, go); // só passa depois da fala acabar
    } else {
        go();
    }
}