import { useState, useEffect } from 'react';

// Lista de opções: setas (ou W/S) escolhem, Enter confirma. O mouse também funciona.
export default function MenuList({ items }) {
    const [index, setIndex] = useState(0);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
                e.preventDefault();
                setIndex((i) => (i + 1) % items.length);
            } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
                e.preventDefault();
                setIndex((i) => (i - 1 + items.length) % items.length);
            } else if (e.key === 'Enter' && !e.repeat) {
                items[index].onSelect();
            }
        };

        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [items, index]);

    return (
        <div className="menu">
            {items.map((item, i) => (
                <div
                    key={item.label}
                    className={`menu-item ${i === index ? 'menu-item-selected' : ''}`}
                    onMouseEnter={() => setIndex(i)}
                    onClick={item.onSelect}
                >
                    {item.label}
                </div>
            ))}
        </div>
    );
}