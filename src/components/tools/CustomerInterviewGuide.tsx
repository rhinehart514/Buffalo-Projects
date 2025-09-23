import { useState } from 'react';
import { motion } from 'framer-motion';
import { Workspace } from '../../types';
import { Button } from '../ui/Button';

interface InterviewQuestion {
  id: string;
  category: 'intro' | 'problem' | 'solution' | 'validation' | 'wrap-up';
  question: string;
  purpose: string;
  followUps: string[];
  tips: string[];
}

interface InterviewSession {
  id: string;
  intervieweeName: string;
  date: string;
  duration: number;
  segment: string;
  responses: { [questionId: string]: string };
  insights: string[];
  actionItems: string[];
  rating: number; // 1-5 validation score
}

interface CustomerInterviewGuideProps {
  projectCode: string;
  interviews: InterviewSession[];
  onSaveInterview: (interview: InterviewSession) => void;
  workspaceContext?: Workspace;
  className?: string;
}

const interviewQuestions: InterviewQuestion[] = [
  // Intro Questions
  {
    id: 'intro-background',
    category: 'intro',
    question: "Tell me a bit about yourself and what you do.",
    purpose: "Get them comfortable talking and understand their context",
    followUps: ["What&apos;s a typical day like for you?", "How long have you been doing this?"],
    tips: ["Keep it conversational", "Listen for context clues about their lifestyle/work"]
  },
  {
    id: 'intro-role',
    category: 'intro',
    question: "What&apos;s your role in [relevant area]? How do you typically handle [related tasks]?",
    purpose: "Understand their current process and involvement level",
    followUps: ["Who else is involved in this process?", "How often do you deal with this?"],
    tips: ["Adapt based on your target customer segment", "Look for decision-making authority"]
  },

  // Problem Discovery
  {
    id: 'problem-current',
    category: 'problem',
    question: "Walk me through the last time you had to [relevant situation]. What was that experience like?",
    purpose: "Get specific examples of the problem in action",
    followUps: ["What was the most frustrating part?", "How long did it take?", "What would have made it easier?"],
    tips: ["Ask for specific stories, not general opinions", "Probe for emotional responses"]
  },
  {
    id: 'problem-frequency',
    category: 'problem',
    question: "How often does this situation come up for you?",
    purpose: "Understand problem frequency and urgency",
    followUps: ["Is it seasonal or constant?", "Has this gotten worse or better over time?"],
    tips: ["Frequent problems = bigger opportunity", "Look for growing pain points"]
  },
  {
    id: 'problem-impact',
    category: 'problem',
    question: "What happens when you can&apos;t solve this well? What are the consequences?",
    purpose: "Quantify the cost of the problem",
    followUps: ["How much time/money does this cost you?", "How does it affect others?"],
    tips: ["Money and time are key metrics", "Emotional cost matters too"]
  },
  {
    id: 'problem-solutions',
    category: 'problem',
    question: "What have you tried to solve this? What&apos;s working and what isn&apos;t?",
    purpose: "Understand current alternatives and their limitations",
    followUps: ["What do you like about your current solution?", "Where does it fall short?"],
    tips: ["Don&apos;t dismiss existing solutions", "Look for switching costs"]
  },

  // Solution Validation
  {
    id: 'solution-ideal',
    category: 'solution',
    question: "If you had a magic wand, how would you solve this perfectly?",
    purpose: "Understand their ideal solution without constraints",
    followUps: ["What would that look like day-to-day?", "Who else would this help?"],
    tips: ["Listen for features they mention", "Note what they DON&apos;T mention"]
  },
  {
    id: 'solution-priorities',
    category: 'solution',
    question: "If a solution could only do three things really well, what would those be?",
    purpose: "Identify must-have vs nice-to-have features",
    followUps: ["Why is [feature] most important?", "What would be deal-breakers?"],
    tips: ["Force prioritization", "Look for unanimous priorities across interviews"]
  },
  {
    id: 'solution-adopt',
    category: 'solution',
    question: "What would need to be true for you to try a new solution for this?",
    purpose: "Understand adoption barriers and requirements",
    followUps: ["What concerns would you have?", "Who else would need to approve this?"],
    tips: ["Uncover switching costs", "Identify decision criteria"]
  },

  // Validation
  {
    id: 'validation-payment',
    category: 'validation',
    question: "How much would solving this problem be worth to you?",
    purpose: "Test willingness to pay and validate problem severity",
    followUps: ["How do you currently budget for this?", "Compared to other priorities, where does this rank?"],
    tips: ["Don&apos;t ask &apos;would you pay $X&apos;", "Let them suggest value first"]
  },
  {
    id: 'validation-referral',
    category: 'validation',
    question: "Who else do you know that has this same problem?",
    purpose: "Validate market size and get potential referrals",
    followUps: ["Would you be willing to introduce me?", "Do they handle it differently?"],
    tips: ["Build your interview pipeline", "Validate that this is a common problem"]
  },

  // Wrap-up
  {
    id: 'wrap-questions',
    category: 'wrap-up',
    question: "What questions do you have for me?",
    purpose: "Give them a chance to engage and learn about their interests",
    followUps: ["What would you like to know about our approach?"],
    tips: ["Their questions reveal priorities", "Be honest about your stage"]
  },
  {
    id: 'wrap-follow-up',
    category: 'wrap-up',
    question: "Would you be interested in hearing how this develops?",
    purpose: "Gauge ongoing interest and build your early user list",
    followUps: ["What&apos;s the best way to keep in touch?", "Would you be open to testing early versions?"],
    tips: ["Don&apos;t oversell", "Respect their time and interest level"]
  }
];

const CustomerInterviewGuide = ({
  projectCode: _projectCode,
  interviews,
  onSaveInterview,
  className = ''
}: CustomerInterviewGuideProps) => {
  const [activeInterview, setActiveInterview] = useState<InterviewSession | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [showTemplates, setShowTemplates] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [interviewMode, setInterviewMode] = useState(false);
  const [responses, setResponses] = useState<{ [questionId: string]: string }>({});
  const [insights, setInsights] = useState<string[]>([]);
  const [newInsight, setNewInsight] = useState('');

  const categories = [
    { id: 'all', label: 'All Questions', color: '#0070f3' },
    { id: 'intro', label: 'Introduction', color: '#10b981' },
    { id: 'problem', label: 'Problem Discovery', color: '#ef4444' },
    { id: 'solution', label: 'Solution Validation', color: '#8b5cf6' },
    { id: 'validation', label: 'Business Validation', color: '#f59e0b' },
    { id: 'wrap-up', label: 'Wrap-up', color: '#06b6d4' }
  ];

  const filteredQuestions = selectedCategory === 'all' 
    ? interviewQuestions 
    : interviewQuestions.filter(q => q.category === selectedCategory);

  const startNewInterview = () => {
    const newInterview: InterviewSession = {
      id: `interview_${Date.now()}`,
      intervieweeName: '',
      date: new Date().toISOString(),
      duration: 30,
      segment: '',
      responses: {},
      insights: [],
      actionItems: [],
      rating: 3
    };
    setActiveInterview(newInterview);
    setInterviewMode(true);
    setCurrentQuestionIndex(0);
    setResponses({});
    setInsights([]);
  };

  const saveCurrentInterview = () => {
    if (!activeInterview) {return;}

    const updatedInterview = {
      ...activeInterview,
      responses,
      insights,
      date: new Date().toISOString()
    };
    
    onSaveInterview(updatedInterview);
    setActiveInterview(null);
    setInterviewMode(false);
    setResponses({});
    setInsights([]);
  };

  const addInsight = () => {
    if (newInsight.trim()) {
      setInsights(prev => [...prev, newInsight.trim()]);
      setNewInsight('');
    }
  };

  const getInterviewStats = () => {
    const safeInterviews = interviews || [];
    const totalInterviews = safeInterviews.length;
    const avgRating = safeInterviews.length > 0
      ? safeInterviews.reduce((sum, i) => sum + i.rating, 0) / safeInterviews.length
      : 0;
    const segments = [...new Set(safeInterviews.map(i => i.segment).filter(Boolean))];

    return { totalInterviews, avgRating, segments };
  };

  const stats = getInterviewStats();

  return (
    <div className={`relative ${className}`}>
      {/* Header */}
      <motion.div 
        className="flex items-center justify-between mb-6"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Customer Interview Guide</h1>
          <div className="flex items-center space-x-4 text-sm text-[#a3a3a3]">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-[#0070f3] rounded-full"></div>
              <span>{stats.totalInterviews} interviews</span>
            </div>
            <div className="w-1 h-4 bg-[#262626] rounded-full"></div>
            <div>Avg. validation: {stats.avgRating.toFixed(1)}/5</div>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <motion.button
            onClick={() => setShowTemplates(!showTemplates)}
            className="p-2 text-[#737373] hover:text-white hover:bg-[#262626] rounded-lg transition-colors"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </motion.button>

          <Button
            variant="primary"
            onClick={startNewInterview}
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Interview
          </Button>
        </div>
      </motion.div>

      {/* Statistics Dashboard */}
      {!interviewMode && interviews && interviews.length > 0 && (
        <motion.div 
          className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="bg-[#111111] border border-[#262626] rounded-lg p-4">
            <div className="text-2xl font-bold text-white">{stats.totalInterviews}</div>
            <div className="text-sm text-[#a3a3a3]">Total Interviews</div>
          </div>
          <div className="bg-[#111111] border border-[#262626] rounded-lg p-4">
            <div className="text-2xl font-bold text-[#10b981]">{stats.avgRating.toFixed(1)}/5</div>
            <div className="text-sm text-[#a3a3a3]">Avg. Problem Severity</div>
          </div>
          <div className="bg-[#111111] border border-[#262626] rounded-lg p-4">
            <div className="text-2xl font-bold text-[#0070f3]">{stats.segments.length}</div>
            <div className="text-sm text-[#a3a3a3]">Customer Segments</div>
          </div>
        </motion.div>
      )}

      {/* Interview Mode */}
      {interviewMode && activeInterview && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-6"
        >
          {/* Interview Setup */}
          <div className="bg-[#111111] border border-[#262626] rounded-lg p-6">
            <h3 className="text-lg font-semibold text-white mb-4">Interview Setup</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm text-[#a3a3a3] mb-2">Interviewee Name</label>
                <input
                  type="text"
                  value={activeInterview.intervieweeName}
                  onChange={(e) => setActiveInterview(prev => prev ? {...prev, intervieweeName: e.target.value} : null)}
                  className="w-full px-3 py-2 bg-[#262626] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none"
                  placeholder="John Doe"
                />
              </div>
              <div>
                <label className="block text-sm text-[#a3a3a3] mb-2">Customer Segment</label>
                <input
                  type="text"
                  value={activeInterview.segment}
                  onChange={(e) => setActiveInterview(prev => prev ? {...prev, segment: e.target.value} : null)}
                  className="w-full px-3 py-2 bg-[#262626] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none"
                  placeholder="UB Students"
                />
              </div>
              <div>
                <label className="block text-sm text-[#a3a3a3] mb-2">Expected Duration (min)</label>
                <input
                  type="number"
                  value={activeInterview.duration}
                  onChange={(e) => setActiveInterview(prev => prev ? {...prev, duration: parseInt(e.target.value) || 30} : null)}
                  className="w-full px-3 py-2 bg-[#262626] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Question Flow */}
          <div className="bg-[#111111] border border-[#262626] rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Interview Questions</h3>
              <div className="text-sm text-[#a3a3a3]">
                Question {currentQuestionIndex + 1} of {filteredQuestions.length}
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-[#262626] rounded-full h-2 mb-6">
              <motion.div
                className="h-full bg-[#0070f3] rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${((currentQuestionIndex + 1) / filteredQuestions.length) * 100}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>

            {/* Current Question */}
            {filteredQuestions[currentQuestionIndex] && (
              <motion.div
                key={currentQuestionIndex}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-4"
              >
                <div className="bg-[#0070f3]/10 border border-[#0070f3]/20 rounded-lg p-4">
                  <div className="flex items-center space-x-2 mb-2">
                    <span className={`px-2 py-1 text-xs rounded`} style={{ 
                      backgroundColor: categories.find(c => c.id === filteredQuestions[currentQuestionIndex].category)?.color + '20',
                      color: categories.find(c => c.id === filteredQuestions[currentQuestionIndex].category)?.color
                    }}>
                      {categories.find(c => c.id === filteredQuestions[currentQuestionIndex].category)?.label}
                    </span>
                  </div>
                  <h4 className="text-lg font-medium text-white mb-2">
                    {filteredQuestions[currentQuestionIndex].question}
                  </h4>
                  <p className="text-sm text-[#a3a3a3] mb-3">
                    Purpose: {filteredQuestions[currentQuestionIndex].purpose}
                  </p>
                  
                  {/* Follow-up Questions */}
                  {filteredQuestions[currentQuestionIndex].followUps.length > 0 && (
                    <div className="mb-3">
                      <p className="text-xs font-medium text-[#0070f3] mb-1">Follow-up questions:</p>
                      <ul className="text-xs text-[#a3a3a3] space-y-1">
                        {filteredQuestions[currentQuestionIndex].followUps.map((followUp, idx) => (
                          <li key={idx} className="flex items-start space-x-2">
                            <span className="w-1 h-1 bg-[#0070f3] rounded-full mt-2 flex-shrink-0"></span>
                            <span>{followUp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Tips */}
                  {filteredQuestions[currentQuestionIndex].tips.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-[#10b981] mb-1">Tips:</p>
                      <ul className="text-xs text-[#a3a3a3] space-y-1">
                        {filteredQuestions[currentQuestionIndex].tips.map((tip, idx) => (
                          <li key={idx} className="flex items-start space-x-2">
                            <span className="w-1 h-1 bg-[#10b981] rounded-full mt-2 flex-shrink-0"></span>
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Response Area */}
                <div>
                  <label className="block text-sm text-[#a3a3a3] mb-2">Response Notes</label>
                  <textarea
                    value={responses[filteredQuestions[currentQuestionIndex].id] || ''}
                    onChange={(e) => setResponses(prev => ({
                      ...prev,
                      [filteredQuestions[currentQuestionIndex].id]: e.target.value
                    }))}
                    className="w-full px-3 py-2 bg-[#262626] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none resize-none"
                    rows={4}
                    placeholder="Take notes on their response..."
                  />
                </div>

                {/* Navigation */}
                <div className="flex items-center justify-between">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentQuestionIndex(Math.max(0, currentQuestionIndex - 1))}
                    disabled={currentQuestionIndex === 0}
                  >
                    Previous
                  </Button>
                  
                  <Button
                    variant="primary"
                    onClick={() => {
                      if (currentQuestionIndex < filteredQuestions.length - 1) {
                        setCurrentQuestionIndex(currentQuestionIndex + 1);
                      }
                    }}
                    disabled={currentQuestionIndex >= filteredQuestions.length - 1}
                  >
                    Next Question
                  </Button>
                </div>
              </motion.div>
            )}
          </div>

          {/* Insights Capture */}
          <div className="bg-[#111111] border border-[#262626] rounded-lg p-6">
            <h3 className="text-lg font-semibold text-white mb-4">Key Insights</h3>
            
            <div className="space-y-3">
              <div className="flex space-x-3">
                <input
                  type="text"
                  value={newInsight}
                  onChange={(e) => setNewInsight(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && addInsight()}
                  className="flex-1 px-3 py-2 bg-[#262626] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none"
                  placeholder="Add a key insight from this interview..."
                />
                <Button variant="primary" onClick={addInsight}>
                  Add
                </Button>
              </div>
              
              <div className="space-y-2">
                {insights.map((insight, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start space-x-2 p-3 bg-[#262626] rounded-lg"
                  >
                    <div className="w-2 h-2 bg-[#10b981] rounded-full mt-2 flex-shrink-0"></div>
                    <span className="text-sm text-white">{insight}</span>
                    <button
                      onClick={() => setInsights(prev => prev.filter((_, i) => i !== idx))}
                      className="text-[#737373] hover:text-[#ef4444] ml-auto"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>

          {/* Save Interview */}
          <div className="flex justify-end space-x-3">
            <Button
              variant="outline"
              onClick={() => {
                setInterviewMode(false);
                setActiveInterview(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={saveCurrentInterview}
            >
              Save Interview
            </Button>
          </div>
        </motion.div>
      )}

      {/* Question Templates */}
      {!interviewMode && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          {/* Category Filter */}
          <div className="flex flex-wrap gap-2 mb-6">
            {categories.map(category => (
              <button
                key={category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={`px-4 py-2 rounded-lg text-sm transition-colors ${
                  selectedCategory === category.id
                    ? 'bg-[#0070f3] text-white'
                    : 'bg-[#262626] text-[#a3a3a3] hover:text-white'
                }`}
              >
                {category.label}
              </button>
            ))}
          </div>

          {/* Question List */}
          <div className="space-y-4">
            {filteredQuestions.map((question, index) => (
              <motion.div
                key={question.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-[#111111] border border-[#262626] rounded-lg p-4 hover:border-[#404040] transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    <span className={`px-2 py-1 text-xs rounded`} style={{ 
                      backgroundColor: categories.find(c => c.id === question.category)?.color + '20',
                      color: categories.find(c => c.id === question.category)?.color
                    }}>
                      {categories.find(c => c.id === question.category)?.label}
                    </span>
                  </div>
                </div>
                
                <h4 className="text-white font-medium mb-2">{question.question}</h4>
                <p className="text-sm text-[#a3a3a3] mb-3">{question.purpose}</p>
                
                {question.followUps.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs font-medium text-[#0070f3] mb-1">Follow-ups:</p>
                    <div className="text-xs text-[#737373]">
                      {question.followUps.join(' • ')}
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Past Interviews */}
      {!interviewMode && interviews && interviews.length > 0 && (
        <motion.div
          className="mt-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          <h3 className="text-lg font-semibold text-white mb-4">Past Interviews</h3>
          <div className="grid gap-4">
            {(interviews || []).slice(-5).reverse().map((interview, index) => (
              <motion.div
                key={interview.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-[#111111] border border-[#262626] rounded-lg p-4"
              >
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-white font-medium">{interview.intervieweeName || 'Anonymous'}</h4>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-[#a3a3a3]">{interview.segment}</span>
                    <div className="flex items-center space-x-1">
                      {[1,2,3,4,5].map(star => (
                        <svg 
                          key={star}
                          className={`w-3 h-3 ${star <= interview.rating ? 'text-[#f59e0b]' : 'text-[#404040]'}`}
                          fill="currentColor" 
                          viewBox="0 0 20 20"
                        >
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                      ))}
                    </div>
                  </div>
                </div>
                <p className="text-sm text-[#a3a3a3] mb-2">
                  {new Date(interview.date).toLocaleDateString()} • {interview.duration} min
                </p>
                {interview.insights.length > 0 && (
                  <div className="text-xs text-[#737373]">
                    Key insights: {interview.insights.slice(0, 2).join(', ')}
                    {interview.insights.length > 2 && '...'}
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default CustomerInterviewGuide;