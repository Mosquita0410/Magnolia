import { useState, useEffect } from 'react';
import { gameEvents } from '../systems/events.js';
import { startGame, stopGame, pauseGame, resumeGame, restartGame } from '../game.js';
import Hud from './Hud.jsx';
import DialogBox from './DialogBox.jsx';
import TouchControls from './TouchControls.jsx';
import { TitleScreen, PauseMenu, GameOver } from './Screens.jsx';
import SettingsScreen from './SettingsScreen.jsx';
import CreditsScreen from './CreditsScreen.jsx';
import './Menu.css';

export default function App() {
    // O jogo existe? (começa que não)
    const [inGame, setInGame] = useState(false);

    // Qual tela está na frente: 'title' | 'settings' | 'credits' | 'pause' | 'gameover'
    // null = ninguém na frente, o jogador está jogando
    const [page, setPage] = useState('title');

    function newGame() {
        startGame();
        setInGame(true);
        setPage(null);
    }

    function pause() {
        pauseGame();
        setPage('pause');
    }

    function resume() {
        resumeGame();
        setPage(null);
    }

    function retry() {
        restartGame();
        setPage(null);
    }

    function quitToTitle() {
        stopGame();
        setInGame(false);
        setPage('title');
    }

    // O Phaser avisa quando a Magnólia cai e quando a demo termina
    useEffect(() => {
        const onOver = () => setPage('gameover');
        const onEnd = () => {
            stopGame();
            setInGame(false);
            setPage('credits');
        };

        gameEvents.on('game:over', onOver);
        gameEvents.on('game:end', onEnd);
        return () => {
            gameEvents.off('game:over', onOver);
            gameEvents.off('game:end', onEnd);
        };
    }, []);

    // ESC ou P: pausa e despausa
    useEffect(() => {
        const onKey = (e) => {
            if (e.repeat || !inGame) return;
            const wantsPause = e.key === 'Escape' || e.key === 'p' || e.key === 'P';
            if (!wantsPause) return;

            if (page === null) pause();
            else if (page === 'pause') resume();
        };

        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [inGame, page]);

    return (
        <>
            {inGame && (
                <>
                    <Hud />
                    <DialogBox />
                </>
            )}

            {/* Controles de toque: só enquanto está jogando (sem menu na frente) */}
            {inGame && page === null && <TouchControls onPause={pause} />}

            {page === 'title' && (
                <TitleScreen
                    onNewGame={newGame}
                    onSettings={() => setPage('settings')}
                    onCredits={() => setPage('credits')}
                />
            )}

            {page === 'settings' && (
                <SettingsScreen
                    overGame={inGame}
                    onBack={() => setPage(inGame ? 'pause' : 'title')}
                />
            )}

            {page === 'credits' && <CreditsScreen onBack={() => setPage('title')} />}

            {page === 'pause' && (
                <PauseMenu
                    onResume={resume}
                    onSettings={() => setPage('settings')}
                    onQuit={quitToTitle}
                />
            )}

            {page === 'gameover' && <GameOver onRetry={retry} onQuit={quitToTitle} />}
        </>
    );
}