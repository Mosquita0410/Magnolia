import Phaser from 'phaser';
import Inventory from '../systems/Inventory.js';
import { updateHud } from '../systems/events.js';
import { playerState } from '../systems/playerState.js';
import { MAGNOLIA_ROW, frameOf } from '../data/characters.js';
import { touch, consumeTouch, clearTouchPresses } from '../systems/touchInput.js';

export default class Player extends Phaser.GameObjects.Container {
    constructor(scene, x, y) {
        super(scene, x, y);

        this.speed = 150;
        this.facing = 'down';
        this.canMove = true;

        this.maxHealth = 5;
        this.health = this.maxHealth;
        this.invulnTimer = 0;     // tempo de "imunidade" depois de levar dano
        this.knockbackTimer = 0;  // tempo sendo empurrada
        this.attackCooldown = 0;

        this.inventory = new Inventory();

        this.buildPlaceholder();

        scene.add.existing(this);
        this.setSize(16, 16);
        scene.physics.add.existing(this);
        this.body.setCollideWorldBounds(true);

        this.keys = scene.input.keyboard.addKeys({
            up: Phaser.Input.Keyboard.KeyCodes.W,
            down: Phaser.Input.Keyboard.KeyCodes.S,
            left: Phaser.Input.Keyboard.KeyCodes.A,
            right: Phaser.Input.Keyboard.KeyCodes.D,
            interact: Phaser.Input.Keyboard.KeyCodes.E,
            attack: Phaser.Input.Keyboard.KeyCodes.SPACE,
            switchWeapon: Phaser.Input.Keyboard.KeyCodes.Q
        });

        clearTouchPresses();

        // Por último: se veio de outra cena, recupera vida e mochila
        this.loadState();
        updateHud({ health: this.health, maxHealth: this.maxHealth });
    }

    buildPlaceholder() {
        this.sprite = this.scene.add.sprite(0, -16, 'personagens', frameOf(MAGNOLIA_ROW, 0));
        this.sprite.setScale(3); // 16px é pequeno pra tela de 960x540, então ampliamos 3x
        this.add(this.sprite);
    }

    // ---------- Estado entre cenas ----------
    // Guarda vida e mochila antes de trocar de cena
    saveState() {
        playerState.saved = true;
        playerState.health = this.health;
        playerState.items = this.inventory.items.map((item) => ({ ...item }));
        playerState.selected = this.inventory.selected;
    }

    // Recupera o que foi guardado (se houver)
    loadState() {
        if (!playerState.saved) return;

        this.health = playerState.health;
        this.inventory.items = playerState.items.map((item) => ({ ...item }));
        this.inventory.selected = playerState.selected;
        this.inventory.emitChange();
    }

    // ---------- Arma ----------
    // A arma em mãos vem da mochila
    get weapon() {
        return this.inventory.currentWeapon;
    }

    // ---------- Teclas ----------
    // Cada uma vale pro teclado OU pro botão de toque da tela
    justPressedInteract() {
        const key = Phaser.Input.Keyboard.JustDown(this.keys.interact);
        const tap = consumeTouch('interact');
        return key || tap;
    }

    justPressedAttack() {
        const key = Phaser.Input.Keyboard.JustDown(this.keys.attack);
        const tap = consumeTouch('attack');
        return key || tap;
    }

    justPressedSwitch() {
        const key = Phaser.Input.Keyboard.JustDown(this.keys.switchWeapon);
        const tap = consumeTouch('switchWeapon');
        return key || tap;
    }

    // ---------- Ataque ----------
    // Tenta atacar. Devolve a área do golpe, ou null se ainda está em cooldown.
    tryAttack() {
        if (this.attackCooldown > 0) return null;

        this.attackCooldown = this.weapon.cooldown;
        return this.getAttackArea();
    }

    // Retângulo na frente dela, do tamanho do alcance da arma
    getAttackArea() {
        const reach = this.weapon.range;
        const thick = 28; // largura do golpe
        const half = 8;   // metade do corpo dela

        switch (this.facing) {
            case 'left':
                return new Phaser.Geom.Rectangle(this.x - half - reach, this.y - thick / 2, reach, thick);
            case 'up':
                return new Phaser.Geom.Rectangle(this.x - thick / 2, this.y - half - reach, thick, reach);
            case 'down':
                return new Phaser.Geom.Rectangle(this.x - thick / 2, this.y + half, thick, reach);
            default: // right
                return new Phaser.Geom.Rectangle(this.x + half, this.y - thick / 2, reach, thick);
        }
    }

    // ---------- Vida ----------
    isDead() {
        return this.health <= 0;
    }

    // Devolve true se o dano foi aplicado
    takeDamage(amount, fromX, fromY) {
        if (this.invulnTimer > 0 || this.isDead()) return false;

        this.health -= amount;
        updateHud({ health: Math.max(0, this.health) });
        this.invulnTimer = 1000;

        if (this.isDead()) {
            this.knockbackTimer = 0;
            this.body.setVelocity(0, 0);
            return true;
        }

        // Empurrão pra longe do zumbi
        const dir = new Phaser.Math.Vector2(this.x - fromX, this.y - fromY).normalize();
        this.body.setVelocity(dir.x * 250, dir.y * 250);
        this.knockbackTimer = 150;
        return true;
    }

    // ---------- Animação ----------
    // Escolhe animação e espelhamento conforme a direção
    animate(moving) {
        const side = this.facing === 'left' || this.facing === 'right';
        const animKey = side ? 'walk-side' : `walk-${this.facing}`;
        const idleCol = { down: 0, up: 1, left: 2, right: 2 }[this.facing];
        const idleFrame = frameOf(MAGNOLIA_ROW, idleCol);

        this.sprite.setFlipX(this.facing === 'left');

        if (moving) {
            this.sprite.play(animKey, true); // true = não reinicia se já está tocando
        } else {
            this.sprite.stop();
            this.sprite.setFrame(idleFrame);
        }
    }

    // ---------- Update ----------
    update(delta) {
        this.invulnTimer = Math.max(0, this.invulnTimer - delta);
        this.attackCooldown = Math.max(0, this.attackCooldown - delta);

        // Pisca enquanto está imune
        const blinkOff = this.invulnTimer > 0 && Math.floor(this.invulnTimer / 100) % 2 === 0;
        this.setAlpha(blinkOff ? 0.3 : 1);

        // Sendo empurrada: não controla, a velocidade do golpe continua
        if (this.knockbackTimer > 0) {
            this.knockbackTimer -= delta;
            return;
        }

        if (!this.canMove) {
            this.body.setVelocity(0, 0);
            this.animate(false);
            return;
        }

        let dx = 0;
        let dy = 0;

        if (this.keys.left.isDown || touch.left) dx--;
        if (this.keys.right.isDown || touch.right) dx++;
        if (this.keys.up.isDown || touch.up) dy--;
        if (this.keys.down.isDown || touch.down) dy++;

        if (dx < 0) this.facing = 'left';
        else if (dx > 0) this.facing = 'right';
        else if (dy < 0) this.facing = 'up';
        else if (dy > 0) this.facing = 'down';

        const velocity = new Phaser.Math.Vector2(dx, dy).normalize().scale(this.speed);
        this.body.setVelocity(velocity.x, velocity.y);

        this.animate(dx !== 0 || dy !== 0);
    }
}