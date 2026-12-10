import Phaser from 'phaser';
import Player from '../entities/Player.js';
import Interactable from '../entities/Interactable.js';
import Door from '../entities/Door.js';
import DialogSystem from '../systems/DialogSystem.js';
import { useDoor } from '../systems/travel.js';
import { MAGNOLIA_ROW, frameOf } from '../data/characters.js';
import { TILE, WALKABLE, FURNITURE, TALKS, DOORS, SPAWNS } from '../data/houseLayout.js';

const ZOOM = 2; // cada pixel do desenho da casa vira 2
const CELL = 4; // precisão da colisão, em pixels do desenho

// [x, y, largura, altura] em tiles  ->  centro e tamanho no mundo do jogo
function toWorld([x, y, w, h]) {
    return {
        x: (x + w / 2) * TILE * ZOOM,
        y: (y + h / 2) * TILE * ZOOM,
        width: w * TILE * ZOOM,
        height: h * TILE * ZOOM
    };
}

// O ponto (px, py), em pixels do desenho, está dentro de algum retângulo da lista?
function inside(list, px, py) {
    return list.some(([x, y, w, h]) =>
        px >= x * TILE && px < (x + w) * TILE && py >= y * TILE && py < (y + h) * TILE
    );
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
        this.solidRects = []; // só pra mostrar no F2

        // O mapa (só o desenho) tem que ser criado ANTES da Magnólia
        const map = this.buildMap();
        this.mapTiles = { width: map.width, height: map.height };
        const worldWidth = map.widthInPixels * ZOOM;
        const worldHeight = map.heightInPixels * ZOOM;
        this.physics.world.setBounds(0, 0, worldWidth, worldHeight);

        this.buildSolids(map.widthInPixels, map.heightInPixels);
        this.buildTalks();
        this.buildDoors();

        const [spawnX, spawnY] = SPAWNS[this.spawnName] || SPAWNS.magnolia;
        this.player = new Player(this, spawnX * TILE * ZOOM, spawnY * TILE * ZOOM);
        this.physics.add.collider(this.player, this.obstacles);

        this.createPrompt();
        this.createDebug();

        console.log(
            `[Casa] blocos sólidos: ${this.solidRects.length} | objetos: ${this.interactables.length} | portas: ${this.doors.length}`
        );

        this.cameras.main.setBackgroundColor('#141414');
        this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
        this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
        this.cameras.main.fadeIn(400, 0, 0, 0);
    }

    // ---------- Mapa (só o desenho) ----------
    buildMap() {
        const map = this.make.tilemap({ key: 'casa' });

        const tileset = map.addTilesetImage('casa2', 'tileset-casa2');
        if (!tileset) {
            throw new Error('Não foi possível carregar o tileset casa2 do mapa.');
        }

        for (const layerData of map.layers) {
            const layer = map.createLayer(layerData.name, [tileset], 0, 0);
            if (layer) layer.setScale(ZOOM);
        }

        return map;
    }

    // ---------- Colisão ----------
    // Cria uma parede invisível. Tudo em pixels do desenho (x, y = canto de cima).
    addWall(x, y, width, height) {
        const wx = x * ZOOM;
        const wy = y * ZOOM;
        const ww = width * ZOOM;
        const wh = height * ZOOM;

        const rect = this.add.rectangle(wx + ww / 2, wy + wh / 2, ww, wh, 0x000000, 0);
        this.obstacles.add(rect);
        this.solidRects.push({ x: wx, y: wy, w: ww, h: wh });
    }

    // Parede = tudo que NÃO é área andável, mais os móveis.
    // O mapa é dividido em quadradinhos de 4px; os vizinhos viram blocos maiores.
    buildSolids(widthPx, heightPx) {
        const cols = Math.ceil(widthPx / CELL);
        const rows = Math.ceil(heightPx / CELL);

        const walkable = (cx, cy) => {
            const px = (cx + 0.5) * CELL;
            const py = (cy + 0.5) * CELL;
            return inside(WALKABLE, px, py) && !inside(FURNITURE, px, py);
        };

        const open = new Map(); // blocos que ainda estão crescendo pra baixo

        const close = (block, endRow) => {
            this.addWall(
                block.x0 * CELL,
                block.y0 * CELL,
                (block.x1 - block.x0) * CELL,
                (endRow - block.y0) * CELL
            );
        };

        for (let cy = 0; cy <= rows; cy++) {
            // Trechos sólidos desta linha
            const runs = [];

            if (cy < rows) {
                let start = null;
                for (let cx = 0; cx <= cols; cx++) {
                    const solid = cx < cols && !walkable(cx, cy);

                    if (solid && start === null) start = cx;

                    if (!solid && start !== null) {
                        runs.push([start, cx]);
                        start = null;
                    }
                }
            }

            const keys = new Set(runs.map(([a, b]) => `${a}-${b}`));

            // Fecha os blocos que não continuam nesta linha
            for (const [key, block] of open) {
                if (!keys.has(key)) {
                    close(block, cy);
                    open.delete(key);
                }
            }

            // Abre os novos
            for (const [a, b] of runs) {
                const key = `${a}-${b}`;
                if (!open.has(key)) open.set(key, { x0: a, x1: b, y0: cy });
            }
        }
    }

    // ---------- Objetos e portas ----------
    buildTalks() {
        for (const talk of TALKS) {
            const w = toWorld(talk.rect);
            this.interactables.push(
                new Interactable(this, w.x, w.y, w.width, w.height, { id: talk.id, lines: talk.lines })
            );
        }
    }

    buildDoors() {
        for (const door of DOORS) {
            const w = toWorld(door.rect);
            this.doors.push(
                new Door(this, w.x, w.y, w.width, w.height, {
                    destino: door.destino,
                    spawn: door.spawn,
                    lines: door.lines
                })
            );
        }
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

    // ---------- Depuração ----------
    // F2: cores (azul = anda, laranja = móvel, vermelho = parede, verde = objeto, amarelo = porta)
    // F3: grade com as coordenadas em tiles (pra você ajustar o houseLayout.js)
    createDebug() {
        const colors = this.add.graphics().setDepth(90);
        const labels = [];

        const fill = (rects, color, alpha) => {
            colors.fillStyle(color, alpha);
            for (const rect of rects) {
                const w = toWorld(rect);
                colors.fillRect(w.x - w.width / 2, w.y - w.height / 2, w.width, w.height);
            }
        };

        fill(WALKABLE, 0x3bd1ff, 0.18);
        fill(FURNITURE, 0xff9a3b, 0.4);

        colors.fillStyle(0xff3b3b, 0.3);
        for (const s of this.solidRects) colors.fillRect(s.x, s.y, s.w, s.h);

        fill(TALKS.map((t) => t.rect), 0x3bff6a, 0.25);
        fill(DOORS.map((d) => d.rect), 0xffd23b, 0.3);

        const addLabel = (rect, text) => {
            const w = toWorld(rect);
            labels.push(
                this.add.text(w.x - w.width / 2 + 2, w.y - w.height / 2 + 2, text, {
                    fontSize: '9px',
                    color: '#ffffff',
                    backgroundColor: '#000000aa'
                }).setDepth(91)
            );
        };
        TALKS.forEach((t) => addLabel(t.rect, t.id));
        DOORS.forEach((d) => addLabel(d.rect, d.id));

        const legend = this.add.text(952, 8, [
            'F2: cores   F3: grade',
            'AZUL: onde anda',
            'LARANJA: movel',
            'VERMELHO: parede',
            'VERDE: objeto',
            'AMARELO: porta'
        ].join('\n'), {
            fontSize: '10px',
            color: '#ffffff',
            backgroundColor: '#000000bb',
            align: 'right',
            padding: { x: 4, y: 3 }
        }).setOrigin(1, 0).setScrollFactor(0).setDepth(100);

        // Grade: uma linha por tile, com "x,y" a cada 2 tiles
        const grid = this.add.graphics().setDepth(92);
        const step = TILE * ZOOM;
        const gridObjects = [grid];

        grid.lineStyle(1, 0xffffff, 0.3);
        for (let x = 0; x <= this.mapTiles.width; x++) {
            grid.lineBetween(x * step, 0, x * step, this.mapTiles.height * step);
        }
        for (let y = 0; y <= this.mapTiles.height; y++) {
            grid.lineBetween(0, y * step, this.mapTiles.width * step, y * step);
        }
        for (let x = 0; x < this.mapTiles.width; x += 2) {
            for (let y = 0; y < this.mapTiles.height; y += 2) {
                gridObjects.push(
                    this.add.text(x * step + 2, y * step + 2, `${x},${y}`, {
                        fontSize: '8px',
                        color: '#ffff66',
                        backgroundColor: '#000000aa'
                    }).setDepth(93)
                );
            }
        }

        const colorObjects = [colors, legend, ...labels];
        let showColors = true;
        let showGrid = false;

        const apply = () => {
            colorObjects.forEach((o) => o.setVisible(showColors));
            gridObjects.forEach((o) => o.setVisible(showGrid));
        };
        apply();

        this.input.keyboard.on('keydown-F2', (event) => {
            event.preventDefault();
            showColors = !showColors;
            apply();
        });

        this.input.keyboard.on('keydown-F3', (event) => {
            event.preventDefault();
            showGrid = !showGrid;
            apply();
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