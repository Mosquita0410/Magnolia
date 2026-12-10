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

// Cores da visão de depuração (tecla F2)
const DEBUG_COLORS = {
    wall: 0xff3b3b,   // vermelho: parede (não dá pra passar)
    talk: 0x3bff6a,   // verde: objeto que dá pra examinar
    door: 0xffd23b,   // amarelo: porta
    broken: 0xb0b0b0  // cinza: objeto com propriedade faltando
};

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
        this.debugRects = []; // tudo que o jogo "enxerga", pra desenhar na tecla F2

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

        this.createPrompt();
        this.createDebugOverlay();

        const walls = this.debugRects.filter((r) => r.kind === 'wall').length;
        console.log(
            `[Casa] paredes: ${walls} | objetos: ${this.interactables.length} | portas: ${this.doors.length}`
        );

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
        this.tileset = tileset;

        for (const layerData of map.layers) {
            const layer = map.createLayer(layerData.name, [tileset], 0, 0);
            if (!layer) continue;

            layer.setScale(ZOOM);

            // Camada pintada "colisao" (se existir): não é desenhada, só marca paredes
            if (layerData.name === 'colisao') layer.setVisible(false);
        }

        return map;
    }

    // Descobre quais tiles do tileset são 100% transparentes
    // (o Tiled às vezes enche o mapa com eles; pra nós, isso é "vazio")
    findBlankTiles() {
        const blank = new Set();

        try {
            const image = this.textures.get('tileset-casa2').getSourceImage();
            const canvas = document.createElement('canvas');
            canvas.width = image.width;
            canvas.height = image.height;

            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(image, 0, 0);

            const tw = this.tileset.tileWidth;
            const th = this.tileset.tileHeight;
            const cols = Math.floor(image.width / tw);
            const rows = Math.floor(image.height / th);

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const pixels = ctx.getImageData(c * tw, r * th, tw, th).data;

                    let opaque = false;
                    for (let i = 3; i < pixels.length; i += 4) {
                        if (pixels[i] > 0) { opaque = true; break; }
                    }

                    if (!opaque) blank.add(this.tileset.firstgid + r * cols + c);
                }
            }
        } catch (error) {
            console.warn('[Casa] Não deu pra checar tiles transparentes:', error);
        }

        return blank;
    }

    // ---------- Colisões ----------
    // Cria uma parede invisível. x, y = centro; tudo em pixels do jogo.
    addWall(x, y, width, height) {
        const rect = this.add.rectangle(x, y, width, height, 0x000000, 0);
        this.obstacles.add(rect);
        this.debugRects.push({ kind: 'wall', x, y, width, height });
    }

    // Percorre o mapa célula por célula e cria paredes onde isSolid(x, y) for verdade.
    // Células vizinhas na mesma linha viram um bloco só.
    addSolidBlocks(map, isSolid) {
        const tw = map.tileWidth * ZOOM;
        const th = map.tileHeight * ZOOM;

        for (let y = 0; y < map.height; y++) {
            let startX = null;

            for (let x = 0; x <= map.width; x++) {
                const solid = x < map.width && isSolid(x, y);

                if (solid && startX === null) startX = x;

                if (!solid && startX !== null) {
                    const width = (x - startX) * tw;
                    this.addWall(startX * tw + width / 2, y * th + th / 2, width, th);
                    startX = null;
                }
            }
        }
    }

    buildCollisions(map) {
        const blank = this.findBlankTiles();

        // Célula vazia = nenhuma camada tem desenho VISÍVEL ali
        const isVoid = (x, y) => map.layers.every((layer) => {
            const tile = map.getTileAt(x, y, false, layer.name);
            return !tile || blank.has(tile.index);
        });

        // Camada de blocos "colisao" (opcional): o que foi pintado nela é parede
        const hasPainted = map.layers.some((layer) => layer.name === 'colisao');
        const isPainted = (x, y) => hasPainted && !!map.getTileAt(x, y, false, 'colisao');

        this.addSolidBlocks(map, (x, y) => isVoid(x, y) || isPainted(x, y));
    }

    // Camada de objetos "colisoes": cada retângulo desenhado no Tiled vira parede
    loadCollisions(map) {
        const layer = map.getObjectLayer('colisoes');
        if (!layer) {
            console.warn('[Casa] Sem camada de objetos "colisoes" no mapa.');
            return;
        }

        for (const obj of layer.objects) {
            if (!obj.width || !obj.height) continue; // pontos e linhas não contam

            this.addWall(
                (obj.x + obj.width / 2) * ZOOM,
                (obj.y + obj.height / 2) * ZOOM,
                obj.width * ZOOM,
                obj.height * ZOOM
            );
        }
    }

    // ---------- Objetos do Tiled ----------
    // Camada "interacoes": retângulos com a propriedade "lines"
    loadInteractions(map) {
        const layer = map.getObjectLayer('interacoes');
        if (!layer) {
            console.warn('[Casa] Sem camada de objetos "interacoes" no mapa.');
            return;
        }

        for (const obj of layer.objects) {
            if (!obj.width || !obj.height) continue;

            const x = (obj.x + obj.width / 2) * ZOOM;
            const y = (obj.y + obj.height / 2) * ZOOM;
            const width = obj.width * ZOOM;
            const height = obj.height * ZOOM;
            const lines = parseLines(getProp(obj, 'lines'));

            if (!lines) {
                console.warn(`[Casa] Objeto "${obj.name || obj.id}" em "interacoes" não tem a propriedade "lines".`);
                this.debugRects.push({
                    kind: 'broken', x, y, width, height,
                    label: `${obj.name || obj.id}: SEM lines`
                });
                continue;
            }

            this.interactables.push(
                new Interactable(this, x, y, width, height, { id: obj.name || 'objeto', lines })
            );
            this.debugRects.push({ kind: 'talk', x, y, width, height, label: obj.name || '' });
        }
    }

    // Camada "portas": retângulos com "destino" e "spawn" (e "lines" opcional)
    loadDoors(map) {
        const layer = map.getObjectLayer('portas');
        if (!layer) {
            console.warn('[Casa] Sem camada de objetos "portas" no mapa.');
            return;
        }

        for (const obj of layer.objects) {
            if (!obj.width || !obj.height) continue;

            const x = (obj.x + obj.width / 2) * ZOOM;
            const y = (obj.y + obj.height / 2) * ZOOM;
            const width = obj.width * ZOOM;
            const height = obj.height * ZOOM;
            const destino = getProp(obj, 'destino');

            if (!destino) {
                console.warn(`[Casa] Porta "${obj.name || obj.id}" não tem a propriedade "destino".`);
                this.debugRects.push({
                    kind: 'broken', x, y, width, height,
                    label: `${obj.name || obj.id}: SEM destino`
                });
                continue;
            }

            this.doors.push(new Door(this, x, y, width, height, {
                destino,
                spawn: getProp(obj, 'spawn'),
                lines: parseLines(getProp(obj, 'lines'))
            }));
            this.debugRects.push({ kind: 'door', x, y, width, height, label: obj.name || 'porta' });
        }
    }

    // Camada "spawns": pontos com nome ("magnolia" = início, "porta" = volta de fora)
    findSpawn(map) {
        const layer = map.getObjectLayer('spawns');
        const point = layer?.objects.find((obj) => obj.name === this.spawnName);

        if (!point) {
            console.warn(`[Casa] Ponto de spawn "${this.spawnName}" não encontrado. Usando o padrão.`);
        }
        return point ? { x: point.x, y: point.y } : DEFAULT_SPAWN;
    }

    // ---------- "E" sobre a cabeça quando dá pra interagir ----------
    createPrompt() {
        this.prompt = this.add.text(0, 0, 'E', {
            fontFamily: '"Press Start 2P", monospace',
            fontSize: '12px',
            color: '#e8c99b',
            backgroundColor: '#1a1410',
            padding: { x: 6, y: 4 }
        }).setOrigin(0.5, 1).setDepth(80).setVisible(false);
    }

    // ---------- Visão de depuração (tecla F2) ----------
    createDebugOverlay() {
        this.debugObjects = [];

        for (const r of this.debugRects) {
            const color = DEBUG_COLORS[r.kind];

            this.debugObjects.push(
                this.add.rectangle(r.x, r.y, r.width, r.height, color, 0.25)
                    .setStrokeStyle(1, color, 0.9)
                    .setDepth(90)
            );

            if (r.label) {
                this.debugObjects.push(
                    this.add.text(r.x - r.width / 2 + 2, r.y - r.height / 2 + 2, r.label, {
                        fontSize: '10px',
                        color: '#ffffff',
                        backgroundColor: '#000000aa'
                    }).setDepth(91)
                );
            }
        }

        this.debugObjects.push(
            this.add.text(952, 8, [
                'F2: mostrar / esconder',
                'VERMELHO: parede',
                'VERDE: objeto',
                'AMARELO: porta',
                'CINZA: propriedade faltando'
            ].join('\n'), {
                fontSize: '10px',
                color: '#ffffff',
                backgroundColor: '#000000bb',
                align: 'right',
                padding: { x: 4, y: 3 }
            }).setOrigin(1, 0).setScrollFactor(0).setDepth(100)
        );

        this.debugVisible = true;

        this.input.keyboard.on('keydown-F2', (event) => {
            event.preventDefault();
            this.debugVisible = !this.debugVisible;
            this.debugObjects.forEach((obj) => obj.setVisible(this.debugVisible));
        });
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

        const door = this.doors.find((d) => this.physics.overlap(this.player, d.zone));
        const target = this.interactables.find((item) =>
            this.physics.overlap(this.player, item.zone)
        );

        // "E" aparece sobre a cabeça quando dá pra interagir
        const canInteract = !!(door || target) && !this.dialog.active && !this.leaving;
        this.prompt.setVisible(canInteract);
        if (canInteract) this.prompt.setPosition(this.player.x, this.player.y - 48);

        // Lê as teclas sempre, pra nenhuma ficar "guardada"
        const wantsInteract = this.player.justPressedInteract();
        this.player.justPressedAttack();
        this.player.justPressedSwitch();

        if (!wantsInteract || this.leaving) return;

        if (this.dialog.active) {
            this.dialog.interact();
            return;
        }

        if (door) {
            useDoor(this, door);
            return;
        }

        if (target) this.dialog.open(target.lines);
    }
}