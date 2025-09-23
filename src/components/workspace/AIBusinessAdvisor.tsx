import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { CanvasState } from '../../types';
import FreeAIService from '../../services/aiService';
import { logger } from '../../utils/logger';

interface Message {
  id: string;
  type: 'user' | 'ai';
  content: string;
  timestamp: Date;
  context?: string;
}

interface AIBusinessAdvisorProps {
  bmcData: CanvasState;
  projectName?: string;
  onSuggestionApply?: (section: keyof CanvasState, suggestion: string) => void;
}

export const AIBusinessAdvisor: React.FC<AIBusinessAdvisorProps> = ({
  bmcData,
  projectName = 'Your Startup',
  onSuggestionApply: _onSuggestionApply
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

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
      valuePropositions: bmcData?.valuePropositions || '',
      customerSegments: bmcData?.customerSegments || '',
      revenueStreams: bmcData?.revenueStreams || '',
      channels: bmcData?.channels || '',
      customerRelationships: bmcData?.customerRelationships || '',
      keyResources: bmcData?.keyResources || '',
      keyActivities: bmcData?.keyActivities || '',
      keyPartners: bmcData?.keyPartners || '',
      costStructure: bmcData?.costStructure || ''
    }
  });

  // Get AI suggestion for a message
  const getAISuggestion = async (userMessage: string) => {
    try {
      const workspaceContext = createWorkspaceContext();
      const response = await FreeAIService.getBusinessAdvice(userMessage, workspaceContext);
      return response;
    } catch (error) {
      logger.error('AI suggestion error:', error);
      return `I&apos;m here to help with ${projectName}! Could you tell me more specifically what you&apos;d like advice on? I can help with customer validation, pricing strategies, MVP planning, or business model development.`;
    }
  };

  // Generate business insights using AI service
  const generateBusinessInsights = (bmcData: CanvasState): string[] => {
    const insights: string[] = [];

    // Early return if no bmcData
    if (!bmcData) {
      return ['Start by filling out your Business Model Canvas to receive personalized insights'];
    }

    // Use the AI service insights function
    const aiInsights = FreeAIService.generateBusinessInsights ?
      FreeAIService.generateBusinessInsights(bmcData) : [];

    // Fallback insights if AI service doesn&apos;t have the method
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

      return insights.length > 0 ? insights : ['Keep filling out your canvas to get personalized insights'];
    }

    return aiInsights;
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) {return;}

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: inputValue,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsTyping(true);

    // Get AI response
    const aiResponse = await getAISuggestion(inputValue);

    const aiMessage: Message = {
      id: (Date.now() + 1).toString(),
      type: 'ai',
      content: aiResponse,
      timestamp: new Date()
    };

    setIsTyping(false);
    setMessages(prev => [...prev, aiMessage]);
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
    <Card className="bg-gradient-to-br from-[#111111] to-[#0a0a0a] border-[#262626] flex flex-col h-[calc(100vh-8rem)] sticky top-20">
      {/* Header */}
      <div className="p-4 border-b border-[#262626]/50 bg-gradient-to-r from-[#111111]/80 to-[#1a1a1a]/60 backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-gradient-to-br from-[#0070f3] via-[#7c3aed] to-[#06b6d4] rounded-lg flex items-center justify-center shadow-lg">
              <span className="text-white text-xs font-bold">AI</span>
            </div>
            <div>
              <h3 className="text-white font-semibold text-sm">Business Coach</h3>
              <p className="text-[#a3a3a3] text-xs">Analyzing {projectName}</p>
            </div>
          </div>
          <Button
            onClick={() => setIsMinimized(!isMinimized)}
            variant="outline"
            size="sm"
            className="text-xs px-2 py-1"
          >
            {isMinimized ? '▼' : '▲'}
          </Button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center py-6">
                <div className="w-12 h-12 bg-gradient-to-br from-[#0070f3]/20 to-[#7c3aed]/20 rounded-xl flex items-center justify-center mx-auto mb-3">
                  <span className="text-xl">🧠</span>
                </div>
                <p className="text-[#a3a3a3] text-xs mb-4">
                  Analyzing your business model to provide personalized insights!
                </p>

                {/* Auto-generated insights */}
                <div className="space-y-2">
                  {generateBusinessInsights(bmcData).slice(0, 2).map((insight, index) => (
                    <div
                      key={index}
                      className="bg-[#1a1a1a] border border-[#333] rounded-lg p-3 text-left text-[#e5e5e5] text-xs"
                    >
                      {insight}
                    </div>
                  ))}
                </div>

                {/* Quick suggestions */}
                <div className="mt-4 space-y-2">
                  {quickSuggestions.slice(0, 2).map((suggestion, index) => (
                    <button
                      key={index}
                      onClick={() => handleQuickSuggestion(suggestion)}
                      className="w-full text-[#0070f3] text-xs px-3 py-2 bg-[#0070f3]/10 rounded-lg hover:bg-[#0070f3]/20 transition-colors border border-[#0070f3]/20"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <AnimatePresence>
              {messages.map((message) => (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[80%] rounded-lg p-3 ${
                    message.type === 'user'
                      ? 'bg-[#0070f3] text-white'
                      : 'bg-[#262626] text-[#e5e5e5]'
                  }`}>
                    <p className="text-xs leading-relaxed">{message.content}</p>
                    <p className="text-[10px] opacity-60 mt-1">
                      {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-[#262626] rounded-lg p-3 max-w-[80%]">
                  <div className="flex space-x-1 items-center">
                    <span className="text-[#a3a3a3] text-xs">Thinking</span>
                    <div className="flex space-x-1">
                      <motion.div
                        className="w-1.5 h-1.5 bg-[#0070f3] rounded-full"
                        animate={{ opacity: [0.5, 1, 0.5] }}
                        transition={{ duration: 1.5, repeat: Infinity }}
                      />
                      <motion.div
                        className="w-1.5 h-1.5 bg-[#7c3aed] rounded-full"
                        animate={{ opacity: [0.5, 1, 0.5] }}
                        transition={{ duration: 1.5, repeat: Infinity, delay: 0.2 }}
                      />
                      <motion.div
                        className="w-1.5 h-1.5 bg-[#06b6d4] rounded-full"
                        animate={{ opacity: [0.5, 1, 0.5] }}
                        transition={{ duration: 1.5, repeat: Infinity, delay: 0.4 }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-4 border-t border-[#262626]">
            <div className="flex space-x-2">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask about your business model..."
                className="flex-1 px-3 py-2 bg-[#1a1a1a] border border-[#333] rounded-lg text-white text-xs placeholder-[#737373] focus:outline-none focus:border-[#0070f3] transition-colors"
              />
              <Button
                onClick={handleSendMessage}
                disabled={!inputValue.trim()}
                variant="primary"
                size="sm"
                className="px-4"
              >
                Send
              </Button>
            </div>

            {/* Quick actions */}
            <div className="mt-2 flex flex-wrap gap-1">
              {quickSuggestions.map((suggestion, index) => (
                <button
                  key={index}
                  onClick={() => handleQuickSuggestion(suggestion)}
                  className="text-[10px] px-2 py-1 bg-[#262626] text-[#a3a3a3] rounded hover:bg-[#333] hover:text-white transition-colors"
                >
                  {suggestion.split(' ').slice(0, 3).join(' ')}...
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </Card>
  );
};

export default AIBusinessAdvisor;