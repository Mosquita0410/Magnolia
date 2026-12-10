import Phaser from 'phaser';
import Player from '../entities/Player.js';
import Interactable from '../entities/Interactable.js';
import Door from '../entities/Door.js';
import DialogSystem from '../systems/DialogSystem.js';
import { useDoor } from '../systems/travel.js';
import { MAGNOLIA_ROW, frameOf } from '../data/characters.js';

const ZOOM = 2; // cada pixel do desenho da casa vira 2

// Onde a Magnólia nasce se o mapa não tiver o ponto pedido
// (em pixels do desenho original: corredor do meio)
const DEFAULT_SPAWN = { x: 255, y: 230 };

// Lê uma propriedade personalizada de um objeto do Tiled
function getProp(obj, name) {
    const props = obj.properties;
    if (!props) return undefined;
    if (Array.isArray(props)) return props.find((p) => p.name === name)?.value;
    return props[name];
}

// "fala 1 | fala 2" vira ['fala 1', 'fala 2']
function parseLines(text) {
    if (!text) return null;
    return String(text).split('|').map((l) => l.trim()).filter(Boolean);
}

export default class HouseScene extends Phaser.Scene {
    constructor() {
        super('HouseScene');
    }

    // Recebe os dados de quem mandou a gente pra cá (a porta)
    init(data) {
        this.spawnName = data?.spawn || 'magnolia';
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
        this.registry.set('currentScene', 'HouseScene');
        this.createAnimations();

        this.leaving = false;
        this.dialog = new DialogSystem();
        this.obstacles = this.physics.add.staticGroup();
        this.interactables = [];
        this.doors = [];

        // O mapa tem que ser criado ANTES da Magnólia, pra ela aparecer por cima
        const map = this.buildMap();
        const worldWidth = map.widthInPixels * ZOOM;
        const worldHeight = map.heightInPixels * ZOOM;
        this.physics.world.setBounds(0, 0, worldWidth, worldHeight);

        this.buildCollisions(map);
        this.loadCollisions(map);
        this.loadInteractions(map);
        this.loadDoors(map);

        const spawn = this.findSpawn(map);
        this.player = new Player(this, spawn.x * ZOOM, spawn.y * ZOOM);
        this.physics.add.collider(this.player, this.obstacles);

        this.cameras.main.setBackgroundColor('#141414');
        this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
        this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
        this.cameras.main.fadeIn(400, 0, 0, 0);
    }

    // ---------- Mapa ----------
    buildMap() {
        const map = this.make.tilemap({ key: 'casa' });

        const tileset = map.addTilesetImage('casa2', 'tileset-casa2');
        if (!tileset) {
            throw new Error('Não foi possível carregar o tileset casa2 do mapa.');
        }

        for (const layerData of map.layers) {
            const layer = map.createLayer(layerData.name, [tileset], 0, 0);
            if (!layer) continue;

            layer.setScale(ZOOM);

            // A camada "colisao" não é desenhada; só serve pra marcar o que é sólido
            if (layerData.name === 'colisao') layer.setVisible(false);
        }

        return map;
    }

    // ---------- Colisões ----------
    // Cria blocos sólidos invisíveis onde isSolid(x, y) for verdadeiro.
    // Células vizinhas na mesma linha viram um bloco só (menos peso).
    addSolidBlocks(map, isSolid) {
        const tw = map.tileWidth * ZOOM;
        const th = map.tileHeight * ZOOM;
        let count = 0;

        for (let y = 0; y < map.height; y++) {
            let startX = null;

            for (let x = 0; x <= map.width; x++) {
                const solid = x < map.width && isSolid(x, y);

                if (solid && startX === null) startX = x;

                if (!solid && startX !== null) {
                    const width = (x - startX) * tw;
                    const rect = this.add.rectangle(
                        startX * tw + width / 2,
                        y * th + th / 2,
                        width, th, 0x000000, 0
                    );
                    this.obstacles.add(rect);
                    count++;
                    startX = null;
                }
            }
        }

        return count;
    }

    buildCollisions(map) {
        // 1) O "vazio" (célula sem nenhum desenho) é parede
        const emptyBlocks = this.addSolidBlocks(map, (x, y) =>
            map.layers.every((layer) => !map.hasTileAt(x, y, layer.name))
        );

        // 2) Tudo que foi pintado na camada "colisao" é parede
        let paintedBlocks = 0;
        const hasCollisionLayer = map.layers.some((layer) => layer.name === 'colisao');

        if (hasCollisionLayer) {
            paintedBlocks = this.addSolidBlocks(map, (x, y) => map.hasTileAt(x, y, 'colisao'));
        } else {
            console.warn('[Casa] O mapa não tem uma camada de blocos chamada "colisao".');
        }

        console.log(`[Casa] blocos de colisão: vazio=${emptyBlocks}, camada colisao=${paintedBlocks}`);
    }

    // Camada de objetos "colisoes": retângulos extras (opcional)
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
                0
            );
            this.obstacles.add(rect);
        }
    }

    // ---------- Objetos do Tiled ----------
    // Camada "interacoes": retângulos com a propriedade "lines"
    loadInteractions(map) {
        const layer = map.getObjectLayer('interacoes');
        if (!layer) return;

        for (const obj of layer.objects) {
            const lines = parseLines(getProp(obj, 'lines'));
            if (!lines) continue;

            this.interactables.push(new Interactable(
                this,
                (obj.x + obj.width / 2) * ZOOM,
                (obj.y + obj.height / 2) * ZOOM,
                obj.width * ZOOM,
                obj.height * ZOOM,
                { id: obj.name || 'objeto', lines }
            ));
        }

        console.log(`[Casa] objetos interativos: ${this.interactables.length}`);
    }

    // Camada "portas": retângulos com "destino" e "spawn" (e "lines" opcional)
    loadDoors(map) {
        const layer = map.getObjectLayer('portas');
        if (!layer) return;

        for (const obj of layer.objects) {
            const destino = getProp(obj, 'destino');
            if (!destino) continue;

            this.doors.push(new Door(
                this,
                (obj.x + obj.width / 2) * ZOOM,
                (obj.y + obj.height / 2) * ZOOM,
                obj.width * ZOOM,
                obj.height * ZOOM,
                {
                    destino,
                    spawn: getProp(obj, 'spawn'),
                    lines: parseLines(getProp(obj, 'lines'))
                }
            ));
        }

        console.log(`[Casa] portas: ${this.doors.length}`);
    }

    // Camada "spawns": pontos com nome ("magnolia" = início, "porta" = volta de fora)
    findSpawn(map) {
        const layer = map.getObjectLayer('spawns');
        const point = layer?.objects.find((obj) => obj.name === this.spawnName);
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
            if (this.anims.exists(key)) continue;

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

    // ---------- Loop principal ----------
    update(time, delta) {
        this.dialog.update(delta);

        this.player.canMove = !this.dialog.active && !this.leaving;
        this.player.update(delta);

        // Lê as teclas sempre, pra nenhuma ficar "guardada"
        const wantsInteract = this.player.justPressedInteract();
        this.player.justPressedAttack();
        this.player.justPressedSwitch();

        if (!wantsInteract || this.leaving) return;

        if (this.dialog.active) {
            this.dialog.interact();
            return;
        }

        // Porta primeiro, depois objetos
        const door = this.doors.find((d) => this.physics.overlap(this.player, d.zone));
        if (door) {
            useDoor(this, door);
            return;
        }

        const target = this.interactables.find((item) =>
            this.physics.overlap(this.player, item.zone)
        );
        if (target) this.dialog.open(target.lines);
    }
}