import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useDragControls } from 'framer-motion';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { CanvasState } from '../../types';
import FreeAIService from '../../services/aiService';

interface Message {
  id: string;
  type: 'user' | 'ai';
  content: string;
  timestamp: Date;
  context?: string; // Which BMC section triggered this
}

interface AIBusinessAdvisorProps {
  bmcData: CanvasState;
  projectName?: string;
  onSuggestionApply?: (section: keyof CanvasState, suggestion: string) => void;
}

export const AIBusinessAdvisor: React.FC<AIBusinessAdvisorProps> = ({
  bmcData,
  projectName = 'Your Startup',
  onSuggestionApply
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  // Initial position: right side of screen, vertically centered
  const [position, setPosition] = useState({ x: window.innerWidth - 450, y: 100 });
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragControls = useDragControls();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Create workspace context for AI service
  const createWorkspaceContext = () => ({
    projectName: projectName || 'Your Startup',
    description: 'Student entrepreneurship project',
    bmcData: {
      valuePropositions: bmcData.valuePropositions || '',
      customerSegments: bmcData.customerSegments || '',
      revenueStreams: bmcData.revenueStreams || '',
      channels: bmcData.channels || '',
      keyResources: bmcData.keyResources || '',
      keyActivities: bmcData.keyActivities || '',
      keyPartners: bmcData.keyPartners || '',
      costStructure: bmcData.costStructure || '',
      customerRelationships: bmcData.customerRelationships || ''
    }
  });

  // Generate startup-specific suggestions using real AI service
  const generateContextualSuggestions = async (userMessage: string): Promise<string> => {
    try {
      const workspaceContext = createWorkspaceContext();
      const response = await FreeAIService.getBusinessAdvice(userMessage, workspaceContext);
      return response;
    } catch (error) {
      console.error('AI suggestion error:', error);
      return `I'm here to help with ${projectName}! Could you tell me more specifically what you'd like advice on? I can help with customer validation, pricing strategies, MVP planning, or business model development.`;
    }
  };

  // Generate business insights using AI service  
  const generateBusinessInsights = (bmcData: CanvasState): string[] => {
    const insights: string[] = [];
    
    // Use the AI service insights function
    const aiInsights = FreeAIService.generateBusinessInsights ? 
      FreeAIService.generateBusinessInsights(bmcData) : [];
    
    // Fallback insights if AI service doesn't have the method
    if (aiInsights.length === 0) {
      if (bmcData.valuePropositions && bmcData.valuePropositions.trim()) {
        if (bmcData.valuePropositions.toLowerCase().includes('ai') || 
            bmcData.valuePropositions.toLowerCase().includes('automation')) {
          insights.push('💡 Since you\'re building an AI solution, focus on explainable AI and clear ROI demonstrations');
        }
        if (bmcData.valuePropositions.toLowerCase().includes('students') ||
            bmcData.valuePropositions.toLowerCase().includes('education')) {
          insights.push('🎓 For student-focused products, consider seasonal patterns and campus partnerships');
        }
      }

      if (bmcData.customerSegments && bmcData.revenueStreams) {
        if (bmcData.customerSegments.toLowerCase().includes('students') &&
            !bmcData.revenueStreams.toLowerCase().includes('freemium')) {
          insights.push('💰 Student markets often work well with freemium models');
        }
      }
    }

    return aiInsights.length > 0 ? aiInsights : insights;
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: inputValue,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsTyping(true);

    // Simulate AI thinking time
    setTimeout(async () => {
      const aiResponse = await generateContextualSuggestions(userMessage.content);
      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'ai',
        content: aiResponse,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, aiMessage]);
      setIsTyping(false);
    }, 1500);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const quickSuggestions = [
    "How can I validate my value proposition?",
    "What pricing strategy should I use?",
    "How do I find my first customers?",
    "What should I focus on first?"
  ];

  const handleQuickSuggestion = (suggestion: string) => {
    setInputValue(suggestion);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  return (
    <motion.div
      drag
      dragControls={dragControls}
      dragMomentum={false}
      dragElastic={0.1}
      whileDrag={{ scale: 1.02 }}
      initial={{ opacity: 0, x: position.x, y: position.y }}
      animate={{ opacity: 1, x: position.x, y: position.y }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="fixed z-50 w-96 h-auto max-h-[80vh]"
      onDragEnd={(_, info) => {
        setPosition({ x: info.offset.x, y: info.offset.y });
      }}
    >
      <Card className="bg-gradient-to-br from-[#111111] to-[#0a0a0a] border-[#262626] hover:border-[#404040] transition-all duration-500 flex flex-col shadow-2xl">
        {/* Elegant Header with Glass Effect - Draggable Handle */}
        <motion.div 
          className="p-6 border-b border-[#262626]/50 bg-gradient-to-r from-[#111111]/80 to-[#1a1a1a]/60 backdrop-blur-sm cursor-move"
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          onPointerDown={(e) => dragControls.start(e)}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <motion.div 
                className="relative"
                whileHover={{ scale: 1.05 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
              >
                <div className="w-10 h-10 bg-gradient-to-br from-[#0070f3] via-[#7c3aed] to-[#06b6d4] rounded-xl flex items-center justify-center shadow-lg">
                  <motion.span 
                    className="text-white text-sm font-bold"
                    animate={{ 
                      textShadow: ['0 0 0px rgba(0,112,243,0.5)', '0 0 10px rgba(0,112,243,0.8)', '0 0 0px rgba(0,112,243,0.5)']
                    }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    AI
                  </motion.span>
                </div>
                <motion.div
                  className="absolute -top-1 -right-1 w-3 h-3 bg-[#00d924] rounded-full"
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
              </motion.div>
              <div>
                <motion.h3 
                  className="text-white font-semibold text-lg tracking-tight"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                >
                  Business Coach
                </motion.h3>
                <motion.p 
                  className="text-[#a3a3a3] text-sm bg-gradient-to-r from-[#a3a3a3] to-[#737373] bg-clip-text"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.4 }}
                >
                  Analyzing {projectName}
                </motion.p>
              </div>
            </div>
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Button
                onClick={() => setIsExpanded(!isExpanded)}
                variant="outline"
                className="text-xs px-3 py-2 bg-[#262626]/50 hover:bg-[#404040]/50 border-[#404040] hover:border-[#0070f3] transition-all duration-300"
              >
                <motion.span
                  animate={{ rotate: isExpanded ? 180 : 0 }}
                  transition={{ duration: 0.3 }}
                >
                  {isExpanded ? '⌃' : '⌄'}
                </motion.span>
              </Button>
            </motion.div>
          </div>
        </motion.div>

      {/* Enhanced Messages Area */}
      <motion.div 
        className={`overflow-y-auto p-6 space-y-6 ${isExpanded ? 'h-96' : 'h-64'}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5, duration: 0.4 }}
      >
        {messages.length === 0 && (
          <motion.div 
            className="text-center py-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.5 }}
          >
            <motion.div 
              className="w-16 h-16 bg-gradient-to-br from-[#0070f3]/20 to-[#7c3aed]/20 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-[#0070f3]/30"
              animate={{ 
                boxShadow: [
                  '0 0 20px rgba(0,112,243,0.3)',
                  '0 0 30px rgba(124,58,237,0.3)',
                  '0 0 20px rgba(0,112,243,0.3)'
                ]
              }}
              transition={{ duration: 3, repeat: Infinity }}
            >
              <motion.span 
                className="text-2xl"
                animate={{ rotate: [0, 5, -5, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
              >
                🧠
              </motion.span>
            </motion.div>
            <motion.p 
              className="text-[#a3a3a3] text-sm mb-6 leading-relaxed"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8 }}
            >
              Analyzing your business model to provide personalized insights!
            </motion.p>
            
            {/* Auto-generated insights with enhanced animations */}
            <div className="space-y-3">
              {generateBusinessInsights(bmcData).slice(0, 2).map((insight, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ 
                    delay: 0.9 + index * 0.2, 
                    duration: 0.5,
                    type: "spring",
                    stiffness: 200
                  }}
                  whileHover={{ 
                    scale: 1.02,
                    boxShadow: "0 10px 30px rgba(0,112,243,0.1)"
                  }}
                  className="bg-gradient-to-br from-[#1a1a1a] to-[#161616] border border-[#333] hover:border-[#0070f3]/50 rounded-xl p-4 text-left text-[#e5e5e5] text-sm cursor-default transition-all duration-300"
                >
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 1.1 + index * 0.2 }}
                  >
                    {insight}
                  </motion.div>
                </motion.div>
              ))}
            </div>

            {/* Enhanced quick suggestions */}
            <motion.div 
              className="mt-6 grid grid-cols-1 gap-3"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.3, duration: 0.4 }}
            >
              {quickSuggestions.slice(0, 2).map((suggestion, index) => (
                <motion.button
                  key={index}
                  onClick={() => handleQuickSuggestion(suggestion)}
                  className="group relative text-[#0070f3] text-sm px-4 py-3 bg-gradient-to-r from-[#0070f3]/10 to-[#7c3aed]/10 rounded-xl hover:from-[#0070f3]/20 hover:to-[#7c3aed]/20 transition-all duration-300 border border-[#0070f3]/20 hover:border-[#0070f3]/40"
                  whileHover={{ scale: 1.02, y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 1.4 + index * 0.1 }}
                >
                  <span className="relative z-10">{suggestion}</span>
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-[#0070f3]/0 to-[#7c3aed]/0 group-hover:from-[#0070f3]/5 group-hover:to-[#7c3aed]/5 rounded-xl transition-all duration-300"
                  />
                </motion.button>
              ))}
            </motion.div>
          </motion.div>
        )}

        <AnimatePresence>
          {messages.map((message, index) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              transition={{ 
                type: "spring", 
                stiffness: 300, 
                damping: 25,
                delay: index * 0.1 
              }}
              className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <motion.div 
                className={`max-w-[85%] rounded-2xl p-4 relative ${
                  message.type === 'user'
                    ? 'bg-gradient-to-br from-[#0070f3] to-[#0061d5] text-white shadow-lg'
                    : 'bg-gradient-to-br from-[#262626] to-[#1a1a1a] text-[#e5e5e5] border border-[#333] shadow-lg'
                }`}
                whileHover={{ 
                  scale: 1.02,
                  boxShadow: message.type === 'user' 
                    ? "0 10px 40px rgba(0,112,243,0.3)"
                    : "0 10px 40px rgba(38,38,38,0.3)"
                }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
              >
                {message.type === 'ai' && (
                  <motion.div
                    className="absolute -left-3 top-3 w-6 h-6 bg-gradient-to-br from-[#0070f3] to-[#7c3aed] rounded-full flex items-center justify-center text-xs font-bold text-white shadow-lg"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.3, type: "spring", stiffness: 300 }}
                  >
                    AI
                  </motion.div>
                )}
                <motion.p 
                  className="text-sm leading-relaxed"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.2 }}
                >
                  {message.content}
                </motion.p>
                <motion.p 
                  className="text-xs opacity-60 mt-2 text-right"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.4 }}
                >
                  {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </motion.p>
                
                {/* Subtle glow effect for AI messages */}
                {message.type === 'ai' && (
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-br from-[#0070f3]/5 to-[#7c3aed]/5 rounded-2xl -z-10"
                    animate={{ opacity: [0.3, 0.1, 0.3] }}
                    transition={{ duration: 3, repeat: Infinity }}
                  />
                )}
              </motion.div>
            </motion.div>
          ))}
        </AnimatePresence>

        {isTyping && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="flex justify-start"
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
          >
            <div className="bg-gradient-to-br from-[#262626] to-[#1a1a1a] border border-[#333] rounded-2xl p-4 max-w-[80%] relative">
              <div className="absolute -left-3 top-3 w-6 h-6 bg-gradient-to-br from-[#0070f3] to-[#7c3aed] rounded-full flex items-center justify-center text-xs font-bold text-white">
                AI
              </div>
              <div className="flex space-x-2 items-center">
                <span className="text-[#a3a3a3] text-sm">Thinking</span>
                <div className="flex space-x-1">
                  <motion.div 
                    className="w-2 h-2 bg-[#0070f3] rounded-full"
                    animate={{ 
                      scale: [1, 1.2, 1],
                      opacity: [0.5, 1, 0.5]
                    }}
                    transition={{ 
                      duration: 1.5, 
                      repeat: Infinity,
                      ease: "easeInOut"
                    }}
                  />
                  <motion.div 
                    className="w-2 h-2 bg-[#7c3aed] rounded-full"
                    animate={{ 
                      scale: [1, 1.2, 1],
                      opacity: [0.5, 1, 0.5]
                    }}
                    transition={{ 
                      duration: 1.5, 
                      repeat: Infinity,
                      delay: 0.3,
                      ease: "easeInOut"
                    }}
                  />
                  <motion.div 
                    className="w-2 h-2 bg-[#06b6d4] rounded-full"
                    animate={{ 
                      scale: [1, 1.2, 1],
                      opacity: [0.5, 1, 0.5]
                    }}
                    transition={{ 
                      duration: 1.5, 
                      repeat: Infinity,
                      delay: 0.6,
                      ease: "easeInOut"
                    }}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
        <div ref={messagesEndRef} />
      </motion.div>

      {/* Enhanced Input Area */}
      <motion.div 
        className="p-6 border-t border-[#262626]/50 bg-gradient-to-r from-[#111111]/50 to-[#1a1a1a]/30 backdrop-blur-sm"
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.7, duration: 0.4 }}
      >
        <div className="relative">
          <motion.div 
            className="flex space-x-3"
            whileHover={{ scale: 1.01 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
          >
            <div className="relative flex-1">
              <motion.input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask about your business model..."
                className="w-full bg-gradient-to-r from-[#262626] to-[#2a2a2a] border border-[#404040] hover:border-[#0070f3]/50 focus:border-[#0070f3] rounded-2xl px-4 py-3 pr-12 text-white text-sm placeholder-[#737373] focus:outline-none transition-all duration-300 shadow-lg"
                whileFocus={{ 
                  boxShadow: "0 0 20px rgba(0,112,243,0.3)",
                  scale: 1.01
                }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
              />
              
              {/* Input glow effect */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-[#0070f3]/5 to-[#7c3aed]/5 rounded-2xl -z-10 opacity-0"
                animate={{ opacity: inputValue.trim() ? 0.3 : 0 }}
                transition={{ duration: 0.3 }}
              />
              
              {/* Character indicator */}
              {inputValue.length > 0 && (
                <motion.div
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-xs text-[#737373]"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                >
                  {inputValue.length}
                </motion.div>
              )}
            </div>
            
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Button
                onClick={handleSendMessage}
                disabled={!inputValue.trim() || isTyping}
                className="bg-gradient-to-r from-[#0070f3] to-[#0061d5] hover:from-[#0061d5] hover:to-[#0052cc] disabled:from-[#262626] disabled:to-[#2a2a2a] px-6 py-3 text-sm rounded-2xl shadow-lg transition-all duration-300 border-0"
              >
                <motion.div
                  className="flex items-center space-x-2"
                  animate={{ 
                    x: isTyping ? [0, 2, 0] : 0 
                  }}
                  transition={{ 
                    duration: 0.5, 
                    repeat: isTyping ? Infinity : 0 
                  }}
                >
                  <span>Send</span>
                  <motion.svg 
                    className="w-4 h-4" 
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                    animate={{ 
                      rotate: isTyping ? 360 : 0 
                    }}
                    transition={{ 
                      duration: 1, 
                      repeat: isTyping ? Infinity : 0,
                      ease: "linear"
                    }}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </motion.svg>
                </motion.div>
              </Button>
            </motion.div>
          </motion.div>
        </div>
        
        {/* Enhanced quick suggestions when expanded */}
        <AnimatePresence>
          {isExpanded && messages.length === 0 && (
            <motion.div 
              className="grid grid-cols-2 gap-3 mt-4"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ delay: 0.3, duration: 0.4 }}
            >
              {quickSuggestions.slice(2).map((suggestion, index) => (
                <motion.button
                  key={index}
                  onClick={() => handleQuickSuggestion(suggestion)}
                  className="group relative text-[#0070f3] text-xs px-3 py-2 bg-gradient-to-r from-[#0070f3]/10 to-[#7c3aed]/10 rounded-xl hover:from-[#0070f3]/20 hover:to-[#7c3aed]/20 transition-all duration-300 border border-[#0070f3]/20 hover:border-[#0070f3]/40"
                  whileHover={{ scale: 1.02, y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  initial={{ opacity: 0, x: index % 2 === 0 ? -10 : 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + index * 0.1 }}
                >
                  <span className="relative z-10">{suggestion}</span>
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-[#0070f3]/0 to-[#7c3aed]/0 group-hover:from-[#0070f3]/5 group-hover:to-[#7c3aed]/5 rounded-xl transition-all duration-300"
                  />
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      </Card>
    </motion.div>
  );
};

export default AIBusinessAdvisor;