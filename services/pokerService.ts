
// FIX: Imported the 'Rank' type to resolve 'Cannot find name' errors.
import type { Card, Player, HandValue, Rank } from '../types';
import { SUITS, RANKS, RANK_VALUES, HAND_RANKS } from '../constants';

export const createDeck = (): Card[] => {
    const deck: Card[] = [];
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            deck.push({ suit, rank, value: RANK_VALUES[rank] });
        }
    }
    return deck;
};

export const shuffleDeck = (deck: Card[]): Card[] => {
    const shuffled = [...deck];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
};

export const dealCards = (players: Player[], deck: Card[]): { players: Player[], deck: Card[] } => {
    const newDeck = [...deck];
    const newPlayers = players.map(p => ({...p, cards: []}));
    for (let i = 0; i < 2; i++) {
        for (const player of newPlayers) {
            if (!player.isFolded) {
                const card = newDeck.pop();
                if (card) {
                    player.cards.push(card);
                }
            }
        }
    }
    return { players: newPlayers, deck: newDeck };
};

const getCombinations = <T,>(arr: T[], size: number): T[][] => {
    const result: T[][] = [];
    const recurse = (current: T[], start: number) => {
        if (current.length === size) {
            result.push(current);
            return;
        }
        if (start === arr.length) return;
        for (let i = start; i < arr.length; i++) {
            recurse([...current, arr[i]], i + 1);
        }
    };
    recurse([], 0);
    return result;
};

export const evaluateHand = (hand: Card[]): HandValue => {
    const sortedHand = [...hand].sort((a, b) => b.value - a.value);
    const values = sortedHand.map(c => c.value);
    const suits = sortedHand.map(c => c.suit);
    
    const isFlush = suits.every(s => s === suits[0]);
    const isStraight = values.every((v, i) => i === 0 || v === values[i-1] - 1);
    
    // Ace-low straight check
    const isAceLowStraight = JSON.stringify(values) === JSON.stringify([14, 5, 4, 3, 2]);
    if (isAceLowStraight) {
         return { rank: HAND_RANKS.STRAIGHT, name: "Straight", values: [5, 4, 3, 2, 1] };
    }

    if (isStraight && isFlush) {
        if (values[0] === 14) return { rank: HAND_RANKS.ROYAL_FLUSH, name: "Royal Flush", values };
        return { rank: HAND_RANKS.STRAIGHT_FLUSH, name: "Straight Flush", values };
    }

    const valueCounts: { [key: number]: number } = values.reduce((acc, v) => ({ ...acc, [v]: (acc[v] || 0) + 1 }), {} as any);
    const counts = Object.values(valueCounts).sort((a, b) => b - a);
    const pairValues = Object.entries(valueCounts)
        .filter(([, count]) => count > 0)
        .sort(([, aCount], [, bCount]) => bCount - aCount)
        .map(([value]) => parseInt(value));

    if (counts[0] === 4) return { rank: HAND_RANKS.FOUR_OF_A_KIND, name: "Four of a Kind", values: pairValues };
    if (counts[0] === 3 && counts[1] === 2) return { rank: HAND_RANKS.FULL_HOUSE, name: "Full House", values: pairValues };
    if (isFlush) return { rank: HAND_RANKS.FLUSH, name: "Flush", values };
    if (isStraight) return { rank: HAND_RANKS.STRAIGHT, name: "Straight", values };
    if (counts[0] === 3) return { rank: HAND_RANKS.THREE_OF_A_KIND, name: "Three of a Kind", values: pairValues };
    if (counts[0] === 2 && counts[1] === 2) return { rank: HAND_RANKS.TWO_PAIR, name: "Two Pair", values: pairValues };
    if (counts[0] === 2) return { rank: HAND_RANKS.ONE_PAIR, name: "One Pair", values: pairValues };
    
    return { rank: HAND_RANKS.HIGH_CARD, name: "High Card", values };
};

const compareHands = (handA: HandValue, handB: HandValue): number => {
    if (handA.rank !== handB.rank) return handB.rank - handA.rank;
    for (let i = 0; i < handA.values.length; i++) {
        if (handA.values[i] !== handB.values[i]) return handB.values[i] - handA.values[i];
    }
    return 0;
};

export const determineWinner = (players: Player[], communityCards: Card[]): { winners: Player[], winningHandValue: HandValue } => {
    if (players.length === 0) return { winners: [], winningHandValue: { rank: -1, name: '', values: [] } };
    if (players.length === 1) return { winners: [players[0]], winningHandValue: evaluateHand(getCombinations([...players[0].cards, ...communityCards], 5)[0]) };

    let bestHands: { player: Player, handValue: HandValue }[] = [];

    for (const player of players) {
        const allCards = [...player.cards, ...communityCards];
        const possibleHands = getCombinations(allCards, 5);
        let bestHandForPlayer: HandValue | null = null;
        for (const hand of possibleHands) {
            const evaluated = evaluateHand(hand);
            if (!bestHandForPlayer || compareHands(bestHandForPlayer, evaluated) < 0) {
                bestHandForPlayer = evaluated;
            }
        }
        if(bestHandForPlayer) {
            bestHands.push({ player, handValue: bestHandForPlayer });
        }
    }

    bestHands.sort((a, b) => compareHands(a.handValue, b.handValue));
    
    const winningHandValue = bestHands[0].handValue;
    const winners = bestHands.filter(h => compareHands(h.handValue, winningHandValue) === 0).map(h => h.player);

    return { winners, winningHandValue };
};

export const getHandDescription = (handValue: HandValue): string => {
    const rankToName = (rankValue: number): Rank => {
        const rankEntry = Object.entries(RANK_VALUES).find(([, value]) => value === rankValue);
        return rankEntry ? rankEntry[0] as Rank : '2';
    }

    const names = handValue.values.map(rankToName);
    
    switch (handValue.rank) {
        case HAND_RANKS.ROYAL_FLUSH:
        case HAND_RANKS.STRAIGHT_FLUSH:
        case HAND_RANKS.FLUSH:
            return `${handValue.name}, ${names[0]} high`;
        case HAND_RANKS.STRAIGHT:
             return `${handValue.name}, ${names[0] === '5' && names[1] === '4' ? '5' : names[0]} high`;
        case HAND_RANKS.FOUR_OF_A_KIND:
            return `Four of a Kind, ${names[0]}s`;
        case HAND_RANKS.FULL_HOUSE:
            return `Full House, ${names[0]}s full of ${names[1]}s`;
        case HAND_RANKS.THREE_OF_A_KIND:
            return `Three of a Kind, ${names[0]}s`;
        case HAND_RANKS.TWO_PAIR:
            return `Two Pair, ${names[0]}s and ${names[1]}s`;
        case HAND_RANKS.ONE_PAIR:
            return `One Pair of ${names[0]}s`;
        default:
            return `${handValue.name}, ${names[0]} high`;
    }
};
