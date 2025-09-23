import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '../ui/Button';
import { ClassService } from '../../services/classService';
// import { ProfessorSessionService } from '../../services/professorSessionService';
import { Workspace } from '../../types';

interface SubmitToProfessorButtonProps {
  workspace: Workspace;
  className?: string;
  compact?: boolean;
}

const SubmitToProfessorButton: React.FC<SubmitToProfessorButtonProps> = ({
  workspace,
  className = '',
  compact = false
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Only show if this project is associated with a class
  if (!workspace.classCode) {
    return null;
  }

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setError(null);

    try {
      // Get class info
      if (!workspace.classCode) {
        throw new Error('No class code associated with this workspace');
      }
      const classInfo = ClassService.getClass(workspace.classCode);
      if (!classInfo) {
        throw new Error('Class not found');
      }

      // Create submission record
      const submission = {
        id: `submission_${Date.now()}`,
        projectCode: workspace.code,
        studentName: workspace.projectName,
        classCode: workspace.classCode,
        submittedAt: new Date().toISOString(),
        status: 'submitted' as const,
        tools: {
          businessModelCanvas: {
            completeness: calculateBMCCompleteness(workspace.bmcData),
            lastModified: workspace.lastModified
          },
          leanCanvas: workspace.leanCanvasData ? {
            completeness: calculateLeanCanvasCompleteness(workspace.leanCanvasData),
            lastModified: workspace.lastModified
          } : undefined,
          journal: {
            entryCount: workspace.journal.length,
            lastEntry: workspace.journal[workspace.journal.length - 1]?.timestamp
          },
          mvpPlan: workspace.mvpPlan ? {
            featureCount: workspace.mvpPlan.features?.length || 0,
            lastModified: workspace.lastModified
          } : undefined,
          interviews: workspace.interviews ? {
            interviewCount: workspace.interviews.length,
            lastInterview: workspace.interviews[workspace.interviews.length - 1]?.date
          } : undefined
        },
        snapshot: {
          projectName: workspace.projectName,
          description: workspace.description,
          lastModified: workspace.lastModified,
          version: workspace.versions.length
        }
      };

      // Store submission
      ClassService.addProjectSubmission(workspace.classCode!, submission);

      // Show success
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit to professor');
    } finally {
      setIsSubmitting(false);
    }
  };

  const calculateBMCCompleteness = (bmcData: any): number => {
    const sections = Object.values(bmcData);
    const filledSections = sections.filter((section: any) =>
      typeof section === 'string' && section.trim().length > 0
    );
    return Math.round((filledSections.length / sections.length) * 100);
  };

  const calculateLeanCanvasCompleteness = (leanData: any): number => {
    if (!leanData) {return 0;}
    const sections = Object.values(leanData);
    const filledSections = sections.filter((section: any) =>
      typeof section === 'string' && section.trim().length > 0
    );
    return Math.round((filledSections.length / sections.length) * 100);
  };

  if (compact) {
    return (
      <motion.div
        className={`fixed bottom-4 right-4 z-50 ${className}`}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
      >
        <AnimatePresence>
          {showSuccess ? (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="bg-green-500 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-lg"
            >
              ✓ Submitted to Professor
            </motion.div>
          ) : (
            <motion.button
              key="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-lg transition-colors flex items-center gap-2 disabled:opacity-50"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                  Submit to Professor
                </>
              )}
            </motion.button>
          )}
        </AnimatePresence>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute bottom-full mb-2 right-0 bg-red-500 text-white px-3 py-1 rounded text-xs whitespace-nowrap"
          >
            {error}
          </motion.div>
        )}
      </motion.div>
    );
  }

  return (
    <motion.div
      className={`${className}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="bg-zinc-900/50 border border-zinc-700 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-medium text-white">Submit to Professor</h3>
            <p className="text-xs text-gray-400">Class: {workspace.classCode}</p>
          </div>
          <div className="text-xs text-gray-500">
            Last saved: {new Date(workspace.lastModified).toLocaleTimeString()}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4 text-xs">
          <div className="bg-zinc-800 rounded p-2">
            <div className="text-gray-400">Business Model</div>
            <div className="text-white font-medium">
              {calculateBMCCompleteness(workspace.bmcData)}% complete
            </div>
          </div>
          <div className="bg-zinc-800 rounded p-2">
            <div className="text-gray-400">Journal Entries</div>
            <div className="text-white font-medium">
              {workspace.journal.length} entries
            </div>
          </div>
        </div>

        <AnimatePresence>
          {showSuccess ? (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-green-500/20 border border-green-500/30 rounded-lg p-3 text-center"
            >
              <div className="text-green-400 text-sm font-medium">
                ✓ Successfully submitted to professor
              </div>
              <div className="text-green-300 text-xs mt-1">
                Your work has been shared with your instructor
              </div>
            </motion.div>
          ) : (
            <motion.div key="form">
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                {isSubmitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Submitting Work...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                    </svg>
                    Submit Current Progress
                  </span>
                )}
              </Button>

              <p className="text-xs text-gray-500 text-center mt-2">
                This will share your current work with your professor for feedback
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 bg-red-500/20 border border-red-500/30 rounded-lg p-2"
          >
            <div className="text-red-400 text-xs">{error}</div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};

export default SubmitToProfessorButton;