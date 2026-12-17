import { useEffect, useRef } from 'react';
import { TEAM, DEDICATION, ASSETS } from '../data/credits.js';

export default function CreditsScreen({ onBack }) {
    const boxRef = useRef(null);

    // Rolagem lenta e automática. Para sozinha quando chega na homenagem.
    useEffect(() => {
        const box = boxRef.current;
        const speed = box.clientHeight * 0.07; // 7% da altura da tela por segundo
        let position = 0; // guardamos a posição nós mesmos (scrollTop arredonda)
        let last = performance.now();
        let frame;

        const step = (now) => {
            const dt = (now - last) / 1000;
            last = now;

            const max = box.scrollHeight - box.clientHeight;
            position = Math.min(max, position + speed * dt);
            box.scrollTop = position;

            frame = requestAnimationFrame(step);
        };

        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, []);

    useEffect(() => {
        const onKey = (e) => {
            if (e.repeat) return;
            if (e.key === 'Escape' || e.key === 'Enter') onBack();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onBack]);

    return (
        <div className="screen screen-dark">
            <div className="credits" ref={boxRef}>
                <div className="credits-inner">
                    <h1 className="game-title">MAGNÓLIA</h1>

                    {TEAM.map((group) => (
                        <section className="credits-group" key={group.role}>
                            <h3>{group.role.toUpperCase()}</h3>

                            {group.people.map((person) => (
                                <div key={person.name}>
                                    {person.photo && (
                                        <img
                                            className="credits-photo"
                                            src={person.photo}
                                            alt={person.name}
                                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                        />
                                    )}
                                    <p className="credits-name">{person.name}</p>
                                    {person.handle && <p className="credits-handle">{person.handle}</p>}
                                </div>
                            ))}
                        </section>
                    ))}

                    <section className="credits-group">
                        <h3>ARTE E SONS DE TERCEIROS</h3>
                        {ASSETS.map((asset) => (
                            <p className="credits-asset" key={asset.what}>
                                {asset.what}<br />
                                {asset.author} · {asset.license}
                            </p>
                        ))}
                    </section>

                    <section className="credits-group">
                        <h3>HOMENAGEM</h3>
                        <p className="credits-dedication-name">{DEDICATION.name}</p>
                        <p className="credits-dedication-text">{DEDICATION.text}</p>
                    </section>
                </div>
            </div>

            <p className="screen-hint" onClick={onBack} style={{ cursor: 'pointer' }}>TOQUE OU ESC: VOLTAR</p>
        </div>
    );
}