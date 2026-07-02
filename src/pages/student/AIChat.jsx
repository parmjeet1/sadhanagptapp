import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useOutletContext } from 'react-router-dom';
import BottomNavigation from '../../components/student/BottomNavigation';
import { getRequest } from '../../services/api';

// ✅ Outside component
// ✅ Direct Google Gemini 2.0 Flash Integration
const callAI = async (messages) => {
    const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
    // Using v1beta as it supports gemini-2.0-flash
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${API_KEY}`;

    // Map roles to Gemini format (user -> user, ai/assistant -> model)
    const contents = messages.map(m => ({
        role: m.role === 'model' || m.role === 'ai' || m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
    }));

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ contents })
    });

    if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error?.message || "AI request failed");
    }

    const data = await response.json();
    
    if (!data.candidates?.[0]?.content?.parts?.[0]?.text) {
        throw new Error("Empty response from AI");
    }

    return data.candidates[0].content.parts[0].text;
};

// ✅ Premium Markdown Renderer with Section Cards
const MarkdownMessage = ({ text }) => {
    const renderInline = (text) => {
        const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
        return parts.map((part, i) => {
            if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={i} className="font-bold text-tertiary">{part.slice(2, -2)}</strong>;
            }
            if (part.startsWith('*') && part.endsWith('*')) {
                return <em key={i} className="italic text-on-surface-variant">{part.slice(1, -1)}</em>;
            }
            return part;
        });
    };

    const renderLine = (line, idx) => {
        const cleanLine = line.trim();
        if (!cleanLine) return <div key={idx} className="h-2" />;

        // Primary Headers (##)
        if (line.startsWith('## ')) {
            const title = line.replace('## ', '');
            return (
                <div key={idx} className="mt-6 mb-3 flex items-center gap-3 text-primary">
                    <div className="w-1.5 h-6 rounded-full bg-primary-container" />
                    <h2 className="font-headline-md text-headline-md leading-tight">{title}</h2>
                </div>
            );
        }

        // Section Cards (detecting bold headers like **Strengths:**)
        if (cleanLine.startsWith('**') && cleanLine.endsWith(':**')) {
            const title = cleanLine.replace(/\*\*|:/g, '');
            const isStrength = title.toLowerCase().includes('strength');
            const isConflict = title.toLowerCase().includes('conflict') || title.toLowerCase().includes('improvement');

            return (
                <div key={idx} className={`mt-5 mb-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full border w-fit font-label-sm text-label-sm ${
                    isStrength ? 'bg-surface-container text-on-surface-variant border-outline-variant' :
                    isConflict ? 'bg-secondary-container text-on-secondary-fixed-variant border-secondary-fixed-dim' :
                    'bg-surface-container text-on-surface-variant border-outline-variant'
                }`}>
                    <span className="material-symbols-outlined fill text-[14px]">
                       {isStrength ? 'check_circle' : isConflict ? 'flare' : 'label'}
                    </span>
                    <span>{title}</span>
                </div>
            );
        }

        // Lists
        if (line.match(/^[\*\-]\s+/)) {
            const content = line.replace(/^[\*\-]\s+/, '');
            return (
                <div key={idx} className="flex items-start gap-3 my-2 pl-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-outline-variant mt-[10px] shrink-0" />
                    <p className="font-body-md text-body-md text-on-surface-variant">
                        {renderInline(content)}
                    </p>
                </div>
            );
        }

        // Numbered Lists
        if (line.match(/^\d+\.\s+/)) {
            const num = line.match(/^(\d+)\./)[1];
            const content = line.replace(/^\d+\.\s+/, '');
            return (
                <div key={idx} className="bg-surface-container-lowest border border-hairline rounded-2xl p-4 my-3 shadow-[0px_4px_15px_rgba(42,30,22,0.04)] flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full saffron-gradient text-white text-[12px] font-bold flex items-center justify-center shrink-0">
                        {num}
                    </span>
                    <p className="font-body-md text-body-md text-on-surface-variant pt-0.5">
                        {renderInline(content)}
                    </p>
                </div>
            );
        }

        return (
            <p key={idx} className="font-body-md text-body-md text-on-surface-variant my-1.5">
                {renderInline(line)}
            </p>
        );
    };

    return (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-700">
            {text.split('\n').map((line, idx) => renderLine(line, idx))}
        </div>
    );
};

const AIChat = () => {
    const navigate = useNavigate();
    const { userDetails } = useOutletContext();
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [analyticsData, setAnalyticsData] = useState(null);
    const chatEndRef = useRef(null);

    const scrollToBottom = () => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isTyping]);

    useEffect(() => {
        let isMounted = true;
        const initAnalysis = async () => {
            if (!userDetails?.user_id || analyticsData) return;
            
            // Initial greeting
            setMessages([{
                role: 'ai',
                text: `Hare Krishna, ${userDetails?.name || 'there'}! How may I help you today?`,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            }]);

            // Load data in background but keep loader OFF
            setIsTyping(false); 
            getRequest('/student-activities-analytics', { user_id: userDetails.user_id, filter: '7days' }, async (response) => {
                if (!isMounted) return;
                const rawData = response.data?.data || response.data;
                setAnalyticsData(rawData);
                setIsTyping(false); // Double check it stays off
            });
        };
        initAnalysis();
        return () => { isMounted = false; };
    }, [userDetails?.user_id]);

    const generateInitialAnalysis = async (data) => {
        setIsTyping(true);
        try {
            const prompt = `
                You are an advanced Behavioral & Spiritual AI Coach. 
                Analyze the following 7-day activity data for ${userDetails.name}:
                ${JSON.stringify(data || analyticsData)}

                Structure your response precisely:
                ## Behavioral and Spiritual Analysis:
                **Strengths:**
                * Bullet points...
                **Areas for Improvement/Conflict:**
                * Bullet points...

                ## Suggestion for a "Best Routine":
                Include structured timing and strategic core principles.
                
                Keep the tone professional, encouraging, and deeply insightful.
            `;

            const responseText = await callAI([{ role: 'user', content: prompt }]);

            setMessages(prev => [...prev, {
                role: 'ai',
                text: responseText,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            }]);
        } catch (err) {
            console.error("AI Analysis Error:", err);
            setMessages(prev => [...prev, { role: 'ai', text: `Analysis Error: ${err.message}`, time: 'Now' }]);
        } finally {
            setIsTyping(false);
        }
    };

    const handleSendMessage = async (e, directText = null) => {
        if (e) e.preventDefault();
        const messageText = directText || input;
        if (!messageText.trim() || isTyping) return;

        // Reset input immediately for better UX
        const userMsg = {
            role: 'user',
            text: messageText,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        
        setInput('');
        setMessages(prev => [...prev, userMsg]);

        // If user asks for an analysis
        if (messageText.toLowerCase().includes('analyze') || messageText.toLowerCase().includes('report')) {
            await generateInitialAnalysis(analyticsData);
            return;
        }

        setIsTyping(true);
        try {
            const systemContext = analyticsData
                ? `Context - Student's 7-day activity data: ${JSON.stringify(analyticsData)}\n\n`
                : '';

            const chatMessages = [
                ...messages.map(m => ({
                    role: m.role === 'ai' ? 'assistant' : 'user',
                    content: m.text
                })),
                { role: 'user', content: systemContext + messageText }
            ];

            const responseText = await callAI(chatMessages);

            setMessages(prev => [...prev, {
                role: 'ai',
                text: responseText,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            }]);
        } catch (err) {
            console.error("AI Chat Error:", err);
            setMessages(prev => [...prev, {
                role: 'ai',
                text: "I'm unable to process that right now. Let's try again.",
                time: 'Now'
            }]);
        } finally {
            setIsTyping(false);
        }
    };

    return (
        <div className="min-h-screen bg-background font-body-md pb-40 relative">
            {/* Atmospheric Glow */}
            <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[300px] h-[300px] bg-primary-container/10 blur-[100px] pointer-events-none -z-10"></div>
            <div className="fixed bottom-0 right-0 w-[400px] h-[400px] bg-secondary-container/5 blur-[120px] pointer-events-none -z-10"></div>

            <div className="w-full max-w-md mx-auto relative min-h-screen flex flex-col">

                {/* Header */}
                <header className="fixed top-0 left-0 right-0 z-50 bg-surface/80 backdrop-blur-md border-b border-hairline flex items-center justify-between px-gutter py-base max-w-md mx-auto">
                    <div className="flex items-center gap-4">
                        <button onClick={() => navigate(-1)} className="text-primary transition-opacity duration-200 hover:opacity-80 active:scale-90">
                            <span className="material-symbols-outlined">arrow_back</span>
                        </button>
                        <div className="flex flex-col">
                            <h1 className="font-headline-md text-headline-md text-primary leading-tight">{userDetails?.name || ""}</h1>
                            <div className="flex items-center gap-1.5">
                                <div className="w-2 h-2 rounded-full bg-primary-container animate-pulse"></div>
                                <span className="font-label-sm text-label-sm text-on-surface-variant">Reflecting…</span>
                            </div>
                        </div>
                    </div>
                    <button className="text-primary transition-opacity duration-200 hover:opacity-80">
                        <span className="material-symbols-outlined">settings</span>
                    </button>
                </header>

                {/* Chat Area */}
                <div className="flex-1 pt-28 px-container-padding space-y-8 overflow-y-auto pb-10 hide-scrollbar">
                    <AnimatePresence>
                        {messages.map((msg, idx) => (
                            <motion.div
                                key={idx}
                                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} items-start gap-3`}
                            >
                                {msg.role === 'ai' && (
                                    <div className="w-10 h-10 rounded-full saffron-gradient flex items-center justify-center text-white shrink-0 shadow-lg shadow-primary-container/20 mt-1">
                                        <span className="material-symbols-outlined fill text-[20px]">self_improvement</span>
                                    </div>
                                )}

                                <div className={`max-w-[85%] shadow-[0px_10px_30px_rgba(42,30,22,0.05)] ${
                                    msg.role === 'user'
                                        ? 'bg-primary-container text-white rounded-2xl rounded-tr-none px-5 py-4'
                                        : 'bg-surface-container-lowest border border-hairline rounded-2xl rounded-tl-none px-5 py-4'
                                }`}>
                                    {msg.role === 'user' ? (
                                        <p className="font-body-md text-body-md leading-relaxed text-white">{msg.text}</p>
                                    ) : (
                                        <MarkdownMessage text={msg.text} />
                                    )}
                                    <span className={`font-label-sm text-[10px] uppercase tracking-widest mt-3 block ${
                                        msg.role === 'user' ? 'text-white/60' : 'text-outline-variant'
                                    }`}>
                                        {msg.time}
                                    </span>
                                </div>
                            </motion.div>
                        ))}

                        {isTyping && (
                            <motion.div
                                key="typing-indicator"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                className="flex items-start gap-3"
                            >
                                <div className="w-10 h-10 rounded-full saffron-gradient flex items-center justify-center text-white shrink-0 shadow-lg shadow-primary-container/20 mt-1">
                                    <span className="material-symbols-outlined fill text-[20px]">self_improvement</span>
                                </div>
                                <div className="flex gap-1.5 items-center bg-surface-container-lowest border border-hairline px-4 py-3 rounded-full shadow-[0px_4px_15px_rgba(42,30,22,0.04)]">
                                    <div className="w-1.5 h-1.5 bg-primary-container rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                                    <div className="w-1.5 h-1.5 bg-primary-container rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                                    <div className="w-1.5 h-1.5 bg-primary-container rounded-full animate-bounce"></div>
                                </div>
                            </motion.div>
                        )}
                        <div ref={chatEndRef} />
                    </AnimatePresence>
                </div>

                {/* Suggestion Chips */}
                {!isTyping && (
                    <div className="px-container-padding mb-3 flex gap-2 overflow-x-auto hide-scrollbar">
                        {['Perform Weekly Analysis', 'Best routine?', 'How to improve?'].map(chip => (
                            <button
                                key={chip}
                                onClick={() => handleSendMessage(null, chip)}
                                className="px-4 py-2 bg-surface-container-lowest border border-hairline rounded-full font-label-sm text-label-sm text-tertiary whitespace-nowrap shadow-[0px_4px_15px_rgba(42,30,22,0.04)] hover:border-primary-container hover:text-primary transition-all"
                            >
                                {chip}
                            </button>
                        ))}
                    </div>
                )}

                {/* Input Bar */}
                <div className="bg-surface/90 backdrop-blur-md border-t border-hairline px-container-padding py-4 pb-28">
                    <form onSubmit={handleSendMessage} className="relative max-w-md mx-auto">
                        <input
                            type="text"
                            placeholder="Share your spiritual journey..."
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            className="w-full bg-surface-container-lowest border border-hairline focus:ring-1 focus:ring-primary-container rounded-full py-4 pl-6 pr-16 font-body-md text-body-md text-on-surface transition-all placeholder:text-outline-variant outline-none shadow-inner"
                        />
                        <button
                            type="submit"
                            disabled={!input.trim() || isTyping}
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-12 h-12 saffron-gradient text-white rounded-full flex items-center justify-center shadow-lg shadow-primary-container/30 active:scale-90 transition-all disabled:opacity-30"
                        >
                            <span className="material-symbols-outlined fill text-[20px]">send</span>
                        </button>
                    </form>
                    <div className="flex justify-center pt-3">
                        <p className="font-label-sm text-label-sm text-outline-variant italic">Guided by the eternal wisdom of the Vedas.</p>
                    </div>
                </div>

            </div>
            <BottomNavigation />
        </div>
    );
};

export default AIChat;
