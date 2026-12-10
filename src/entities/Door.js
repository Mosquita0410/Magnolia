export default class Door {
    // destino = nome da cena | spawn = nome do ponto onde ela aparece lá
    // lines = fala opcional, dita antes de passar pela porta
    constructor(scene, x, y, width, height, data) {
        this.destino = data.destino;
        this.spawn = data.spawn;
        this.lines = data.lines;

        this.zone = scene.add.zone(x, y, width, height);
        scene.physics.add.existing(this.zone, true);
    }
}