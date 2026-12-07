import { useState, useEffect } from 'react';
import { settings, setSetting } from '../systems/settings.js';

const ROWS = [
    { key: 'musicVolume', label: 'MÚSICA',  min: 0,  max: 100, step: 10 },
    { key: 'sfxVolume',   label: 'EFEITOS', min: 0,  max: 100, step: 10 },
    { key: 'textSpeed',   label: 'TEXTO',   min: 10, max: 80,  step: 10 },
    { key: 'fullscreen',  label: 'TELA CHEIA' },
    { key: 'back',        label: 'VOLTAR' }
];

const SEGMENTS = 8; // quantos quadradinhos tem a barra

function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
}

function Bar({ row, onChange }) {
    const value = settings[row.key];
    const filled = Math.round(((value - row.min) / (row.max - row.min)) * SEGMENTS);

    return (
        <span className="settings-bar">
            <span className="settings-arrow" onClick={() => onChange(-1)}>&lt;</span>
            {Array.from({ length: SEGMENTS }, (_, i) => (
                <span key={i} className={`settings-seg ${i < filled ? 'settings-seg-on' : ''}`} />
            ))}
            <span className="settings-arrow" onClick={() => onChange(1)}>&gt;</span>
        </span>
    );
}

export default function SettingsScreen({ onBack, overGame }) {
    const [index, setIndex] = useState(0);
    const [, redraw] = useState(0); // só pra redesenhar quando um valor muda
    const [isFull, setIsFull] = useState(!!document.fullscreenElement);

    useEffect(() => {
        const onChange = () => setIsFull(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', onChange);
        return () => document.removeEventListener('fullscreenchange', onChange);
    }, []);

    function change(row, direction) {
        if (row.min === undefined) return; // só as linhas com barra
        const next = Math.min(row.max, Math.max(row.min, settings[row.key] + direction * row.step));
        setSetting(row.key, next);
        redraw((n) => n + 1);
    }

    function activate(row) {
        if (row.key === 'back') onBack();
        if (row.key === 'fullscreen') toggleFullscreen();
    }

    useEffect(() => {
        const onKey = (e) => {
            const row = ROWS[index];

            if (e.key === 'Escape') onBack();
            else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
                e.preventDefault();
                setIndex((i) => (i + 1) % ROWS.length);
            } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
                e.preventDefault();
                setIndex((i) => (i - 1 + ROWS.length) % ROWS.length);
            } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
                e.preventDefault();
                change(row, -1);
            } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
                e.preventDefault();
                change(row, 1);
            } else if (e.key === 'Enter' && !e.repeat) {
                activate(row);
            }
        };

        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [index, onBack]);

    return (
        <div className={`screen ${overGame ? 'screen-veil' : 'screen-dark'}`}>
            <div className="panel settings">
                <h2 className="panel-title">CONFIGURAÇÕES</h2>

                {ROWS.map((row, i) => (
                    <div
                        key={row.key}
                        className={`settings-row ${i === index ? 'settings-row-selected' : ''}`}
                        onMouseEnter={() => setIndex(i)}
                        onClick={() => activate(row)}
                    >
                        <span>{row.label}</span>

                        {row.min !== undefined && (
                            <Bar row={row} onChange={(direction) => change(row, direction)} />
                        )}
                        {row.key === 'fullscreen' && <span>{isFull ? 'SIM' : 'NÃO'}</span>}
                    </div>
                ))}
            </div>

            <p className="screen-hint">SETAS: ESCOLHER E MUDAR &nbsp;&nbsp; ESC: VOLTAR</p>
        </div>
    );
}