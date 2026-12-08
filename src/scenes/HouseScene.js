import Phaser from 'phaser';
import Player from '../entities/Player.js';
import Interactable from '../entities/Interactable.js';
import DialogSystem from '../systems/DialogSystem.js';
import { MAGNOLIA_ROW, frameOf } from '../data/characters.js';

const ZOOM = 2; // mesmo zoom da Magnólia: cada pixel do desenho vira 3



// Onde a Magnólia nasce se o mapa não tiver um ponto "magnolia"
// (em pixels do desenho original: este é o corredor do meio)
const DEFAULT_SPAWN = { x: 255, y: 230 };

// Lê uma propriedade personalizada de um objeto do Tiled
function getProp(obj, name) {
    const props = obj.properties;
    if (!props) return undefined;
    if (Array.isArray(props)) return props.find((p) => p.name === name)?.value;
    return props[name];
}

export default class HouseScene extends Phaser.Scene {
    constructor() {
        super('HouseScene');
    }

    preload() {
    this.load.spritesheet('personagens', 'assets/characters/personagens.png', {
        frameWidth: 16,
        frameHeight: 16
    });

    this.load.image('tileset-casa2', 'assets/tilesets/InteriorTilesLITE.png');
    this.load.tilemapTiledJSON('casa', 'assets/maps/casa.json');
}

    create() {
        this.createAnimations();

        this.dialog = new DialogSystem();
        this.obstacles = this.physics.add.staticGroup();
        this.interactables = [];

        // O mapa tem que ser criado ANTES da Magnólia, pra ela aparecer por cima
        const map = this.buildMap();
        const worldWidth = map.widthInPixels * ZOOM;
        const worldHeight = map.heightInPixels * ZOOM;
        this.physics.world.setBounds(0, 0, worldWidth, worldHeight);

        this.loadCollisions(map);
        this.blockEmptySpace(map);
        this.loadInteractions(map);

        const spawn = this.findSpawn(map);
        this.player = new Player(this, spawn.x * ZOOM, spawn.y * ZOOM);
        this.physics.add.collider(this.player, this.obstacles);
        if (this.collisionLayer) {
        this.physics.add.collider(this.player, this.collisionLayer);
    }

        this.cameras.main.setBackgroundColor('#141414');
        this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
        this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    }

    // ---------- Mapa ----------
    buildMap() {
        const map = this.make.tilemap({ key: 'casa' });

        // Liga cada tileset do mapa à sua imagem (pela ordem)
        // Liga cada tileset do mapa à sua imagem
        const tilesets = [];
        for (const layerData of map.layers) {
    const layer = map.createLayer(layerData.name, tilesets, 0, 0);
    if (!layer) continue;

    layer.setScale(ZOOM);

    // Camada "colisao": invisível, mas tudo que foi pintado nela é sólido
    if (layerData.name === 'colisao') {
        layer.setVisible(false);
        layer.setCollisionByExclusion([-1]);
        this.collisionLayer = layer;
    }
}

        // Desenha todas as camadas de blocos, na ordem do Tiled (de baixo pra cima)
        for (const layerData of map.layers) {
            map.createLayer(layerData.name, tilesets, 0, 0)?.setScale(ZOOM);
        }

        return map;
    }

    // Camada de objetos "colisoes": cada retângulo vira um obstáculo invisível
    loadCollisions(map) {
        const layer = map.getObjectLayer('colisoes');
        if (!layer) return;

        for (const obj of layer.objects) {
            const rect = this.add.rectangle(
                (obj.x + obj.width / 2) * ZOOM,
                (obj.y + obj.height / 2) * ZOOM,
                obj.width * ZOOM,
                obj.height * ZOOM,
                0x000000,
                0 // totalmente transparente
            );
            this.obstacles.add(rect);
        }
    }

    // Camada de objetos "interacoes": retângulos com a propriedade "lines"
    // (as falas, separadas por | )
    loadInteractions(map) {
        const layer = map.getObjectLayer('interacoes');
        if (!layer) return;

        for (const obj of layer.objects) {
            const text = getProp(obj, 'lines');
            if (!text) continue;

            const lines = String(text).split('|').map((l) => l.trim()).filter(Boolean);

            this.interactables.push(new Interactable(
                this,
                (obj.x + obj.width / 2) * ZOOM,
                (obj.y + obj.height / 2) * ZOOM,
                obj.width * ZOOM,
                obj.height * ZOOM,
                { id: obj.name || 'objeto', lines }
            ));
        }
    }

    // Camada de objetos "spawns": um ponto chamado "magnolia"
    findSpawn(map) {
        const layer = map.getObjectLayer('spawns');
        const point = layer?.objects.find((obj) => obj.name === 'magnolia');
        return point ? { x: point.x, y: point.y } : DEFAULT_SPAWN;
    }

    // ---------- Animações da Magnólia ----------
    createAnimations() {
        const walks = {
            'walk-down': [4, 5],
            'walk-up':   [6, 7],
            'walk-side': [8, 9]
        };

        for (const [key, cols] of Object.entries(walks)) {
            if (this.anims.exists(key)) continue; // outra cena já pode ter criado

            this.anims.create({
                key,
                frames: this.anims.generateFrameNumbers('personagens', {
                    frames: cols.map((col) => frameOf(MAGNOLIA_ROW, col))
                }),
                frameRate: 6,
                repeat: -1
            });
        }
    }

    // Toda célula sem nenhum desenho (o "vazio" preto) vira parede
blockEmptySpace(map) {
    const tw = map.tileWidth * ZOOM;
    const th = map.tileHeight * ZOOM;

    for (let y = 0; y < map.height; y++) {
        let startX = null;

        for (let x = 0; x <= map.width; x++) {
            const empty = x < map.width &&
                map.layers.every((layer) => !map.hasTileAt(x, y, layer.name));

            if (empty && startX === null) startX = x; // começou um trecho vazio

            if (!empty && startX !== null) {          // acabou: cria um bloco só
                const width = (x - startX) * tw;
                const rect = this.add.rectangle(
                    startX * tw + width / 2,
                    y * th + th / 2,
                    width, th, 0x000000, 0
                );
                this.obstacles.add(rect);
                startX = null;
            }
        }
    }
}

    // ---------- Loop principal ----------
    update(time, delta) {
        this.dialog.update(delta);

        this.player.canMove = !this.dialog.active;
        this.player.update(delta);

        // Lê as teclas sempre, pra nenhuma ficar "guardada"
        const wantsInteract = this.player.justPressedInteract();
        this.player.justPressedAttack();
        this.player.justPressedSwitch();

        if (!wantsInteract) return;

        if (this.dialog.active) {
            this.dialog.interact();
            return;
        }

        const target = this.interactables.find((item) =>
            this.physics.overlap(this.player, item.zone)
        );
        if (target) this.dialog.open(target.lines);
    }
}