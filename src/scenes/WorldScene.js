import Phaser from 'phaser';
import Player from '../entities/Player.js';
import Zombie from '../entities/Zombie.js';
import Interactable from '../entities/Interactable.js';
import WorldItem from '../entities/WorldItem.js';
import DialogSystem from '../systems/DialogSystem.js';
import { gameEvents } from '../systems/events.js';
import { MAGNOLIA_ROW, frameOf } from '../data/characters.js';
import Door from '../entities/Door.js';
import { useDoor } from '../systems/travel.js';
import { assetUrl } from '../assetUrl.js';

const WORLD_WIDTH = 1920;
const WORLD_HEIGHT = 1080;

export default class WorldScene extends Phaser.Scene {
    constructor() {
        
        super('WorldScene')
        ;
    }

        init(data) {
    this.spawnName = data?.spawn;
}

    // Toca o efeito numa posição e se apaga sozinho no final
    playEffect(x, y) {
        const fx = this.add.sprite(x, y - 10, 'explosao')
            .setScale(1.5)
            .setDepth(50);
        fx.play('explosao');
        fx.once('animationcomplete', () => fx.destroy());
}

    create() {
                // Recortes manuais: add(nome, fonte, x, y, largura, altura)
        const armas = this.textures.get('armas');
        armas.add('facao', 0, 6, 43, 34, 7);
        armas.add('faca', 0, 26, 53, 32, 6);
        for (const dir of ['down', 'up', 'left', 'right']) {
    this.anims.create({
        key: `zombie-walk-${dir}`,
        frames: this.anims.generateFrameNumbers(`zombie-${dir}`, { start: 0, end: 5 }),
        frameRate: 6,
        repeat: -1
    });
    this.anims.create({
    key: 'explosao',
    frames: this.anims.generateFrameNumbers('explosao', { start: 0, end: 6 }),
    frameRate: 14,
    repeat: 0 // toca uma vez só
});
    this.firstKillDone = false;

}
        this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        this.add.rectangle(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 0x3d4a3a).setOrigin(0);

        this.dialog = new DialogSystem();
        this.obstacles = this.physics.add.staticGroup();
        this.interactables = [];
        this.worldItems = [];
        this.zombies = [];
        this.gameOver = false;
        this.leaving = false;
        this.doors = [];
        this.registry.set('currentScene', 'WorldScene');

       // Colunas de cada animação dentro da linha da personagem
const walks = {
    'walk-down': [4, 5],
    'walk-up':   [6, 7],
    'walk-side': [8, 9]   // esquerda usa esta também, só espelhada
};

for (const [key, cols] of Object.entries(walks)) {
    this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers('personagens', {
            frames: cols.map((col) => frameOf(MAGNOLIA_ROW, col))
        }),
        frameRate: 6,
        repeat: -1
    });
}


                // Recortes das casas: add(nome, fonte, x, y, largura, altura)
        const casas = this.textures.get('casas');
        casas.add('casa-grande', 0, 64, 100, 72, 60);
        casas.add('casa-pequena', 0, 16, 104, 40, 56);
        casas.add('casa-grande-lisa', 0, 64, 20, 72, 59);
        casas.add('casa-pequena-lisa', 0, 16, 24, 40, 55);

        // Casa da Magnólia: a base fica em y = 360, onde estava o retângulo antigo
        this.add.image(700, 360, 'casas', 'casa-grande').setOrigin(0.5, 1).setScale(3);
        this.addSolid(700, 270, 216, 180); // a casa inteira bloqueia
        

        // Geladeira
        this.addObstacle(1100, 600, 80, 80, 0x4a4a3a);
        this.addInteractable(1100, 600, 140, 140, {
            id: 'geladeira',
            lines: [
                'A geladeira está vazia.',
                'Nem uma latinha esquecida. Que maravilha.',
                'Tá bom, vou ter que sair de casa. Que ódio.'
            ]
        });

        // Espelho
        this.addObstacle(400, 700, 60, 100, 0x5a6a7a);
        this.addInteractable(400, 700, 120, 160, {
            id: 'espelho',
            lines: ['Eu continuo igual. Só mais cansada.']
        });
        

        // Armas espalhadas pelo mapa (a garrafa perto, o facão longe)
        this.addWorldItem(560, 330, 'garrafa');
        this.addWorldItem(900, 520, 'faca');
        this.addWorldItem(1600, 300, 'facao');
        this.addWorldItem(1250, 900, 'garrafa');

                // Onde ela aparece, conforme a porta por onde veio
        const spawns = { casa: { x: 700, y: 420 } };
        const spawn = spawns[this.spawnName] || { x: 480, y: 270 };
        this.player = new Player(this, spawn.x, spawn.y);

        // Porta de volta pra casa (embaixo do retângulo marrom)
        this.addDoor(700, 372, 80, 30, 'HouseScene', 'porta');
        this.physics.add.collider(this.player, this.obstacles);

        // Zumbis de teste
        this.spawnZombie(1000, 400);
        this.spawnZombie(1500, 800);

        this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
        

        this.createToast();
        
    }

    addDoor(x, y, width, height, destino, spawn, lines = null) {
    this.doors.push(new Door(this, x, y, width, height, { destino, spawn, lines }));
}

    addObstacle(x, y, width, height, color) {
        const rect = this.add.rectangle(x, y, width, height, color);
        this.obstacles.add(rect);
    }

    addSolid(x, y, width, height) {
        const rect = this.add.rectangle(x, y, width, height, 0x000000, 0);
        this.obstacles.add(rect);
    }

    addInteractable(x, y, width, height, data) {
        this.interactables.push(new Interactable(this, x, y, width, height, data));
    }

    addWorldItem(x, y, weaponKey) {
        this.worldItems.push(new WorldItem(this, x, y, weaponKey));
    }

    spawnZombie(x, y) {
        const zombie = new Zombie(this, x, y);

        this.physics.add.collider(zombie, this.obstacles);
        this.zombies.forEach(other => this.physics.add.collider(zombie, other));

        this.zombies.push(zombie);
        return zombie;
    }

    getNearbyInteractable() {
        return this.interactables.find(item =>
            this.physics.overlap(this.player, item.zone)
        );
    }

    getNearbyItem() {
        return this.worldItems.find(item =>
            !item.picked && this.physics.overlap(this.player, item.zone)
        );
    }

    // ---------- Interação (tecla E) ----------
    // Prioridade: pegar item do chão, depois examinar objetos
    handleInteract() {
        const item = this.getNearbyItem();
        if (item) {
            this.pickUpItem(item);
            return;
        }
                const door = this.doors.find((d) => this.physics.overlap(this.player, d.zone));
        if (door) {
            useDoor(this, door);
            return;
}

        const target = this.getNearbyInteractable();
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
        if (!area) return;

        this.showSwing(area);

        const weapon = this.player.weapon;
        let hitSomething = false;

        for (const zombie of this.zombies) {
            if (zombie.mode === 'dead') continue;

            if (Phaser.Geom.Intersects.RectangleToRectangle(area, zombie.getHitRect())) {
                zombie.takeHit(weapon.damage, this.player.x, this.player.y, weapon.knockback);
                hitSomething = true;
                if (zombie.mode === 'dead' && !this.firstKillDone) {
            this.firstKillDone = true;

            // Espera a explosão aparecer antes da fala
            this.time.delayedCall(700, () => {
                this.dialog.open([
                    'Que exagero.',
                    'Eu só queria uma cerveja.'
                ]);
            });
}
            }
        }

        if (hitSomething) {
            const broken = this.player.inventory.useWeapon();
            if (broken) this.showToast(`${broken} quebrou!`);
        }
    }

    showSwing(area) {
        const swing = this.add.rectangle(area.centerX, area.centerY, area.width, area.height, 0xffffff, 0.4);
        this.time.delayedCall(100, () => swing.destroy());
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

    // Espera um instante antes de mostrar a tela
    this.time.delayedCall(1200, () => gameEvents.emit('game:over'));
}

    // ---------- Aviso rápido (o resto do HUD agora é React) ----------
    createToast() {
        this.toast = this.add.text(480, 60, '', {
            fontSize: '20px',
            color: '#ffffff',
            backgroundColor: '#000000cc',
            padding: { x: 10, y: 6 }
        }).setOrigin(0.5).setScrollFactor(0).setDepth(100).setVisible(false);
    }

    showToast(text) {
        this.toast.setText(text).setVisible(true);

        if (this.toastTimer) this.toastTimer.remove();
        this.toastTimer = this.time.delayedCall(1800, () => this.toast.setVisible(false));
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

        if (!this.gameOver) {
            if (wantsInteract) {
                if (this.dialog.active) {
                    this.dialog.interact();
                } else {
                    this.handleInteract();
                }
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

    preload() {
        this.load.image('casas', assetUrl('assets/houses/houses.png'));
        this.load.image('armas', assetUrl('assets/items/MiniGunPack1.png'));
        for (const dir of ['down', 'up', 'left', 'right']) {
    this.load.spritesheet(`zombie-${dir}`, assetUrl(`assets/characters/spr_zombie_${dir}.png`), {
        frameWidth: 14,
        frameHeight: 21
    });
}
    this.load.spritesheet('personagens', assetUrl('assets/characters/personagens.png'), {
        frameWidth: 16,
        frameHeight: 16
    });

    this.load.spritesheet('explosao', assetUrl('assets/effects/explosao.png'), {
    frameWidth: 48,
    frameHeight: 48
});
}

}
