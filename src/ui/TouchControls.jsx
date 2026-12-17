import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { touch, pressTouch, releaseAllTouch, isTouchDevice } from '../systems/touchInput.js';
import './TouchControls.css';

const DEAD_ZONE = 0.28; // quanto do raio do D-pad é "zona morta" no centro

const NO_DIRECTION = { left: false, right: false, up: false, down: false };

// ---------- D-pad: um dedo, 8 direções ----------
function DPad() {
    const padRef = useRef(null);
    const activeId = useRef(null);
    const [dir, setDir] = useState(NO_DIRECTION);

    function apply(next) {
        Object.assign(touch, next);
        setDir(next);
    }

    // Calcula a direção pela posição do dedo em relação ao centro do D-pad
    function update(clientX, clientY) {
        const rect = padRef.current.getBoundingClientRect();
        const nx = (clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
        const ny = (clientY - (rect.top + rect.height / 2)) / (rect.height / 2);

        const next = {
            left: nx < -DEAD_ZONE,
            right: nx > DEAD_ZONE,
            up: ny < -DEAD_ZONE,
            down: ny > DEAD_ZONE
        };

        // Facilita andar reto: se um eixo domina muito, ignora o outro
        if (Math.abs(nx) > Math.abs(ny) * 2) { next.up = false; next.down = false; }
        if (Math.abs(ny) > Math.abs(nx) * 2) { next.left = false; next.right = false; }

        apply(next);
    }

    function stop() {
        activeId.current = null;
        apply(NO_DIRECTION);
    }

    return (
        <div
            ref={padRef}
            className="touch-dpad"
            onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                activeId.current = e.pointerId;
                update(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
                if (e.pointerId === activeId.current) update(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => { if (e.pointerId === activeId.current) stop(); }}
            onPointerCancel={(e) => { if (e.pointerId === activeId.current) stop(); }}
            onContextMenu={(e) => e.preventDefault()}
        >
            <svg viewBox="0 0 30 30" shapeRendering="crispEdges">
                <path
                    d="M10 0H20V10H30V20H20V30H10V20H0V10H10Z"
                    fill="#3a2e22"
                    stroke="#1a1410"
                    strokeWidth="1.4"
                />
                <polygon points="15,2.5 11.5,7.5 18.5,7.5" fill={dir.up ? '#e8c99b' : '#8a7a62'} />
                <polygon points="15,27.5 11.5,22.5 18.5,22.5" fill={dir.down ? '#e8c99b' : '#8a7a62'} />
                <polygon points="2.5,15 7.5,11.5 7.5,18.5" fill={dir.left ? '#e8c99b' : '#8a7a62'} />
                <polygon points="27.5,15 22.5,11.5 22.5,18.5" fill={dir.right ? '#e8c99b' : '#8a7a62'} />
            </svg>
        </div>
    );
}

// ---------- Botão de ação (um toque = uma ação) ----------
function ActionButton({ name, label, caption, onPress }) {
    const [down, setDown] = useState(false);

    return (
        <div
            role="button"
            data-name={name}
            className={`touch-btn ${down ? 'touch-btn-down' : ''}`}
            onPointerDown={(e) => {
                e.preventDefault();
                setDown(true);
                onPress();
            }}
            onPointerUp={() => setDown(false)}
            onPointerCancel={() => setDown(false)}
            onPointerLeave={() => setDown(false)}
            onContextMenu={(e) => e.preventDefault()}
        >
            <span className="touch-btn-key">{label}</span>
            <span className="touch-btn-cap">{caption}</span>
        </div>
    );
}

// ---------- Conjunto completo ----------
// onPause: função que pausa o jogo (vem do App)
export default function TouchControls({ onPause }) {
    // Aparece em celular/tablet. Pra testar no computador: abra o jogo com ?touch=1 no endereço.
    const [visible, setVisible] = useState(
        () => isTouchDevice() || new URLSearchParams(window.location.search).has('touch')
    );

    useEffect(() => {
        const show = () => setVisible(true); // aparelho híbrido: aparece no primeiro toque
        window.addEventListener('touchstart', show, { once: true, passive: true });

        // Perdeu o foco com o dedo apertado? Solta tudo, pra ela não sair andando sozinha
        window.addEventListener('blur', releaseAllTouch);

        return () => {
            window.removeEventListener('touchstart', show);
            window.removeEventListener('blur', releaseAllTouch);
            releaseAllTouch();
        };
    }, []);

    const host = document.getElementById('touch');
    if (!visible || !host) return null;

    return createPortal(
        <div className="touch-layer">
            <p className="touch-rotate">GIRE O CELULAR</p>

            <DPad />

            <div className="touch-actions">
                <ActionButton name="switchWeapon" label="Q" caption="TROCAR" onPress={() => pressTouch('switchWeapon')} />
                <ActionButton name="interact" label="E" caption="AGIR" onPress={() => pressTouch('interact')} />
                <ActionButton name="attack" label="X" caption="ATACAR" onPress={() => pressTouch('attack')} />
            </div>

            <div
                role="button"
                className="touch-pause"
                onPointerDown={(e) => { e.preventDefault(); onPause(); }}
                onContextMenu={(e) => e.preventDefault()}
            >
                II
            </div>
        </div>,
        host
    );
}