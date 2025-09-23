import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ClassService } from '../services/classService';
import { ProfessorSessionService } from '../services/professorSessionService';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';

const ProfessorOnboarding = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Class setup form
  const [classInfo, setClassInfo] = useState({
    name: '',
    code: '',
    semester: 'Spring',
    year: new Date().getFullYear(),
    institution: '',
    instructorName: '',
    studentCount: 25
  });

  const generateClassCode = () => {
    const subjects = ['ENT', 'BUS', 'MGT', 'INN'];
    const numbers = ['101', '201', '301', '401', '495'];
    const randomSubject = subjects[Math.floor(Math.random() * subjects.length)];
    const randomNumber = numbers[Math.floor(Math.random() * numbers.length)];
    return `${randomSubject}-${randomNumber}`;
  };

  const handleCreateClass = async () => {
    setLoading(true);
    try {
      // Generate code if not provided
      const finalCode = classInfo.code || generateClassCode();

      // Create the class
      ClassService.createClass({
        code: finalCode,
        name: classInfo.name,
        instructor: classInfo.instructorName,
        institution: classInfo.institution,
        semester: classInfo.semester,
        year: classInfo.year,
        isActive: true,
        allowPublicProjects: true,
        requireProjectSubmission: false,
        maxProjectsPerStudent: 5,
        startDate: new Date().toISOString(),
        endDate: new Date(Date.now() + 120 * 24 * 60 * 60 * 1000).toISOString()
      });

      // Save professor's class association
      localStorage.setItem('professor_class_default', finalCode);

      // Set active professor session for student form auto-population
      ProfessorSessionService.setActiveProfessorSession({
        classCode: finalCode,
        professorName: classInfo.instructorName,
        courseName: classInfo.name
      });

      // Navigate to the full dashboard
      navigate(`/professor/${finalCode}`);
    } catch (error) {
      console.error('Failed to create class:', error);
    } finally {
      setLoading(false);
    }
  };

  if (step === 1) {
    return (
      <div className="min-h-screen bg-black text-white">
        <header className="fixed top-0 w-full z-50 bg-black/80 backdrop-blur-xl border-b border-white/10">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="text-sm font-semibold tracking-tight bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">Buffalo Projects</div>
            <Button
              onClick={() => navigate('/')}
              variant="secondary"
              className="text-sm"
            >
              Back to Home
            </Button>
          </div>
        </header>

        <div className="pt-24 pb-16">
          <div className="max-w-4xl mx-auto px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center mb-12"
            >
              <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-white via-blue-200 to-white bg-clip-text text-transparent">
                Transform Your Entrepreneurship Course
              </h1>
              <p className="text-xl text-gray-400 max-w-2xl mx-auto">
                Give your students persistent workspaces that capture their complete entrepreneurial journey,
                with real-time insights into their thinking process.
              </p>
            </motion.div>

            <div className="grid md:grid-cols-3 gap-6 mb-12">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-zinc-900/50 p-6 rounded-xl border border-zinc-800"
              >
                <div className="text-blue-400 text-2xl mb-3">👥</div>
                <h3 className="text-lg font-semibold mb-2">Student Tracking</h3>
                <p className="text-gray-400 text-sm">
                  Monitor every student's progress in real-time. See pivot velocity,
                  hypothesis testing, and customer validation metrics.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-zinc-900/50 p-6 rounded-xl border border-zinc-800"
              >
                <div className="text-green-400 text-2xl mb-3">🎯</div>
                <h3 className="text-lg font-semibold mb-2">Smart Interventions</h3>
                <p className="text-gray-400 text-sm">
                  Get alerts when students are stuck. AI-powered recommendations
                  help you provide targeted support exactly when needed.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="bg-zinc-900/50 p-6 rounded-xl border border-zinc-800"
              >
                <div className="text-purple-400 text-2xl mb-3">📊</div>
                <h3 className="text-lg font-semibold mb-2">Grade Export</h3>
                <p className="text-gray-400 text-sm">
                  Export participation scores, completion rates, and entrepreneurial
                  thinking metrics directly to your gradebook.
                </p>
              </motion.div>
            </div>

            <Card className="max-w-md mx-auto p-8 bg-zinc-900">
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold mb-2">Ready to Get Started?</h2>
                <p className="text-gray-400">
                  Set up your class in under 2 minutes
                </p>
              </div>

              <Button
                onClick={() => setStep(2)}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                Create My Class Dashboard
              </Button>

              <p className="text-xs text-gray-500 text-center mt-4">
                No signup required • Works with any LMS • Free for educators
              </p>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="min-h-screen bg-black text-white">
        <header className="fixed top-0 w-full z-50 bg-black/80 backdrop-blur-xl border-b border-white/10">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="text-sm font-semibold tracking-tight bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">Buffalo Projects</div>
            <Button
              onClick={() => setStep(1)}
              variant="secondary"
              className="text-sm"
            >
              Back
            </Button>
          </div>
        </header>

        <div className="pt-24 pb-16">
          <div className="max-w-2xl mx-auto px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center mb-8"
            >
              <h1 className="text-3xl font-bold mb-4">Set Up Your Class</h1>
              <p className="text-gray-400">
                Create your class dashboard and get your unique class code
              </p>
            </motion.div>

            <Card className="p-8 bg-zinc-900">
              <form className="space-y-6">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Course Name *
                  </label>
                  <input
                    type="text"
                    value={classInfo.name}
                    onChange={(e) => setClassInfo(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g., Entrepreneurship & Innovation"
                    className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    value={classInfo.instructorName}
                    onChange={(e) => setClassInfo(prev => ({ ...prev, instructorName: e.target.value }))}
                    placeholder="e.g., Professor Smith"
                    className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Semester
                    </label>
                    <select
                      value={classInfo.semester}
                      onChange={(e) => setClassInfo(prev => ({ ...prev, semester: e.target.value }))}
                      className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500"
                    >
                      <option value="Spring">Spring</option>
                      <option value="Summer">Summer</option>
                      <option value="Fall">Fall</option>
                      <option value="Winter">Winter</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Year
                    </label>
                    <input
                      type="number"
                      value={classInfo.year}
                      onChange={(e) => setClassInfo(prev => ({ ...prev, year: parseInt(e.target.value) }))}
                      className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Institution (Optional)
                  </label>
                  <input
                    type="text"
                    value={classInfo.institution}
                    onChange={(e) => setClassInfo(prev => ({ ...prev, institution: e.target.value }))}
                    placeholder="e.g., University at Buffalo"
                    className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Class Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={classInfo.code}
                    onChange={(e) => setClassInfo(prev => ({ ...prev, code: e.target.value.toUpperCase() }))}
                    placeholder="e.g., ENT-101 (auto-generated if empty)"
                    className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Students will use this code when creating projects. We'll generate one if you leave this blank.
                  </p>
                </div>

                <Button
                  onClick={handleCreateClass}
                  disabled={!classInfo.name || !classInfo.instructorName || loading}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  {loading ? 'Creating Class...' : 'Create Dashboard'}
                </Button>
              </form>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

export default ProfessorOnboarding;