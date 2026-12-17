import Phaser from 'phaser';
import Player from '../entities/Player.js';
import Zombie from '../entities/Zombie.js';
import Interactable from '../entities/Interactable.js';
import WorldItem from '../entities/WorldItem.js';
import Door from '../entities/Door.js';
import DialogSystem from '../systems/DialogSystem.js';
import { gameEvents } from '../systems/events.js';
import { useDoor } from '../systems/travel.js';
import { MAGNOLIA_ROW, frameOf } from '../data/characters.js';
import { assetUrl } from '../assetUrl.js';
import {
    TILE, SOLIDS, HOUSE, TALKS, ITEMS, ZOMBIES, EXIT, SPAWNS
} from '../data/exteriorLayout.js';

const ZOOM = 2; // cada pixel do desenho do mapa vira 2

// Nome de cada tileset no Tiled -> nome da imagem carregada
const TILESET_IMAGES = {
    QuintaleEstrada: 'tx-grass',
    Arvores: 'tx-plant',
    Objetos: 'tx-props'
};

// Cores da visão de depuração (F2)
const DEBUG_COLORS = {
    wall: 0xff3b3b,   // vermelho: sólido
    talk: 0x3bff6a,   // verde: objeto de examinar
    door: 0xffd23b,   // amarelo: porta
    exit: 0x3bd1ff    // azul: saída da demo
};

// [x, y, largura, altura] em tiles  ->  centro e tamanho no mundo do jogo
function toWorld([x, y, w, h]) {
    return {
        x: (x + w / 2) * TILE * ZOOM,
        y: (y + h / 2) * TILE * ZOOM,
        width: w * TILE * ZOOM,
        height: h * TILE * ZOOM
    };
}

export default class ExteriorScene extends Phaser.Scene {
    constructor() {
        super('ExteriorScene');
    }

    init(data) {
        this.spawnName = data?.spawn || 'casa';
    }

    preload() {
        // Anota os arquivos que não carregaram, pra avisar na tela
        this.missingFiles = [];
        const onError = (file) => this.missingFiles.push(file.src);
        this.load.on('loaderror', onError);
        this.load.once('complete', () => this.load.off('loaderror', onError));

        this.load.spritesheet('personagens', assetUrl('assets/characters/personagens.png'), {
            frameWidth: 16,
            frameHeight: 16
        });

        for (const dir of ['down', 'up', 'left', 'right']) {
            this.load.spritesheet(`zombie-${dir}`, assetUrl(`assets/characters/spr_zombie_${dir}.png`), {
                frameWidth: 14,
                frameHeight: 21
            });
        }

        this.load.spritesheet('explosao', assetUrl('assets/effects/explosao.png'), {
            frameWidth: 48,
            frameHeight: 48
        });

        this.load.image('armas', assetUrl('assets/items/MiniGunPack1.png'));
        this.load.image('casas', assetUrl('assets/houses/houses.png'));
        this.load.image('garrafa', assetUrl('assets/items/garrafa.png'));

        this.load.tilemapTiledJSON('exterior', assetUrl('assets/maps/exterior.json'));
        this.load.image('tx-grass', assetUrl('assets/tilesets/tx-grass.png'));
        this.load.image('tx-plant', assetUrl('assets/tilesets/tx-plant.png'));
        this.load.image('tx-props', assetUrl('assets/tilesets/tx-props.png'));
    }

    create() {
        this.registry.set('currentScene', 'ExteriorScene');
        this.createAnimations();
        this.registerFrames();

        this.gameOver = false;
        this.leaving = false;
        this.dialog = new DialogSystem();
        this.obstacles = this.physics.add.staticGroup();
        this.interactables = [];
        this.doors = [];
        this.worldItems = [];
        this.zombies = [];
        this.debugRects = [];

        // O mapa (só o desenho) vem primeiro; tudo o mais fica por cima
        const map = this.buildMap();
        this.mapTiles = { width: map.width, height: map.height };
        const worldWidth = map.widthInPixels * ZOOM;
        const worldHeight = map.heightInPixels * ZOOM;
        this.physics.world.setBounds(0, 0, worldWidth, worldHeight);

        this.buildSolids();
        this.buildHouse();
        this.buildTalks();
        this.buildExit();

        this.buildItems();

        const [spawnX, spawnY] = SPAWNS[this.spawnName] || SPAWNS.casa;
        this.player = new Player(this, spawnX * TILE * ZOOM, spawnY * TILE * ZOOM);
        this.physics.add.collider(this.player, this.obstacles);

        for (const [x, y] of ZOMBIES) this.spawnZombie(x * TILE * ZOOM, y * TILE * ZOOM);

        this.createPrompt();
        this.createToast();
        this.createDebug();
        this.reportMissingFiles();

        console.log(
            `[Rua] sólidos: ${SOLIDS.length + 1} | objetos: ${this.interactables.length} | zumbis: ${this.zombies.length}`
        );

        this.cameras.main.setBackgroundColor('#6e7a22'); // cor de grama (aparece se o mapa falhar)
        this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
        this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
        this.cameras.main.fadeIn(400, 0, 0, 0);
    }

    // Mostra na tela (e no Console) os arquivos que não foram encontrados
    reportMissingFiles() {
        if (!this.missingFiles || this.missingFiles.length === 0) return;

        console.error('[Rua] Arquivos que não carregaram:', this.missingFiles);

        const names = this.missingFiles.map((src) => src.split('?')[0]);

        this.add.text(480, 270, [
            'ARQUIVOS NAO ENCONTRADOS:',
            '',
            ...names,
            '',
            'Confira o nome e a pasta em public/'
        ].join('\n'), {
            fontSize: '12px',
            color: '#ffffff',
            backgroundColor: '#aa2222',
            align: 'center',
            padding: { x: 10, y: 8 }
        }).setOrigin(0.5).setScrollFactor(0).setDepth(200);
    }

    // ---------- Recortes e animações ----------
    registerFrames() {
        const armas = this.textures.get('armas');
        if (!armas.has('facao')) armas.add('facao', 0, 6, 43, 34, 7);
        if (!armas.has('faca')) armas.add('faca', 0, 26, 53, 32, 6);

        const casas = this.textures.get('casas');
        if (!casas.has('casa-grande')) casas.add('casa-grande', 0, 64, 100, 72, 60);
    }

    createAnimations() {
        // Magnólia
        const walks = { 'walk-down': [4, 5], 'walk-up': [6, 7], 'walk-side': [8, 9] };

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

        // Zumbis
        for (const dir of ['down', 'up', 'left', 'right']) {
            const key = `zombie-walk-${dir}`;
            if (this.anims.exists(key)) continue;

            this.anims.create({
                key,
                frames: this.anims.generateFrameNumbers(`zombie-${dir}`, { start: 0, end: 5 }),
                frameRate: 6,
                repeat: -1
            });
        }

        // Explosão
        if (!this.anims.exists('explosao')) {
            this.anims.create({
                key: 'explosao',
                frames: this.anims.generateFrameNumbers('explosao', { start: 0, end: 6 }),
                frameRate: 14,
                repeat: 0
            });
        }
    }

    // ---------- Mapa (só o desenho) ----------
    buildMap() {
        const map = this.make.tilemap({ key: 'exterior' });

        const tilesets = [];
        for (const tileset of map.tilesets) {
            const imageKey = TILESET_IMAGES[tileset.name];

            if (!imageKey) {
                console.warn(`[Rua] Tileset "${tileset.name}" sem imagem configurada.`);
                continue;
            }

            const added = map.addTilesetImage(tileset.name, imageKey);
            if (added) tilesets.push(added);
        }

        if (tilesets.length === 0) {
            console.error('[Rua] Nenhum tileset foi carregado. Confira as imagens em public/assets/tilesets/.');
        }

        for (const layerData of map.layers) {
            const layer = map.createLayer(layerData.name, tilesets, 0, 0);

            if (!layer) {
                console.error(`[Rua] Não consegui criar a camada "${layerData.name}".`);
                continue;
            }
            layer.setScale(ZOOM);
        }

        return map;
    }

    // ---------- Colisões ----------
    // Parede invisível. rect = [x, y, largura, altura] em tiles.
    addWall(rect) {
        const w = toWorld(rect);
        const wall = this.add.rectangle(w.x, w.y, w.width, w.height, 0x000000, 0);
        this.obstacles.add(wall);
        this.debugRects.push({ kind: 'wall', rect });
    }

    buildSolids() {
        for (const rect of SOLIDS) this.addWall(rect);
    }

    // ---------- Casa da Magnólia ----------
    buildHouse() {
        const x = HOUSE.x * TILE * ZOOM;
        const y = HOUSE.y * TILE * ZOOM;

        this.add.image(x, y, 'casas', 'casa-grande')
            .setOrigin(0.5, 1)
            .setScale(HOUSE.scale);

        this.addWall(HOUSE.solid);

        const d = toWorld(HOUSE.door);
        this.doors.push(
            new Door(this, d.x, d.y, d.width, d.height, {
                destino: 'HouseScene',
                spawn: 'porta',
                lines: null
            })
        );
        this.debugRects.push({ kind: 'door', rect: HOUSE.door, label: 'casa' });
    }

    // ---------- Objetos de examinar ----------
    buildTalks() {
        for (const talk of TALKS) {
            const w = toWorld(talk.rect);
            this.interactables.push(
                new Interactable(this, w.x, w.y, w.width, w.height, { id: talk.id, lines: talk.lines })
            );
            this.debugRects.push({ kind: 'talk', rect: talk.rect, label: talk.id });
        }
    }

    // ---------- Saída da demo ----------
    buildExit() {
        const w = toWorld(EXIT.rect);
        this.exitZone = this.add.zone(w.x, w.y, w.width, w.height);
        this.physics.add.existing(this.exitZone, true);
        this.debugRects.push({ kind: 'exit', rect: EXIT.rect, label: 'saida' });
    }

    // ---------- Itens e zumbis ----------
    buildItems() {
        for (const [x, y, weaponKey] of ITEMS) {
            this.worldItems.push(new WorldItem(this, x * TILE * ZOOM, y * TILE * ZOOM, weaponKey));
        }
    }

    spawnZombie(x, y) {
        const zombie = new Zombie(this, x, y);

        this.physics.add.collider(zombie, this.obstacles);
        this.zombies.forEach((other) => this.physics.add.collider(zombie, other));

        this.zombies.push(zombie);
        return zombie;
    }

    // ---------- Interação (tecla E) ----------
    getNearbyItem() {
        return this.worldItems.find((item) =>
            !item.picked && this.physics.overlap(this.player, item.zone)
        );
    }

    getNearbyDoor() {
        return this.doors.find((d) => this.physics.overlap(this.player, d.zone));
    }

    getNearbyTalk() {
        return this.interactables.find((item) =>
            this.physics.overlap(this.player, item.zone)
        );
    }

    isAtExit() {
        return this.physics.overlap(this.player, this.exitZone);
    }

    // Prioridade: pegar item, porta, saída da demo, examinar objeto
    handleInteract() {
        const item = this.getNearbyItem();
        if (item) {
            this.pickUpItem(item);
            return;
        }

        const door = this.getNearbyDoor();
        if (door) {
            useDoor(this, door);
            return;
        }

        if (this.isAtExit()) {
            this.dialog.open(EXIT.lines, () => gameEvents.emit('game:end'));
            return;
        }

        const target = this.getNearbyTalk();
        if (target) this.dialog.open(target.lines);
    }

    pickUpItem(item) {
        const fitted = this.player.inventory.add(item.weaponKey);

        if (!fitted) {
            this.showToast('Mochila cheia.');
            return; // o item continua no chão
        }

        item.pickUp();
        this.showToast(`Pegou: ${item.name}`);
    }

    // ---------- Combate ----------
    playerAttack() {
        const area = this.player.tryAttack();
        if (!area) return; // ainda em cooldown

        this.showSwing(area);

        const weapon = this.player.weapon;
        let hitSomething = false;

        for (const zombie of this.zombies) {
            if (zombie.mode === 'dead') continue;

            if (Phaser.Geom.Intersects.RectangleToRectangle(area, zombie.getHitRect())) {
                zombie.takeHit(weapon.damage, this.player.x, this.player.y, weapon.knockback);
                hitSomething = true;

                // Primeira vez que ela mata um zumbi: comentário dela
                if (zombie.mode === 'dead' && !this.registry.get('firstKillDone')) {
                    this.registry.set('firstKillDone', true);

                    this.time.delayedCall(700, () => {
                        this.dialog.open(['Que exagero.', 'Eu só queria uma cerveja.']);
                    });
                }
            }
        }

        // Só gasta a arma se acertou alguém
        if (hitSomething) {
            const broken = this.player.inventory.useWeapon();
            if (broken) this.showToast(`${broken} quebrou!`);
        }
    }

    // Clarão branco mostrando onde o golpe acertou (provisório)
    showSwing(area) {
        const swing = this.add.rectangle(area.centerX, area.centerY, area.width, area.height, 0xffffff, 0.4);
        this.time.delayedCall(100, () => swing.destroy());
    }

    // Efeito de explosão (chamado pelo zumbi quando morre)
    playEffect(x, y) {
        const fx = this.add.sprite(x, y - 10, 'explosao')
            .setScale(1.5)
            .setDepth(50);

        fx.play('explosao');
        fx.once('animationcomplete', () => fx.destroy());
    }

    checkZombieContact() {
        for (const zombie of this.zombies) {
            if (!zombie.isDangerous()) continue;

            if (this.physics.overlap(this.player, zombie)) {
                this.player.takeDamage(1, zombie.x, zombie.y);
            }
        }
    }

    triggerGameOver() {
        this.gameOver = true;

        // Espera um instante antes de mostrar a tela (que é do React)
        this.time.delayedCall(1200, () => gameEvents.emit('game:over'));
    }

    // ---------- Avisos e "E" sobre a cabeça ----------
    createToast() {
        this.toast = this.add.text(480, 60, '', {
            fontFamily: '"Press Start 2P", monospace',
            fontSize: '12px',
            color: '#f2e6d0',
            backgroundColor: '#1a1410',
            padding: { x: 10, y: 8 }
        }).setOrigin(0.5).setScrollFactor(0).setDepth(100).setVisible(false);
    }

    showToast(text) {
        this.toast.setText(text).setVisible(true);

        if (this.toastTimer) this.toastTimer.remove();
        this.toastTimer = this.time.delayedCall(1800, () => this.toast.setVisible(false));
    }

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
    // F2: áreas de depuração transparentes | F3: grade com as coordenadas em tiles
    createDebug() {
        const colors = this.add.graphics().setDepth(90);
        const labels = [];

        for (const r of this.debugRects) {
            const w = toWorld(r.rect);
            colors.fillStyle(DEBUG_COLORS[r.kind], 0);
            colors.fillRect(w.x - w.width / 2, w.y - w.height / 2, w.width, w.height);

            if (r.label) {
                labels.push(
                    this.add.text(w.x - w.width / 2 + 2, w.y - w.height / 2 + 2, r.label, {
                        fontSize: '9px',
                        color: '#ffffff',
                        backgroundColor: '#000000aa'
                    }).setDepth(91)
                );
            }
        }

        const legend = this.add.text(952, 8, [
            'F2: areas transparentes',
            'F3: grade'
        ].join('\n'), {
            fontSize: '10px',
            color: '#ffffff',
            backgroundColor: '#000000bb',
            align: 'right',
            padding: { x: 4, y: 3 }
        }).setOrigin(1, 0).setScrollFactor(0).setDepth(100);

        // Grade: uma linha por tile, com "x,y" a cada 4 tiles
        const grid = this.add.graphics().setDepth(92);
        const step = TILE * ZOOM;
        const gridObjects = [grid];

        grid.lineStyle(1, 0xffffff, 0.2);
        for (let x = 0; x <= this.mapTiles.width; x++) {
            grid.lineBetween(x * step, 0, x * step, this.mapTiles.height * step);
        }
        for (let y = 0; y <= this.mapTiles.height; y++) {
            grid.lineBetween(0, y * step, this.mapTiles.width * step, y * step);
        }
        for (let x = 0; x < this.mapTiles.width; x += 4) {
            for (let y = 0; y < this.mapTiles.height; y += 4) {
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

    // ---------- Loop principal ----------
    update(time, delta) {
        this.dialog.update(delta);

        const frozen = this.dialog.active || this.gameOver || this.leaving;
        this.player.canMove = !frozen;
        this.player.update(delta);

        // Lê todas as teclas SEMPRE, pra nenhuma ficar "guardada" durante o diálogo
        const wantsInteract = this.player.justPressedInteract();
        const wantsAttack = this.player.justPressedAttack();
        const wantsSwitch = this.player.justPressedSwitch();

        // "E" sobre a cabeça quando dá pra interagir
        const canInteract = !frozen && !!(
            this.getNearbyItem() || this.getNearbyDoor() || this.isAtExit() || this.getNearbyTalk()
        );
        this.prompt.setVisible(canInteract);
        if (canInteract) this.prompt.setPosition(this.player.x, this.player.y - 48);

        if (!this.gameOver && !this.leaving) {
            if (wantsInteract) {
                if (this.dialog.active) this.dialog.interact();
                else this.handleInteract();
            } else if (wantsAttack && !this.dialog.active) {
                this.playerAttack();
            } else if (wantsSwitch && !this.dialog.active) {
                this.player.inventory.cycle();
            }
        }

        for (const zombie of this.zombies) {
            zombie.update(delta, this.player, frozen);
        }

        if (!frozen) this.checkZombieContact();

        if (this.player.isDead() && !this.gameOver) this.triggerGameOver();
    }
}