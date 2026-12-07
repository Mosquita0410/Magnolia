import MenuList from './MenuList.jsx';

export function TitleScreen({ onNewGame, onSettings, onCredits }) {
    return (
        <div className="screen screen-dark">
            <h1 className="game-title">MAGNÓLIA</h1>
            <p className="game-subtitle">Nosso mundo começa aqui.</p>

            <MenuList
                items={[
                    { label: 'NOVO JOGO', onSelect: onNewGame },
                    { label: 'CONFIGURAÇÕES', onSelect: onSettings },
                    { label: 'CRÉDITOS', onSelect: onCredits }
                ]}
            />

            <p className="screen-hint">SETAS: ESCOLHER &nbsp;&nbsp; ENTER: CONFIRMAR</p>
        </div>
    );
}

export function PauseMenu({ onResume, onSettings, onQuit }) {
    return (
        <div className="screen screen-veil">
            <div className="panel">
                <h2 className="panel-title">PAUSADO</h2>
                <MenuList
                    items={[
                        { label: 'CONTINUAR', onSelect: onResume },
                        { label: 'CONFIGURAÇÕES', onSelect: onSettings },
                        { label: 'VOLTAR AO INÍCIO', onSelect: onQuit }
                    ]}
                />
            </div>

            <p className="screen-hint">ESC OU P: CONTINUAR</p>
        </div>
    );
}

export function GameOver({ onRetry, onQuit }) {
    return (
        <div className="screen screen-veil">
            <h2 className="gameover-title">MAGNÓLIA CAIU.</h2>
            <MenuList
                items={[
                    { label: 'TENTAR DE NOVO', onSelect: onRetry },
                    { label: 'VOLTAR AO INÍCIO', onSelect: onQuit }
                ]}
            />
        </div>
    );
}