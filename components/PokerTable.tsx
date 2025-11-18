
import React from 'react';
import { Player as PlayerComponent } from './Player';
import { Card as CardComponent } from './Card';
import type { Player, Card, GameState } from '../types';

interface PokerTableProps {
    players: Player[];
    communityCards: Card[];
    pot: number;
    currentPlayerIndex: number;
    dealerIndex: number;
    winnerInfo: { winners: Player[]; hand: string } | null;
}

export const PokerTable: React.FC<PokerTableProps> = ({ players, communityCards, pot, currentPlayerIndex, dealerIndex, winnerInfo }) => {
    
    // Position players around the table
    const getPlayerPosition = (index: number, totalPlayers: number) => {
        const angle = (index / totalPlayers) * 2 * Math.PI + Math.PI / 2;
        const x = 50 - 45 * Math.cos(angle);
        const y = 50 - 40 * Math.sin(angle);
        return { top: `${y}%`, left: `${x}%` };
    };

    const playerPositions = [
        { top: '85%', left: '50%' }, // Player 0 (bottom center)
        { top: '50%', left: '10%' }, // Player 1 (left)
        { top: '15%', left: '50%' }, // Player 2 (top center)
        { top: '50%', left: '90%' }, // Player 3 (right)
    ];


    return (
        <div className="relative w-full max-w-6xl aspect-[2/1] bg-green-800 rounded-full border-[20px] border-amber-800 shadow-2xl">
            {/* Inner felt */}
            <div className="absolute inset-10 bg-green-700 rounded-full shadow-inner"></div>
            
            {/* Players */}
            {players.map((player, index) => (
                <div key={player.id} className="absolute transform -translate-x-1/2 -translate-y-1/2" style={playerPositions[index]}>
                    <PlayerComponent 
                        player={player} 
                        isCurrent={players[currentPlayerIndex]?.id === player.id}
                        isDealer={dealerIndex === player.id}
                        isWinner={winnerInfo?.winners.some(w => w.id === player.id) ?? false}
                    />
                </div>
            ))}

            {/* Pot and Community Cards */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center space-y-4">
                <div className="text-white font-bold text-2xl bg-black bg-opacity-50 px-4 py-2 rounded-lg shadow-lg">
                    Pot: ${pot}
                </div>
                <div className="flex space-x-2 h-28">
                    {communityCards.map((card, index) => (
                        <CardComponent key={index} card={card} />
                    ))}
                </div>
                 {winnerInfo && (
                    <div className="text-center text-yellow-300 font-bold text-xl bg-black bg-opacity-70 px-4 py-2 rounded-xl animate-pulse">
                        <p>{winnerInfo.winners.map(w => w.name).join(' & ')} win(s)!</p>
                        <p>{winnerInfo.hand}</p>
                    </div>
                )}
            </div>
        </div>
    );
};
