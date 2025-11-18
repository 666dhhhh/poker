
import { GoogleGenAI, Type } from "@google/genai";
import type { GameState } from "../types";

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
    // This is a fallback for development. In a real environment, the key would be set.
    console.warn("API_KEY environment variable not set.");
}
const ai = new GoogleGenAI({ apiKey: API_KEY || " " });

const responseSchema = {
    type: Type.ARRAY,
    description: "A list of 2-3 strategic options for the current poker situation.",
    items: {
        type: Type.OBJECT,
        properties: {
            title: {
                type: Type.STRING,
                description: "A short, descriptive title for the strategy (e.g., 'Safe Play', 'Aggressive Bluff')."
            },
            action: {
                type: Type.STRING,
                description: "The poker action to take: CHECK, CALL, RAISE, or FOLD."
            },
            reason: {
                type: Type.STRING,
                description: "A very brief, one-sentence explanation for this action."
            },
            winProbability: {
                type: Type.NUMBER,
                description: "Estimated win probability as a percentage (0-100) if this action is taken."
            }
        },
        required: ["title", "action", "reason", "winProbability"]
    }
};

function formatGameStateForPrompt(gameState: GameState): string {
    const player = gameState.players[0];
    const opponents = gameState.players.slice(1);
    const callAmount = gameState.lastBet - player.currentBet;

    return `
        **My Poker Hand Analysis Request**

        **Game:** No-Limit Texas Hold'em

        **My Position:** Player 0 (You)
        - **My Cards:** ${player.cards.map(c => `${c.rank} of ${c.suit}`).join(', ')}
        - **My Stack:** ${player.stack}
        - **My Current Bet:** ${player.currentBet}

        **Table Information:**
        - **Community Cards:** ${gameState.communityCards.length > 0 ? gameState.communityCards.map(c => `${c.rank} of ${c.suit}`).join(', ') : "None yet (Pre-flop)"}
        - **Total Pot:** ${gameState.pot}
        - **Current Stage:** ${gameState.stage}
        - **Amount to Call:** ${callAmount > 0 ? callAmount : 0}
        - **Current Bet to Beat:** ${gameState.lastBet}
        - **Opponents Remaining:** ${opponents.filter(p => !p.isFolded).length}

        Please analyze this situation and provide your best strategic advice.
    `;
}

type Advice = {
    title: string;
    action: string;
    reason: string;
    winProbability: number;
};

export async function getAIAdvice(gameState: GameState): Promise<Advice[]> {
    const prompt = formatGameStateForPrompt(gameState);

    try {
        const response = await ai.models.generateContent({
            model: "gemini-flash-latest",
            contents: prompt,
            config: {
                systemInstruction: "You are a world-class Texas Hold'em poker expert AI. Your goal is to provide 2-3 distinct strategic options (e.g., a safe play, an aggressive play) to help the user win. For each option, provide a title, the action, a very brief reason, and the estimated win probability. Provide your response ONLY in the requested JSON format.",
                responseMimeType: "application/json",
                responseSchema,
                temperature: 0.6,
            },
        });

        const jsonString = response.text.trim();
        const parsedResponse = JSON.parse(jsonString);
        return parsedResponse;
    } catch (error) {
        console.error("Error fetching Gemini advice:", error);
        throw new Error("Failed to get advice from Gemini.");
    }
}
