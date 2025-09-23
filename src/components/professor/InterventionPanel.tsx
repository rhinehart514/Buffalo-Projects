import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { InterventionService, StudentRisk, Intervention } from '../../services/interventionService';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';

interface InterventionPanelProps {
  studentRisks: StudentRisk[];
  onInterventionSent: (risk: StudentRisk, intervention: Intervention) => void;
}

const InterventionPanel: React.FC<InterventionPanelProps> = ({ studentRisks, onInterventionSent }) => {
  const [selectedStudent, setSelectedStudent] = useState<StudentRisk | null>(null);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailTemplate, setEmailTemplate] = useState('');
  const [professorNotes, setProfessorNotes] = useState('');
  const [showOfficeHoursModal, setShowOfficeHoursModal] = useState(false);
  const [officeHoursTime, setOfficeHoursTime] = useState('');
  const [officeHoursNotes, setOfficeHoursNotes] = useState('');

  const getRiskColor = (riskLevel: StudentRisk['riskLevel']) => {
    switch (riskLevel) {
      case 'CRITICAL': return 'text-red-400 bg-red-400/10 border-red-400/20';
      case 'HIGH': return 'text-orange-400 bg-orange-400/10 border-orange-400/20';
      case 'MEDIUM': return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20';
      default: return 'text-green-400 bg-green-400/10 border-green-400/20';
    }
  };

  const handleQuickEmail = (risk: StudentRisk) => {
    setSelectedStudent(risk);
    setEmailTemplate(InterventionService.generateEmailTemplate(risk));
    setShowEmailModal(true);
  };

  const handleSendEmail = () => {
    if (!selectedStudent) { return; }

    const intervention = InterventionService.saveIntervention(selectedStudent.workspaceCode, {
      type: 'EMAIL',
      message: emailTemplate,
      professorNotes,
      isResolved: false
    });

    onInterventionSent(selectedStudent, intervention);
    setShowEmailModal(false);
    setSelectedStudent(null);
    setEmailTemplate('');
    setProfessorNotes('');
  };

  const handleScheduleOfficeHours = (risk: StudentRisk) => {
    setSelectedStudent(risk);
    setShowOfficeHoursModal(true);
  };

  const handleOfficeHoursSubmit = () => {
    if (!selectedStudent || !officeHoursTime.trim()) { return; }

    const intervention = InterventionService.scheduleOfficeHours(
      selectedStudent,
      officeHoursTime,
      officeHoursNotes || 'General check-in'
    );
    onInterventionSent(selectedStudent, intervention);

    // Reset and close modal
    setShowOfficeHoursModal(false);
    setOfficeHoursTime('');
    setOfficeHoursNotes('');
    setSelectedStudent(null);
  };

  const criticalStudents = studentRisks.filter(r => r.riskLevel === 'CRITICAL');
  // High risk analysis (reserved for future use)
  // const highRiskStudents = studentRisks.filter(r => r.riskLevel === 'HIGH');

  return (
    <div className="space-y-6">
      {/* Critical Alert Banner */}
      {criticalStudents.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-red-900/30 border border-red-400/30 rounded-lg p-4"
        >
          <div className="flex items-center gap-3">
            <span className="text-red-400 text-2xl">🚨</span>
            <div>
              <h3 className="text-red-300 font-semibold">
                {criticalStudents.length} Student{criticalStudents.length > 1 ? 's' : ''} Need Immediate Attention
              </h3>
              <p className="text-red-400/80 text-sm">
                These students haven&apos;t been active for over 2 weeks
              </p>
            </div>
            <Button
              onClick={() => {
                criticalStudents.forEach(student => handleQuickEmail(student));
              }}
              className="ml-auto bg-red-600 hover:bg-red-700 text-sm"
            >
              Email All Critical
            </Button>
          </div>
        </motion.div>
      )}

      {/* Student Risk List */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-white mb-4">Student Risk Assessment</h3>

        {studentRisks.length === 0 ? (
          <Card className="p-6 text-center bg-zinc-900">
            <div className="text-green-400 text-2xl mb-2">✅</div>
            <h4 className="text-white font-medium mb-1">All Students On Track</h4>
            <p className="text-gray-400 text-sm">No immediate interventions needed</p>
          </Card>
        ) : (
          studentRisks.map(risk => (
            <motion.div
              key={risk.workspaceCode}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-4 rounded-lg border ${getRiskColor(risk.riskLevel)}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h4 className="font-medium text-white">{risk.studentName}</h4>
                    <span className={`px-2 py-1 rounded text-xs font-medium border ${getRiskColor(risk.riskLevel)}`}>
                      {risk.riskLevel}
                    </span>
                    <span className="text-xs text-gray-400">
                      {risk.completionPercentage}% complete
                    </span>
                  </div>

                  <div className="space-y-1 mb-3">
                    {risk.riskFactors.map((factor, idx) => (
                      <div key={idx} className="text-sm text-gray-300 flex items-center gap-2">
                        <span className="text-yellow-400">⚠️</span>
                        {factor}
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-gray-400 font-medium">Recommended Actions:</p>
                    {risk.recommendations.slice(0, 2).map((rec, idx) => (
                      <div key={idx} className="text-xs text-gray-300 flex items-center gap-2">
                        <span className="text-blue-400">💡</span>
                        {rec}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2 ml-4">
                  <Button
                    onClick={() => handleQuickEmail(risk)}
                    size="sm"
                    className="bg-blue-600 hover:bg-blue-700 text-xs"
                  >
                    Quick Email
                  </Button>
                  <Button
                    onClick={() => handleScheduleOfficeHours(risk)}
                    size="sm"
                    variant="secondary"
                    className="text-xs"
                  >
                    Schedule Meeting
                  </Button>
                  <Button
                    onClick={() => window.open(`/workspace/${risk.workspaceCode}`, '_blank')}
                    size="sm"
                    variant="ghost"
                    className="text-xs"
                  >
                    View Project
                  </Button>
                </div>
              </div>

              {/* Previous Interventions */}
              {risk.interventionHistory.length > 0 && (
                <div className="mt-3 pt-3 border-t border-white/10">
                  <p className="text-xs text-gray-400 mb-1">Previous Interventions:</p>
                  <div className="space-y-1">
                    {risk.interventionHistory.slice(-2).map(intervention => (
                      <div key={intervention.id} className="text-xs text-gray-300 flex items-center gap-2">
                        <span className="text-purple-400">📧</span>
                        {intervention.type} - {new Date(intervention.createdAt).toLocaleDateString()}
                        {intervention.isResolved && <span className="text-green-400">✓</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          ))
        )}
      </div>

      {/* Email Modal */}
      {showEmailModal && selectedStudent && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setShowEmailModal(false)}
        >
          <motion.div
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            className="bg-zinc-900 rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-white mb-4">
              Email Template for {selectedStudent.studentName}
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Email Content
                </label>
                <textarea
                  value={emailTemplate}
                  onChange={(e) => setEmailTemplate(e.target.value)}
                  rows={10}
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-md text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Professor Notes (Internal)
                </label>
                <textarea
                  value={professorNotes}
                  onChange={(e) => setProfessorNotes(e.target.value)}
                  rows={3}
                  placeholder="Notes for your records..."
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-md text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex gap-3 justify-end">
                <Button
                  onClick={() => setShowEmailModal(false)}
                  variant="secondary"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSendEmail}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  Send Email & Log Intervention
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* Office Hours Modal */}
      {showOfficeHoursModal && selectedStudent && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 w-full max-w-md"
          >
            <h3 className="text-xl font-semibold text-white mb-4">
              Schedule Office Hours
            </h3>
            <p className="text-zinc-400 mb-4">
              Student: {selectedStudent.studentName}
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Time Slot
                </label>
                <input
                  type="text"
                  value={officeHoursTime}
                  onChange={(e) => setOfficeHoursTime(e.target.value)}
                  placeholder="e.g., Tuesday 2-3pm"
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-md text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={officeHoursNotes}
                  onChange={(e) => setOfficeHoursNotes(e.target.value)}
                  placeholder="Any specific topics to discuss?"
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-md text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex gap-3 justify-end mt-6">
              <Button
                onClick={() => {
                  setShowOfficeHoursModal(false);
                  setOfficeHoursTime('');
                  setOfficeHoursNotes('');
                }}
                variant="secondary"
              >
                Cancel
              </Button>
              <Button
                onClick={handleOfficeHoursSubmit}
                className="bg-blue-600 hover:bg-blue-700"
              >
                Schedule Office Hours
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
};

export default InterventionPanel;