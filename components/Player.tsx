
import React from 'react';
import type { Player as PlayerType } from '../types';
import { Card as CardComponent } from './Card';

interface PlayerProps {
    player: PlayerType;
    isCurrent: boolean;
    isDealer: boolean;
    isWinner: boolean;
}

export const Player: React.FC<PlayerProps> = ({ player, isCurrent, isDealer, isWinner }) => {
    const isHuman = player.id === 0;

    return (
        <div className={`relative flex flex-col items-center transition-all duration-300 ${player.isFolded ? 'opacity-40' : ''}`}>
             <div className={`w-48 p-2 rounded-lg shadow-lg text-center border-2 ${isCurrent ? 'border-yellow-400 scale-110' : 'border-gray-600'} ${isWinner ? 'bg-yellow-500' : 'bg-gray-800 bg-opacity-80'}`}>
                <p className={`font-bold text-lg ${isWinner ? 'text-black' : 'text-white'}`}>{player.name}</p>
                <p className={`font-semibold text-xl ${isWinner ? 'text-gray-900' : 'text-yellow-300'}`}>${player.stack}</p>
                {player.currentBet > 0 && (
                    <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 bg-gray-900 text-yellow-300 px-2 py-1 rounded-full text-sm">
                        Bet: ${player.currentBet}
                    </div>
                )}
                 {isDealer && (
                    <div className="absolute -top-3 -right-3 w-6 h-6 bg-white text-gray-900 font-bold rounded-full flex items-center justify-center text-xs shadow-lg">
                        D
                    </div>
                )}
            </div>
            <div className="flex space-x-1 mt-2 h-20">
                {player.cards.map((card, index) => (
                    <CardComponent 
                        key={index} 
                        card={card} 
                        faceDown={!isHuman && !isWinner}
                    />
                ))}
            </div>
        </div>
    );
};
