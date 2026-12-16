import { WEAPONS } from '../data/weapons.js';

// Cor provisória de cada arma no chão (só aparece se a arma não tiver desenho)
const COLORS = {
    garrafa: 0x6fa58a,
    faca: 0xb8bcc4,
    facao: 0xd0a85c
};

// Armas recortadas da imagem 'armas' (o pacote das facas)
const FRAMES = { faca: 'faca', facao: 'facao' };

// Armas que têm uma imagem só delas (nome da textura carregada no preload)
const OWN_IMAGES = { garrafa: 'garrafa' };

export default class WorldItem {
    constructor(scene, x, y, weaponKey) {
        this.weaponKey = weaponKey;
        this.name = WEAPONS[weaponKey].name;
        this.picked = false;

        // Brilho suave atrás do item, pra ele não se perder no chão
        this.halo = scene.add.circle(x, y, 18, 0xfff2b0, 0.18);

        if (FRAMES[weaponKey]) {
            this.sprite = scene.add.image(x, y, 'armas', FRAMES[weaponKey]).setScale(2);
        } else if (OWN_IMAGES[weaponKey] && scene.textures.exists(OWN_IMAGES[weaponKey])) {
            this.sprite = scene.add.image(x, y, OWN_IMAGES[weaponKey]).setScale(2);
        } else {
            // Sem desenho: quadradinho com borda
            this.sprite = scene.add.rectangle(x, y, 14, 14, COLORS[weaponKey])
                .setStrokeStyle(2, 0xf2e6d0);
        }

        // Sobe e desce devagar, pra chamar atenção
        scene.tweens.add({
            targets: this.sprite,
            y: y - 4,
            duration: 800,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        // Zona de pegar
        this.zone = scene.add.zone(x, y, 48, 48);
        scene.physics.add.existing(this.zone, true);
    }

    pickUp() {
        this.picked = true;
        this.sprite.destroy();
        this.halo.destroy();
        this.zone.destroy();
    }
}