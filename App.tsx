import React, { useState, useEffect, useCallback } from 'react';
import { PokerTable } from './components/PokerTable';
import { ChatBot } from './components/ChatBot';
import { RaiseModal } from './components/RaiseModal';
import type { Player, GameState, Card as CardType, Action } from './types';
import { GameStage } from './types';
import { 
    createDeck, 
    shuffleDeck, 
    dealCards, 
    determineWinner, 
    getHandDescription 
} from './services/pokerService';
import { getAIAdvice } from './services/geminiService';

const INITIAL_STACK = 1000;
const SMALL_BLIND = 10;
const BIG_BLIND = 20;
const PLAYER_NAMES = ["You", "Vegas Vic", "River Rita", "Bluffing Bob"];

const App: React.FC = () => {
    const [gameState, setGameState] = useState<GameState | null>(null);
    const [messages, setMessages] = useState<{ author: string; text: string; }[]>([]);
    const [isAiThinking, setIsAiThinking] = useState(false);
    const [winnerInfo, setWinnerInfo] = useState<{ winners: Player[]; hand: string } | null>(null);
    const [isChatExpanded, setIsChatExpanded] = useState(false);
    const [isRaiseModalOpen, setIsRaiseModalOpen] = useState(false);

    const initializeGame = useCallback(() => {
        const players: Player[] = PLAYER_NAMES.map((name, index) => ({
            id: index,
            name,
            stack: INITIAL_STACK,
            cards: [],
            currentBet: 0,
            hasActed: false,
            isFolded: false,
            isAllIn: false,
        }));

        setGameState({
            players,
            deck: [],
            communityCards: [],
            pot: 0,
            stage: GameStage.PRE_DEAL,
            currentPlayerIndex: 0,
            dealerIndex: -1,
            smallBlindIndex: 0,
            bigBlindIndex: 1,
            lastBet: 0,
            turn: 0,
        });
        setWinnerInfo(null);
        setMessages([{ author: "system", text: "Welcome to Gemini Poker Pro! Click 'Start New Hand' to begin." }]);
    }, []);

    useEffect(() => {
        initializeGame();
    }, [initializeGame]);

    const startNewHand = useCallback(() => {
        setWinnerInfo(null);
        setMessages(m => [{ author: "system", text: "Starting new hand..." }]);
        
        setGameState(prev => {
            if (!prev) return null;

            const activePlayers = prev.players.filter(p => p.stack > 0);
            if (activePlayers.length < 2) {
                // Not enough players to continue
                 setMessages(m => [...m, { author: "system", text: "Game Over! You are the last one standing."}]);
                 return prev;
            }

            // Players who ran out of money are folded for the new hand
            const players = prev.players.map(p => ({
                ...p,
                cards: [],
                currentBet: 0,
                hasActed: false,
                isFolded: p.stack === 0,
                isAllIn: false,
            }));

            const dealerIndex = (prev.dealerIndex + 1) % players.length;
            
            const findNextActivePlayer = (startIndex: number) => {
                let index = startIndex;
                let guard = 0;
                do {
                    index = (index + 1) % players.length;
                    if(++guard > players.length) return startIndex;
                } while (players[index].isFolded);
                return index;
            };

            const smallBlindIndex = findNextActivePlayer(dealerIndex);
            const bigBlindIndex = findNextActivePlayer(smallBlindIndex);
            const playerAfterBigBlind = findNextActivePlayer(bigBlindIndex);


            const deck = shuffleDeck(createDeck());
            const { players: playersWithCards, deck: newDeck } = dealCards(players, deck);

            const placeBet = (playerIndex: number, amount: number): Player => {
                const player = playersWithCards[playerIndex];
                const betAmount = Math.min(amount, player.stack);
                player.stack -= betAmount;
                player.currentBet = betAmount;
                player.isAllIn = player.stack === 0;
                return player;
            };

            playersWithCards[smallBlindIndex] = placeBet(smallBlindIndex, SMALL_BLIND);
            playersWithCards[bigBlindIndex] = placeBet(bigBlindIndex, BIG_BLIND);

            const pot = playersWithCards[smallBlindIndex].currentBet + playersWithCards[bigBlindIndex].currentBet;

            return {
                ...prev,
                players: playersWithCards,
                deck: newDeck,
                communityCards: [],
                pot,
                stage: GameStage.PRE_FLOP,
                currentPlayerIndex: playerAfterBigBlind,
                dealerIndex,
                smallBlindIndex,
                bigBlindIndex,
                lastBet: BIG_BLIND,
                turn: 0,
            };
        });
    }, []);

    const handlePlayerAction = (action: Action, amount?: number) => {
        if (!gameState || gameState.players[gameState.currentPlayerIndex].id !== 0) return;

        setGameState(prev => {
            if (!prev) return null;
            
            const player = prev.players[prev.currentPlayerIndex];
            let newPot = prev.pot;
            let newLastBet = prev.lastBet;
            
            const updatedPlayer = { ...player };

            switch(action) {
                case 'fold':
                    updatedPlayer.isFolded = true;
                    setMessages(m => [...m, { author: "You", text: "Fold" }]);
                    break;
                case 'check':
                    updatedPlayer.hasActed = true;
                    setMessages(m => [...m, { author: "You", text: "Check" }]);
                    break;
                case 'call': {
                    const callAmount = Math.min(prev.lastBet - player.currentBet, player.stack);
                    updatedPlayer.stack -= callAmount;
                    updatedPlayer.currentBet += callAmount;
                    newPot += callAmount;
                    updatedPlayer.hasActed = true;
                    if(updatedPlayer.stack === 0) updatedPlayer.isAllIn = true;
                    setMessages(m => [...m, { author: "You", text: `Call ${callAmount}` }]);
                    break;
                }
                case 'raise': {
                    const raiseAmount = amount || 0;
                    const callAmount = prev.lastBet - player.currentBet;
                    const totalBetAmount = callAmount + raiseAmount;
                    
                    if (totalBetAmount > player.stack) return prev; // Not enough money

                    updatedPlayer.stack -= totalBetAmount;
                    updatedPlayer.currentBet += totalBetAmount;
                    newPot += totalBetAmount;
                    newLastBet = updatedPlayer.currentBet;
                    updatedPlayer.hasActed = true;
                    if(updatedPlayer.stack === 0) updatedPlayer.isAllIn = true;

                    // Reset hasActed for other players who are still in the hand
                    prev.players.forEach(p => { if (p.id !== player.id && !p.isFolded && !p.isAllIn) p.hasActed = false; });
                    setMessages(m => [...m, { author: "You", text: `Raise to ${newLastBet}` }]);
                    break;
                }
            }

            const newPlayers = [...prev.players];
            newPlayers[prev.currentPlayerIndex] = updatedPlayer;
            
            let nextPlayerIndex = prev.currentPlayerIndex;
            let guard = 0;
            do {
                 nextPlayerIndex = (nextPlayerIndex + 1) % newPlayers.length;
                 if (++guard > newPlayers.length) break; // Failsafe
            } while (newPlayers[nextPlayerIndex].isFolded || newPlayers[nextPlayerIndex].isAllIn);


            return {
                ...prev,
                players: newPlayers,
                pot: newPot,
                lastBet: newLastBet,
                currentPlayerIndex: nextPlayerIndex,
                turn: prev.turn + 1,
            };
        });
    };

    const handleAIAction = useCallback((player: Player) => {
         if (!gameState) return;

        const callAmount = gameState.lastBet - player.currentBet;
        const canCheck = callAmount <= 0;
        let action: Action;
        let amount = 0;

        // Simple AI logic
        const random = Math.random();
        if (canCheck) {
            action = random > 0.3 ? 'check' : 'raise';
            if (action === 'raise') amount = BIG_BLIND;
        } else {
            if (random < 0.5) action = 'fold';
            else if (random < 0.9) action = 'call';
            else {
                action = 'raise';
                amount = BIG_BLIND;
            }
        }
        
        // Simulate thinking time
        setTimeout(() => {
            setGameState(prev => {
                if (!prev) return null;
                const playerIndex = prev.players.findIndex(p => p.id === player.id);
                if (playerIndex === -1 || prev.currentPlayerIndex !== playerIndex) return prev;
                
                const updatedPlayer = { ...prev.players[playerIndex] };
                let newPot = prev.pot;
                let newLastBet = prev.lastBet;

                switch(action) {
                    case 'fold':
                        updatedPlayer.isFolded = true;
                        setMessages(m => [...m, { author: player.name, text: "Fold" }]);
                        break;
                    case 'check':
                         updatedPlayer.hasActed = true;
                         setMessages(m => [...m, { author: player.name, text: "Check" }]);
                         break;
                    case 'call': {
                        const effectiveCallAmount = Math.min(callAmount, updatedPlayer.stack);
                        updatedPlayer.stack -= effectiveCallAmount;
                        updatedPlayer.currentBet += effectiveCallAmount;
                        newPot += effectiveCallAmount;
                        updatedPlayer.hasActed = true;
                         if(updatedPlayer.stack === 0) updatedPlayer.isAllIn = true;
                         setMessages(m => [...m, { author: player.name, text: `Call ${effectiveCallAmount}` }]);
                         break;
                    }
                    case 'raise': {
                         const callAmountForRaise = prev.lastBet - updatedPlayer.currentBet;
                         const totalBetAmount = callAmountForRaise + amount;
                        if (totalBetAmount < updatedPlayer.stack) {
                            updatedPlayer.stack -= totalBetAmount;
                            updatedPlayer.currentBet += totalBetAmount;
                            newPot += totalBetAmount;
                            newLastBet = updatedPlayer.currentBet;
                            updatedPlayer.hasActed = true;
                             if(updatedPlayer.stack === 0) updatedPlayer.isAllIn = true;
                            // Reset hasActed for other players
                            prev.players.forEach(p => { if (p.id !== updatedPlayer.id && !p.isFolded && !p.isAllIn) p.hasActed = false; });
                            setMessages(m => [...m, { author: player.name, text: `Raise to ${newLastBet}` }]);
                        } else { // Not enough to raise, so call
                            const effectiveCallAmount = Math.min(callAmount, updatedPlayer.stack);
                            updatedPlayer.stack -= effectiveCallAmount;
                            updatedPlayer.currentBet += effectiveCallAmount;
                            newPot += effectiveCallAmount;
                            updatedPlayer.hasActed = true;
                             if(updatedPlayer.stack === 0) updatedPlayer.isAllIn = true;
                             setMessages(m => [...m, { author: player.name, text: `Call ${effectiveCallAmount}` }]);
                        }
                        break;
                    }
                }

                const newPlayers = [...prev.players];
                newPlayers[playerIndex] = updatedPlayer;
                
                let nextPlayerIndex = playerIndex;
                let guard = 0;
                do {
                    nextPlayerIndex = (nextPlayerIndex + 1) % newPlayers.length;
                    if (++guard > newPlayers.length) break; // Failsafe
                } while (newPlayers[nextPlayerIndex].isFolded || newPlayers[nextPlayerIndex].isAllIn);


                return {
                    ...prev,
                    players: newPlayers,
                    pot: newPot,
                    lastBet: newLastBet,
                    currentPlayerIndex: nextPlayerIndex,
                    turn: prev.turn + 1,
                };
            });
        }, 1000);
    }, [gameState]);


    const advanceGame = useCallback(() => {
        setGameState(prev => {
            if (!prev) return null;

            let newDeck = [...prev.deck];
            let newCommunityCards = [...prev.communityCards];
            let newStage = prev.stage;

            if (prev.stage === GameStage.PRE_FLOP) {
                newCommunityCards = newDeck.splice(0, 3);
                newStage = GameStage.FLOP;
            } else if (prev.stage === GameStage.FLOP) {
                newCommunityCards.push(newDeck.splice(0, 1)[0]);
                newStage = GameStage.TURN;
            } else if (prev.stage === GameStage.TURN) {
                newCommunityCards.push(newDeck.splice(0, 1)[0]);
                newStage = GameStage.RIVER;
            } else if (prev.stage === GameStage.RIVER) {
                newStage = GameStage.SHOWDOWN;
            }
            
            const players = prev.players.map(p => ({
                ...p,
                hasActed: p.isFolded || p.isAllIn,
                currentBet: 0
            }));

            let nextPlayerIndex = prev.dealerIndex;
            let guard = 0;
            do {
                nextPlayerIndex = (nextPlayerIndex + 1) % players.length;
                if (++guard > players.length) break;
            } while (players[nextPlayerIndex].isFolded || players[nextPlayerIndex].isAllIn);


            return {
                ...prev,
                stage: newStage,
                communityCards: newCommunityCards,
                deck: newDeck,
                players,
                currentPlayerIndex: nextPlayerIndex,
                lastBet: 0,
            };
        });
    }, []);

     const handleShowdown = useCallback(() => {
        if(!gameState) return;

        const activePlayers = gameState.players.filter(p => !p.isFolded);
        if (activePlayers.length === 0) {
             startNewHand();
             return;
        }

        const { winners, winningHandValue } = determineWinner(activePlayers, gameState.communityCards);
        const handDescription = getHandDescription(winningHandValue);
        
        setWinnerInfo({ winners, hand: handDescription });
        setMessages(m => [...m, { author: "system", text: `${winners.map(w => w.name).join(' & ')} win(s) the pot of ${gameState.pot} with ${handDescription}.` }]);
        
        setGameState(prev => {
            if (!prev) return null;
            const newPlayers = [...prev.players];
            const potShare = Math.floor(prev.pot / winners.length);
            winners.forEach(winner => {
                const winnerIndex = newPlayers.findIndex(p => p.id === winner.id);
                if (winnerIndex !== -1) {
                    newPlayers[winnerIndex].stack += potShare;
                }
            });
            return {
                ...prev,
                players: newPlayers,
            };
        });
    }, [gameState, startNewHand]);


    useEffect(() => {
        if (!gameState || winnerInfo) return;
        
        const { players, currentPlayerIndex, stage } = gameState;

        if (stage === GameStage.SHOWDOWN) {
            setTimeout(handleShowdown, 1000);
            return;
        }

        const nonFoldedPlayers = players.filter(p => !p.isFolded);
        if (nonFoldedPlayers.length <= 1 && stage !== GameStage.PRE_DEAL) {
             setTimeout(() => {
                if(nonFoldedPlayers.length > 0) {
                    const winner = nonFoldedPlayers[0];
                    setWinnerInfo({ winners: [winner], hand: "Last Player Standing" });
                    setMessages(m => [...m, { author: "system", text: `${winner.name} wins the pot of ${gameState.pot} as everyone else folded.` }]);
                    setGameState(prev => {
                        if (!prev) return null;
                        const newPlayers = [...prev.players];
                        const winnerIndex = newPlayers.findIndex(p => p.id === winner.id);
                        if(winnerIndex !== -1) {
                            newPlayers[winnerIndex].stack += prev.pot;
                        }
                        return { ...prev, players: newPlayers };
                    });
                } else {
                    // This can happen if two players go all in and one loses, then the next hand starts.
                    // Or a split pot where nobody really wins.
                    startNewHand();
                }
            }, 500);
            return;
        }

        const actingPlayers = players.filter(p => !p.isFolded && !p.isAllIn);
        if (actingPlayers.length === 0 && stage !== GameStage.PRE_DEAL) {
             advanceGame(); // All remaining players are all-in, advance to showdown
             return;
        }
        
        const roundOver = actingPlayers.length > 0 && actingPlayers.every(p => p.hasActed && p.currentBet === gameState.lastBet);
        
        if (roundOver) {
            advanceGame();
            return;
        }

        const currentPlayer = players[currentPlayerIndex];
        if (currentPlayer && currentPlayer.id !== 0 && !currentPlayer.hasActed && !currentPlayer.isFolded && !currentPlayer.isAllIn) {
            handleAIAction(currentPlayer);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [gameState?.turn, gameState?.stage, winnerInfo]);
    

    const handleGetAdvice = async () => {
        if (!gameState || !gameState.players[0] || gameState.players[0].isFolded) {
            setMessages(m => [...m, { author: "Gemini", text: "I can't give advice if you've folded!" }]);
            return;
        }
        
        setIsAiThinking(true);
        if(!isChatExpanded) setIsChatExpanded(true);
        setMessages(m => [...m, { author: "Gemini", text: "Analyzing..." }]);
        
        try {
            const adviceOptions = await getAIAdvice(gameState);
            const textAdvice = adviceOptions.map(advice => 
                `**${advice.title} (${advice.action})**: ${advice.reason} (Win Prob: ~${advice.winProbability.toFixed(1)}%)`
            ).join('\n');
            
            const tableHeader = `\n\n**Summary**\n| Action | Win Probability |\n|:---|:---|`;
            const tableBody = adviceOptions.map(opt => `| ${opt.action} | ${opt.winProbability.toFixed(1)}% |`).join('\n');
            const finalAdvice = `${textAdvice}${tableHeader}\n${tableBody}`;

            setMessages(m => [...m, { author: "Gemini", text: finalAdvice }]);
        } catch (error) {
            console.error(error);
            setMessages(m => [...m, { author: "Gemini", text: "Sorry, I couldn't connect to my strategic core. Please try again." }]);
        } finally {
            setIsAiThinking(false);
        }
    };

    if (!gameState) {
        return (
            <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
                Loading Casino...
            </div>
        );
    }
    
    const humanPlayer = gameState.players.find(p => p.id === 0);
    const callAmount = gameState.lastBet - (humanPlayer?.currentBet || 0);
    const canPlayerAct = gameState.currentPlayerIndex === 0 && !winnerInfo;

    return (
        <div className="w-full h-screen bg-cover bg-center" style={{backgroundImage: "url('https://picsum.photos/seed/casino/1920/1080')"}}>
            <div className="w-full h-full bg-black bg-opacity-50 flex flex-col items-center justify-center p-4 overflow-hidden">
                <PokerTable 
                    players={gameState.players} 
                    communityCards={gameState.communityCards}
                    pot={gameState.pot}
                    currentPlayerIndex={gameState.currentPlayerIndex}
                    dealerIndex={gameState.dealerIndex}
                    winnerInfo={winnerInfo}
                />
                <div className="absolute bottom-4 right-4 w-full max-w-sm">
                   <ChatBot 
                        messages={messages} 
                        onGetAdvice={handleGetAdvice} 
                        isAiThinking={isAiThinking}
                        isExpanded={isChatExpanded}
                        onToggle={() => setIsChatExpanded(prev => !prev)}
                    />
                </div>
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex space-x-4">
                    {winnerInfo ? (
                         <button
                            onClick={startNewHand}
                            className="px-8 py-4 bg-yellow-600 text-white font-bold text-lg rounded-lg shadow-lg hover:bg-yellow-500 transform hover:scale-105 transition-transform duration-200"
                        >
                            Start Next Hand
                        </button>
                    ) : gameState.stage === GameStage.PRE_DEAL ? (
                         <button
                            onClick={startNewHand}
                            className="px-8 py-4 bg-green-700 text-white font-bold text-lg rounded-lg shadow-lg hover:bg-green-600 transform hover:scale-105 transition-transform duration-200"
                        >
                            Start New Hand
                        </button>
                    ) : (
                        <>
                            <button
                                onClick={() => handlePlayerAction('fold')}
                                disabled={!canPlayerAct}
                                className="px-6 py-3 bg-red-800 text-white font-bold rounded-lg shadow-lg hover:bg-red-700 disabled:bg-gray-600 disabled:cursor-not-allowed transform hover:scale-105 transition-transform duration-200"
                            >
                                Fold
                            </button>
                            <button
                                onClick={() => handlePlayerAction('check')}
                                disabled={!canPlayerAct || callAmount > 0}
                                className="px-6 py-3 bg-gray-500 text-white font-bold rounded-lg shadow-lg hover:bg-gray-400 disabled:bg-gray-600 disabled:cursor-not-allowed transform hover:scale-105 transition-transform duration-200"
                            >
                                Check
                            </button>
                            <button
                                onClick={() => handlePlayerAction('call')}
                                disabled={!canPlayerAct || callAmount <= 0}
                                className="px-6 py-3 bg-blue-800 text-white font-bold rounded-lg shadow-lg hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed transform hover:scale-105 transition-transform duration-200"
                            >
                                Call {callAmount > 0 ? callAmount : ''}
                            </button>
                            <button
                                onClick={() => setIsRaiseModalOpen(true)}
                                disabled={!canPlayerAct}
                                className="px-6 py-3 bg-green-800 text-white font-bold rounded-lg shadow-lg hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed transform hover:scale-105 transition-transform duration-200"
                            >
                                Raise
                            </button>
                        </>
                    )}
                </div>
                 <RaiseModal
                    isOpen={isRaiseModalOpen}
                    onClose={() => setIsRaiseModalOpen(false)}
                    onConfirm={(amount) => {
                        handlePlayerAction('raise', amount);
                        setIsRaiseModalOpen(false);
                    }}
                    playerStack={humanPlayer?.stack || 0}
                    minRaise={BIG_BLIND}
                    callAmount={callAmount > 0 ? callAmount : 0}
                />
            </div>
        </div>
    );
};

export default App;
