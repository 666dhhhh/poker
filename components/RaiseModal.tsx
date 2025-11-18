import React, { useState, useEffect } from 'react';

interface RaiseModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (amount: number) => void;
    playerStack: number;
    minRaise: number;
    callAmount: number;
}

export const RaiseModal: React.FC<RaiseModalProps> = ({ isOpen, onClose, onConfirm, playerStack, minRaise, callAmount }) => {
    const [raiseAmount, setRaiseAmount] = useState(minRaise);

    useEffect(() => {
        if (isOpen) {
            setRaiseAmount(minRaise);
        }
    }, [isOpen, minRaise]);

    if (!isOpen) return null;
    
    const maxRaise = playerStack - callAmount;
    const totalBet = callAmount + raiseAmount;

    const handleConfirm = () => {
        if (raiseAmount >= minRaise && raiseAmount <= maxRaise) {
            onConfirm(raiseAmount);
        }
    };

    const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setRaiseAmount(parseInt(e.target.value));
    };
    
    const safeMinRaise = isNaN(minRaise) ? 0 : minRaise;
    const safeMaxRaise = isNaN(maxRaise) ? 0 : maxRaise;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50" aria-modal="true" role="dialog">
            <div className="bg-gray-800 text-white rounded-lg shadow-xl p-6 w-full max-w-md">
                <h2 className="text-2xl font-bold mb-4">Select Raise Amount</h2>
                
                <div className="space-y-4">
                    <div>
                        <label htmlFor="raise-amount" className="block text-sm font-medium text-gray-300">Raise Amount (on top of call of ${callAmount})</label>
                        <input
                            type="number"
                            id="raise-amount"
                            value={raiseAmount}
                            onChange={(e) => setRaiseAmount(parseInt(e.target.value) || safeMinRaise)}
                            min={safeMinRaise}
                            max={safeMaxRaise}
                            className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 mt-1 text-white"
                        />
                    </div>
                    {safeMaxRaise > safeMinRaise && (
                    <div>
                        <input
                            type="range"
                            min={safeMinRaise}
                            max={safeMaxRaise}
                            value={raiseAmount}
                            onChange={handleSliderChange}
                            className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                        />
                         <div className="flex justify-between text-xs text-gray-400 mt-1">
                            <span>${safeMinRaise} (Min)</span>
                            <span>${safeMaxRaise} (All-in)</span>
                        </div>
                    </div>
                    )}
                </div>

                <div className="mt-6 text-center">
                    <p className="text-lg">Total Bet: <span className="font-bold text-yellow-400">${totalBet}</span></p>
                    <p className="text-sm text-gray-400">Your Stack After Bet: ${playerStack - callAmount - raiseAmount}</p>
                </div>
                
                <div className="mt-6 flex justify-end space-x-4">
                    <button onClick={onClose} className="px-4 py-2 bg-gray-600 rounded-lg hover:bg-gray-500">Cancel</button>
                    <button 
                        onClick={handleConfirm} 
                        disabled={raiseAmount < safeMinRaise || raiseAmount > safeMaxRaise}
                        className="px-4 py-2 bg-green-700 rounded-lg hover:bg-green-600 disabled:bg-gray-500 disabled:cursor-not-allowed"
                    >
                        Confirm Raise
                    </button>
                </div>
            </div>
        </div>
    );
};
