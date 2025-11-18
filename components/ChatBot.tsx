
import React, { useRef, useEffect } from 'react';

interface ChatBotProps {
    messages: { author: string; text: string; }[];
    onGetAdvice: () => void;
    isAiThinking: boolean;
    isExpanded: boolean;
    onToggle: () => void;
}

const ChatMessage: React.FC<{ message: { author: string; text: string; } }> = ({ message }) => {
    const isGemini = message.author === 'Gemini';
    const isSystem = message.author === 'system';

    if (isSystem) {
        return (
            <div className="text-center my-2">
                <p className="text-xs text-gray-400 italic">{message.text}</p>
            </div>
        );
    }
    
    const formatText = (text: string) => {
        let html = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

        const tableRegex = /(\|.*\|(?:\r?\n|\r)?)+/g;
        html = html.replace(tableRegex, (match) => {
            const lines = match.trim().split(/\r?\n|\r/);
            const headerSeparatorIndex = lines.findIndex(line => /\|[:-\s|]+/.test(line) && line.includes('---'));
            
            if (headerSeparatorIndex === -1) return match;

            const headerLine = lines[headerSeparatorIndex - 1];
            const bodyLines = lines.slice(headerSeparatorIndex + 1);

            const createRow = (rowText: string, cellType: 'th' | 'td') => {
                const cells = rowText.split('|').map(s => s.trim()).slice(1, -1);
                return `<tr>${cells.map(cell => `<${cellType} class="border border-indigo-400 p-2">${cell}</${cellType}>`).join('')}</tr>`;
            };
            
            const thead = `<thead>${createRow(headerLine, 'th')}</thead>`;
            const tbody = `<tbody>${bodyLines.map(row => createRow(row, 'td')).join('')}</tbody>`;

            return `<table class="w-full my-2 text-left border-collapse bg-indigo-700">${thead}${tbody}</table>`;
        });
        
        html = html.replace(/\n/g, '<br />');

        // Prevent <br> inside tables, which can be created from the newline replacement
        html = html.replace(/<br \/>\s*<table/g, '<table');
        html = html.replace(/<\/table>\s*<br \/>/g, '</table>');
        
        return { __html: html };
    };


    return (
        <div className={`flex my-2 ${isGemini ? 'justify-start' : 'justify-end'}`}>
            <div className={`max-w-xs lg:max-w-sm px-4 py-2 rounded-xl ${isGemini ? 'bg-indigo-600 text-white rounded-bl-none' : 'bg-gray-600 text-white rounded-br-none'}`}>
                 <div className="whitespace-pre-wrap" dangerouslySetInnerHTML={formatText(message.text)} />
            </div>
        </div>
    );
};

export const ChatBot: React.FC<ChatBotProps> = ({ messages, onGetAdvice, isAiThinking, isExpanded, onToggle }) => {
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        if (isExpanded) {
            scrollToBottom();
        }
    }, [messages, isExpanded]);

    return (
        <div className={`bg-gray-900 bg-opacity-80 backdrop-blur-sm border border-gray-700 rounded-lg shadow-2xl flex flex-col transition-all duration-300 ease-in-out ${isExpanded ? 'h-[400px]' : 'h-16'}`}>
            <button
                onClick={onToggle}
                className="p-4 border-b border-gray-700 w-full text-left flex justify-between items-center hover:bg-gray-800 transition-colors"
                aria-expanded={isExpanded}
            >
                <h2 className="text-xl font-bold text-white">Gemini Poker AI</h2>
                 <svg className={`w-6 h-6 text-white transform transition-transform duration-300 ${isExpanded ? 'rotate-180' : 'rotate-0'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>
           
            <div className={`flex-1 flex-col overflow-hidden ${isExpanded ? 'flex' : 'hidden'}`}>
                <div className="flex-1 p-4 overflow-y-auto">
                    {messages.map((msg, index) => (
                        <ChatMessage key={index} message={msg} />
                    ))}
                    <div ref={messagesEndRef} />
                </div>
                <div className="p-4 border-t border-gray-700">
                    <button
                        onClick={onGetAdvice}
                        disabled={isAiThinking}
                        className="w-full bg-indigo-700 text-white font-bold py-3 px-4 rounded-lg hover:bg-indigo-600 disabled:bg-indigo-900 disabled:cursor-wait transition-colors duration-200 flex items-center justify-center"
                    >
                        {isAiThinking ? (
                            <>
                                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Analyzing...
                            </>
                        ) : (
                            'Get AI Advice'
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};
