
import React from 'react';
import type { Card as CardType } from '../types';

interface CardProps {
    card: CardType;
    faceDown?: boolean;
}

const suitSymbols: { [key in CardType['suit']]: { symbol: string; color: string } } = {
    Hearts: { symbol: '♥', color: 'text-red-500' },
    Diamonds: { symbol: '♦', color: 'text-red-500' },
    Clubs: { symbol: '♣', color: 'text-black' },
    Spades: { symbol: '♠', color: 'text-black' },
};

export const Card: React.FC<CardProps> = ({ card, faceDown = false }) => {
    if (faceDown) {
        return (
            <div className="w-16 h-24 bg-blue-800 rounded-lg shadow-md border-2 border-blue-900 flex items-center justify-center">
                <div className="w-12 h-12 rounded-full bg-blue-900 opacity-50"></div>
            </div>
        );
    }

    const { symbol, color } = suitSymbols[card.suit];

    return (
        <div className="w-16 h-24 bg-white rounded-lg shadow-md p-1 flex flex-col justify-between border-2 border-gray-300">
            <div className={`text-left ${color}`}>
                <p className="font-bold text-xl leading-none">{card.rank}</p>
                <p className="text-sm leading-none">{symbol}</p>
            </div>
            <div className={`text-center text-4xl ${color}`}>
                {symbol}
            </div>
            <div className={`text-right transform rotate-180 ${color}`}>
                 <p className="font-bold text-xl leading-none">{card.rank}</p>
                <p className="text-sm leading-none">{symbol}</p>
            </div>
        </div>
    );
};
