import fs from 'node:fs';

const path = process.argv[2] || 'public/assets/maps/casa.json';
const map = JSON.parse(fs.readFileSync(path, 'utf8'));

console.log(`Mapa ${map.width}x${map.height}, tiles de ${map.tilewidth}x${map.tileheight}`);
console.log(`Camadas: ${map.layers.map((l) => `${l.name} (${l.type})`).join(', ')}`);
console.log('');

// ---- Tilesets ----
const ranges = [];

map.tilesets.forEach((ts, i) => {
    const n = i + 1;

    if (ts.source) {
        console.log(`❌ Tileset ${n}: EXTERNO (${ts.source}). Falta incorporar.`);
    } else if (!ts.image) {
        console.log(`❌ Tileset ${n} "${ts.name}": é coleção de imagens (sem "image"). O Phaser não lê.`);
    } else {
        const first = ts.firstgid;
        const last = first + ts.tilecount - 1;
        ranges.push({ first, last, name: ts.name });
        console.log(
            `✅ Tileset ${n} "${ts.name}": números ${first} a ${last}, ` +
            `imagem "${ts.image}", tile ${ts.tilewidth}x${ts.tileheight}, ` +
            `margem ${ts.margin ?? 0}, espaçamento ${ts.spacing ?? 0}`
        );
    }
});

// ---- Números usados nas camadas ----
console.log('');
const orphans = new Map(); // número -> quantas vezes aparece

for (const layer of map.layers) {
    if (layer.type !== 'tilelayer') continue;

    if (!Array.isArray(layer.data)) {
        console.log(`⚠️ Camada "${layer.name}" não está em CSV (formato da camada).`);
        continue;
    }

    for (const raw of layer.data) {
        const gid = raw & 0x1fffffff; // tira os bits de espelhamento do Tiled
        if (gid === 0) continue;

        const covered = ranges.some((r) => gid >= r.first && gid <= r.last);
        if (!covered) orphans.set(gid, (orphans.get(gid) || 0) + 1);
    }
}

if (orphans.size === 0) {
    console.log('✅ Todos os números do mapa pertencem a algum tileset legível.');
} else {
    const list = [...orphans.keys()].sort((a, b) => a - b);
    console.log(`❌ ${orphans.size} números do mapa não pertencem a nenhum tileset legível:`);
    console.log(list.slice(0, 40).join(', ') + (list.length > 40 ? ', ...' : ''));
}