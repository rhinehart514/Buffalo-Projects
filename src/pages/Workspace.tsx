import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useWorkspaceStore } from '../stores/workspaceStore';
import { BusinessModelCanvas } from '../components/BusinessModelCanvas';
import { AiChat } from '../components/AiChat';
import { EditModal } from '../components/EditModal';
import { WorkspaceHeader } from '../components/workspace/WorkspaceHeader';
import { ProjectJournal } from '../components/workspace/ProjectJournal';
import { PivotTimeline } from '../components/workspace/PivotTimeline';
import { CANVAS_BLOCKS } from '../constants';
import type { CanvasBlockId } from '../types/index';
import * as geminiService from '../services/geminiService';
import type { Chat } from '@google/genai';

export const Workspace: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { 
    workspace, 
    loading, 
    error, 
    loadWorkspace, 
    updateBMC, 
    updateProjectInfo,
    addChatMessage,
    createSnapshot 
  } = useWorkspaceStore();
  
  const [activeTab, setActiveTab] = useState<'canvas' | 'journal' | 'pivots'>('canvas');
  const [activeModalBlockId, setActiveModalBlockId] = useState<CanvasBlockId | null>(null);
  const [chatRef, setChatRef] = useState<Chat | null>(null);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState('');

  useEffect(() => {
    if (code) {
      loadWorkspace(code).then((success) => {
        if (!success) {
          navigate('/');
        }
      });
    }
  }, [code, loadWorkspace, navigate]);

  useEffect(() => {
    setChatRef(geminiService.createAiChat());
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl">Loading workspace...</div>
      </div>
    );
  }

  if (error || !workspace) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-xl text-red-600 mb-4">{error || 'Workspace not found'}</p>
          <button
            onClick={() => navigate('/')}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  const handleBlockClick = (blockId: CanvasBlockId) => {
    setActiveModalBlockId(blockId);
  };

  const handleModalSave = (content: string) => {
    if (activeModalBlockId) {
      updateBMC(activeModalBlockId, content);
      setActiveModalBlockId(null);
    }
  };

  const handleSendMessage = async (message: string) => {
    if (!chatRef) return;
    
    setIsSendingMessage(true);
    addChatMessage({ sender: 'user', text: message });

    const response = await geminiService.sendChatMessage(chatRef, message);
    addChatMessage({ sender: 'ai', text: response });
    setIsSendingMessage(false);
  };

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setAnalysisResult('');
    const result = await geminiService.analyzeCanvas(
      workspace.projectDescription,
      workspace.bmcData
    );
    setAnalysisResult(result);
    setIsAnalyzing(false);
  };

  const handleSaveSnapshot = () => {
    const description = prompt('Add a note about this version (optional):');
    createSnapshot(description || undefined);
  };

  const activeBlockData = CANVAS_BLOCKS.find(b => b.id === activeModalBlockId);

  return (
    <div className="min-h-screen bg-gray-50">
      <WorkspaceHeader 
        workspace={workspace}
        onSaveSnapshot={handleSaveSnapshot}
        onAnalyze={handleAnalyze}
        isAnalyzing={isAnalyzing}
      />
      
      <main className="p-4 max-w-screen-2xl mx-auto">
        {/* Tab Navigation */}
        <div className="mb-4 border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('canvas')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'canvas'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Business Model Canvas
            </button>
            <button
              onClick={() => setActiveTab('journal')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'journal'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Project Journal
            </button>
            <button
              onClick={() => setActiveTab('pivots')}
              className={`py-2 px-1 border-b-2 font-medium text-sm relative ${
                activeTab === 'pivots'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Pivot History
              {workspace.pivots.length > 0 && (
                <span className="ml-2 bg-red-100 text-red-600 text-xs px-2 py-1 rounded-full">
                  {workspace.pivots.length}
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Tab Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            {activeTab === 'canvas' && (
              <>
                {/* Project Description */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                  <h2 className="text-xl font-bold mb-2 text-gray-800">
                    Project Context
                  </h2>
                  <p className="text-sm text-gray-500 mb-4">
                    Describe your business idea to get better AI guidance
                  </p>
                  <textarea
                    value={workspace.projectDescription}
                    onChange={(e) => updateProjectInfo(workspace.projectName, e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    rows={4}
                    placeholder="e.g., A subscription service for artisanal coffee beans..."
                  />
                </div>
                
                {/* Business Model Canvas */}
                <BusinessModelCanvas 
                  canvasState={workspace.bmcData} 
                  onBlockClick={handleBlockClick} 
                />
              </>
            )}
            
            {activeTab === 'journal' && (
              <ProjectJournal workspace={workspace} />
            )}
            
            {activeTab === 'pivots' && (
              <PivotTimeline workspace={workspace} />
            )}
          </div>

          {/* Right Sidebar - AI Tools */}
          <div className="lg:col-span-1 flex flex-col space-y-4 h-[calc(100vh-200px)]">
            <div className="flex-1 min-h-0">
              <AiChat 
                messages={workspace.chatMessages} 
                onSendMessage={handleSendMessage} 
                isSending={isSendingMessage}
              />
            </div>
            
            {activeTab === 'canvas' && (
              <div className="flex-1 min-h-0 bg-white rounded-lg shadow-lg border border-gray-200 flex flex-col">
                <h3 className="text-xl font-bold p-4 border-b border-gray-200">
                  AI Analysis
                </h3>
                <div className="p-4 overflow-y-auto flex-grow">
                  {isAnalyzing && (
                    <div className="flex justify-center items-center h-full">
                      <p>Analyzing your canvas...</p>
                    </div>
                  )}
                  {analysisResult ? (
                    <div 
                      className="prose prose-sm max-w-none" 
                      dangerouslySetInnerHTML={{
                        __html: analysisResult.replace(/\n/g, '<br />')
                      }} 
                    />
                  ) : (
                    !isAnalyzing && (
                      <p className="text-gray-500">
                        Click "Analyze Canvas" to get AI-powered feedback on your business model.
                      </p>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Edit Modal */}
      {activeModalBlockId && activeBlockData && (
        <EditModal
          block={activeBlockData}
          initialContent={workspace.bmcData[activeModalBlockId]}
          onSave={handleModalSave}
          onClose={() => setActiveModalBlockId(null)}
        />
      )}
    </div>
  );
};