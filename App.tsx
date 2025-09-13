import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { BusinessModelCanvas } from './components/BusinessModelCanvas';
import { EditModal } from './components/EditModal';
import { AiChat } from './components/AiChat';
import { CANVAS_BLOCKS, INITIAL_CANVAS_STATE } from './constants';
import type { CanvasState, CanvasBlockId, ChatMessage, SavedVersion } from './types';
import * as geminiService from './services/geminiService';
import * as storageService from './services/storageService';
import type { Chat } from '@google/genai';

function App() {
  const [projectDescription, setProjectDescription] = useState('');
  const [canvasState, setCanvasState] = useState<CanvasState>(INITIAL_CANVAS_STATE);
  const [activeModalBlockId, setActiveModalBlockId] = useState<CanvasBlockId | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { sender: 'ai', text: "Hello! I'm your AI Business Coach. How can I help you with your business idea today?" }
  ]);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const chatRef = useRef<Chat | null>(null);

  const [analysisResult, setAnalysisResult] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [savedVersions, setSavedVersions] = useState<SavedVersion[]>([]);
  const [selectedVersionId, setSelectedVersionId] = useState('');

  const refreshVersions = useCallback(() => {
    setSavedVersions(storageService.listSavedVersions());
  }, []);

  useEffect(() => {
    chatRef.current = geminiService.createAiChat();
    const versions = storageService.listSavedVersions();
    setSavedVersions(versions);
    // Load the most recent version on startup
    if (versions.length > 0) {
        const latestVersion = versions[0];
        setProjectDescription(latestVersion.data.projectDescription);
        setCanvasState(latestVersion.data.canvasState);
    }
  }, []);

  const handleBlockClick = (blockId: CanvasBlockId) => {
    setActiveModalBlockId(blockId);
  };

  const handleModalClose = () => {
    setActiveModalBlockId(null);
  };

  const handleModalSave = (content: string) => {
    if (activeModalBlockId) {
      setCanvasState((prev) => ({ ...prev, [activeModalBlockId]: content }));
    }
  };

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setAnalysisResult('');
    const result = await geminiService.analyzeCanvas(projectDescription, canvasState);
    setAnalysisResult(result);
    setIsAnalyzing(false);
  };

  const handleSendMessage = async (message: string) => {
    if (!chatRef.current) return;
    setIsSendingMessage(true);
    setChatMessages(prev => [...prev, { sender: 'user', text: message }]);

    const response = await geminiService.sendChatMessage(chatRef.current, message);
    setChatMessages(prev => [...prev, { sender: 'ai', text: response }]);
    setIsSendingMessage(false);
  };
  
  const handleSaveVersion = () => {
    const newVersion = storageService.saveCanvasVersion(projectDescription, canvasState);
    refreshVersions();
    // Select the newly saved version
    setSelectedVersionId(newVersion.id); 
  };

  const handleLoadVersion = () => {
    if (!selectedVersionId) return;
    const version = storageService.loadCanvasVersion(selectedVersionId);
    if (version) {
        setProjectDescription(version.data.projectDescription);
        setCanvasState(version.data.canvasState);
    }
  };

  const handleDeleteVersion = () => {
    if (!selectedVersionId) return;
    // Optional: add a confirmation dialog
    if (window.confirm("Are you sure you want to delete this version?")) {
        storageService.deleteCanvasVersion(selectedVersionId);
        refreshVersions();
        setSelectedVersionId(''); // Reset selection
    }
  };

  const handleSubmit = () => {
    const subject = `Business Model Canvas Submission: ${projectDescription || 'New Project'}`;
    let body = `Project Description:\n${projectDescription}\n\n---\n\nBusiness Model Canvas:\n\n`;

    CANVAS_BLOCKS.forEach(block => {
        body += `${block.title}:\n`;
        body += `${canvasState[block.id] || 'N/A'}\n\n`;
    });

    if(analysisResult){
      body += `\n---\n\nAI Analysis Result:\n\n${analysisResult}`;
    }

    const mailtoLink = `mailto:jwrhineh@buffalo.edu?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailtoLink;
  };
  
  const activeBlockData = CANVAS_BLOCKS.find(b => b.id === activeModalBlockId);

  return (
    <div className="min-h-screen bg-gray-50">
      <Header 
        onSave={handleSaveVersion}
        onLoad={handleLoadVersion}
        onDelete={handleDeleteVersion}
        onAnalyze={handleAnalyze}
        onSubmit={handleSubmit}
        savedVersions={savedVersions}
        isAnalyzing={isAnalyzing}
        selectedVersionId={selectedVersionId}
        onVersionSelect={setSelectedVersionId}
      />
      <main className="p-4 grid grid-cols-1 lg:grid-cols-3 gap-4 max-w-screen-2xl mx-auto">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <h2 className="text-xl font-bold mb-2 text-gray-800">Project Pre-Context / Startup Idea</h2>
            <p className="text-sm text-gray-500 mb-4">Provide a brief description of your business idea. This context will help the AI provide a more accurate analysis.</p>
            <textarea
              value={projectDescription}
              onChange={(e) => setProjectDescription(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-150 ease-in-out"
              rows={4}
              placeholder="e.g., A subscription service for artisanal coffee beans sourced directly from sustainable farms."
            />
          </div>
          <BusinessModelCanvas canvasState={canvasState} onBlockClick={handleBlockClick} />
        </div>
        
        {/* The calc height accounts for header height (approx 68px) and main padding (1rem * 2 = 32px) */}
        <div className="lg:col-span-1 flex flex-col space-y-4 h-[calc(100vh-100px)]">
           <div className="flex-1 min-h-0">
             <AiChat messages={chatMessages} onSendMessage={handleSendMessage} isSending={isSendingMessage}/>
           </div>
           <div className="flex-1 min-h-0 bg-white rounded-lg shadow-lg border border-gray-200 flex flex-col">
              <h3 className="text-xl font-bold p-4 border-b border-gray-200">AI Analysis</h3>
              <div className="p-4 overflow-y-auto flex-grow">
                {isAnalyzing && <div className="flex justify-center items-center h-full"><p>Analyzing your canvas...</p></div>}
                {analysisResult ? (
                    <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{__html: analysisResult.replace(/\n/g, '<br />')}} />
                ) : (
                    !isAnalyzing && <p className="text-gray-500">Click "Analyze Canvas" to get AI-powered feedback on your business model.</p>
                )}
              </div>
           </div>
        </div>

      </main>
      {activeModalBlockId && activeBlockData && (
        <EditModal
          block={activeBlockData}
          initialContent={canvasState[activeModalBlockId]}
          onSave={handleModalSave}
          onClose={handleModalClose}
        />
      )}
    </div>
  );
}

export default App;
