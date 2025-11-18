
export type Suit = 'Hearts' | 'Diamonds' | 'Clubs' | 'Spades';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';

export interface Card {
    suit: Suit;
    rank: Rank;
    value: number;
}

export interface Player {
    id: number;
    name: string;
    stack: number;
    cards: Card[];
    currentBet: number;
    hasActed: boolean;
    isFolded: boolean;
    isAllIn: boolean;
}

export enum GameStage {
    PRE_DEAL = "PRE_DEAL",
    PRE_FLOP = "PRE_FLOP",
    FLOP = "FLOP",
    TURN = "TURN",
    RIVER = "RIVER",
    SHOWDOWN = "SHOWDOWN"
}

export interface GameState {
    players: Player[];
    deck: Card[];
    communityCards: Card[];
    pot: number;
    stage: GameStage;
    currentPlayerIndex: number;
    dealerIndex: number;
    smallBlindIndex: number;
    bigBlindIndex: number;
    lastBet: number;
    turn: number;
}

export type Action = 'fold' | 'check' | 'call' | 'raise';

export interface HandValue {
    rank: number;
    name: string;
    values: number[];
}
