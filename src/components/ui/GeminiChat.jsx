import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, Send, X, Bot, User, Loader2 } from 'lucide-react';
import { GoogleGenerativeAI } from '@google/generative-ai';
import '../../styles/GeminiChat.css';

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
if (!API_KEY) {
    console.warn("DEBUG: VITE_GEMINI_API_KEY est indéfini ! Vérifiez votre fichier .env");
} else {
    console.log("DEBUG: Clé API chargée. Format valide (commence par AIza) :", API_KEY.startsWith("AIza"));
}
const genAI = new GoogleGenerativeAI(API_KEY);

const GeminiChat = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([
        { role: 'assistant', content: 'Bonjour ! Je suis votre assistant médical IA. Je peux vous aider à comprendre les signes cliniques, les termes médicaux ou tout aspect de l\'examen clinique. Que souhaitez-vous savoir ?' }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSend = async () => {
        if (!input.trim() || isLoading) return;

        const userMessage = { role: 'user', content: input };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        if (!API_KEY) {
            console.error("Gemini API Key is missing. Please check your .env file and RESTART Vite.");
            setMessages(prev => [...prev, { role: 'assistant', content: "La clé API Gemini est manquante (VITE_GEMINI_API_KEY). Vérifiez votre fichier .env et REDÉMARREZ le serveur Vite." }]);
            setIsLoading(false);
            return;
        }

        try {
            const model = genAI.getGenerativeModel({
                model: "gemini-flash-latest",
                systemInstruction: "Tu es un assistant médical polyvalent, spécialisé dans l'explication des signes cliniques, des termes médicaux et des manœuvres d'examen. Ton but est d'aider les étudiants ou praticiens à mieux comprendre tout concept médical. Réponds de manière précise, pédagogique, concise et professionnelle en français.",
            });

            // If we only have the greeting and the user message, use a simple call for robustness
            let text = "";
            if (messages.length <= 2) {
                const result = await model.generateContent(input);
                const response = await result.response;
                text = response.text();
            } else {
                const history = messages
                    .slice(1)
                    .map(msg => ({
                        role: msg.role === 'assistant' ? 'model' : 'user',
                        parts: [{ text: msg.content }],
                    }));
                const chat = model.startChat({ history });
                const result = await chat.sendMessage(input);
                const response = await result.response;
                text = response.text();
            }

            setMessages(prev => [...prev, { role: 'assistant', content: text }]);
        } catch (error) {
            console.error("DETAILED Gemini Error:", error);
            let errorMessage = "Désolé, j'ai rencontré une erreur.";

            if (error.message?.includes("429")) {
                errorMessage = "Quota dépassé (attendez 1 minute).";
            } else if (error.message?.includes("fetch")) {
                errorMessage = "Erreur de connexion (clé API invalide ou réseau bloqué).";
            } else if (error.message) {
                errorMessage += ` (${error.message.substring(0, 40)}...)`;
            }

            setMessages(prev => [...prev, { role: 'assistant', content: errorMessage }]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="gemini-chat-container">
            {!isOpen && (
                <button
                    className="chat-toggle-btn"
                    onClick={() => setIsOpen(true)}
                    aria-label="Open Chat"
                >
                    <MessageSquare size={24} />
                </button>
            )}

            {isOpen && (
                <div className="chat-window">
                    <div className="chat-header">
                        <div className="header-info">
                            <Bot size={20} className="bot-icon" />
                            <h3>Assistant Neuro</h3>
                        </div>
                        <button onClick={() => setIsOpen(false)} className="close-btn">
                            <X size={20} />
                        </button>
                    </div>

                    <div className="chat-messages">
                        {messages.map((msg, index) => (
                            <div key={index} className={`message ${msg.role}`}>
                                <div className="message-icon">
                                    {msg.role === 'assistant' ? <Bot size={16} /> : <User size={16} />}
                                </div>
                                <div className="message-content">
                                    {msg.content}
                                </div>
                            </div>
                        ))}
                        {isLoading && (
                            <div className="message assistant loading">
                                <Loader2 size={16} className="animate-spin" />
                                <div className="message-content">En train de réfléchir...</div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    <div className="chat-input-area">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                            placeholder="Posez votre question..."
                            disabled={isLoading}
                        />
                        <button onClick={handleSend} disabled={isLoading || !input.trim()}>
                            <Send size={18} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default GeminiChat;
