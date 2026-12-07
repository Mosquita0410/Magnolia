import { gameEvents } from './events.js';

const STORAGE_KEY = 'magnolia-settings';

const DEFAULTS = {
    musicVolume: 70, // 0 a 100
    sfxVolume: 70,   // 0 a 100
    textSpeed: 40    // letras por segundo
};

function load() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
        return {};
    }
}

// Valores atuais (já lembrando o que foi salvo da última vez)
export const settings = { ...DEFAULTS, ...load() };

export function setSetting(key, value) {
    settings[key] = value;

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
        // sem permissão de salvar: segue sem lembrar, sem problema
    }

    gameEvents.emit('settings:change', { ...settings });
}s