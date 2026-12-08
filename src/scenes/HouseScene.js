import Phaser from 'phaser';
import Player from '../entities/Player.js';
import Interactable from '../entities/Interactable.js';
import DialogSystem from '../systems/DialogSystem.js';
import { MAGNOLIA_ROW, frameOf } from '../data/characters.js';

const ZOOM = 3; // mesmo zoom da Magnólia: cada pixel do desenho vira 3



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

    this.load.tilemapTiledJSON('casa', 'assets/maps/casa.json');

    // Quando o mapa terminar de carregar, lemos dele quais imagens de tileset
    // ele usa e carregamos todas (da pasta assets/tilesets)
    this.load.once('filecomplete-tilemapJSON-casa', () => {
        const data = this.cache.tilemap.get('casa').data;

        for (const tileset of data.tilesets) {
            if (!tileset.image) {
                console.warn('Tileset sem imagem no JSON (falta incorporar?):', tileset);
                continue;
            }

            // Só o nome do arquivo, ignorando o caminho que o Tiled gravou
            const fileName = tileset.image.split(/[\\/]/).pop();
            this.load.image(`tileset-${tileset.name}`, `assets/tilesets/${fileName}`);
        }
    });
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
        this.loadInteractions(map);

        const spawn = this.findSpawn(map);
        this.player = new Player(this, spawn.x * ZOOM, spawn.y * ZOOM);
        this.physics.add.collider(this.player, this.obstacles);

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
        for (const tileset of map.tilesets) {
            const added = map.addTilesetImage(tileset.name, `tileset-${tileset.name}`);
            if (added) tilesets.push(added);
        }
        map.tilesets.forEach((tileset, i) => {
            // Alguns mapas exportados pelo Tiled deixam os tilesets como arquivos
            // externos (tsx). Quando a segunda imagem não existe, reutiliza o
            // tileset disponível em vez de deixar todas as camadas vazias.
            const image = TILESET_IMAGES[Math.min(i, TILESET_IMAGES.length - 1)];
            if (!image) return;

            const added = map.addTilesetImage(tileset.name, image.key);
            if (added) tilesets.push(added);
        });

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
        const point = map.findObject('spawns', (obj) => obj.name === 'magnolia');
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