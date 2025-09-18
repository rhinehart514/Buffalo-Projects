import React, { useState } from 'react';
import { ClassService } from '../services/classService';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { logger } from '../utils/logger';

interface TeacherLoginProps {
  onLogin: (teacherCode: string) => void;
  onBack: () => void;
}

export const TeacherLogin: React.FC<TeacherLoginProps> = ({ onLogin, onBack }) => {
  const [teacherCode, setTeacherCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showCreateClass, setShowCreateClass] = useState(false);

  // Form state for creating new class
  const [newClass, setNewClass] = useState({
    name: '',
    instructor: '',
    semester: 'Fall',
    year: new Date().getFullYear(),
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherCode.trim()) {
      setError('Please enter your teacher code');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const authResult = ClassService.authenticateTeacher(teacherCode.trim().toUpperCase());
      if (authResult.isValid) {
        // Store teacher session
        localStorage.setItem('buffalo-teacher-session', JSON.stringify({
          teacherCode: teacherCode.trim().toUpperCase(),
          loginTime: new Date().toISOString(),
        }));
        onLogin(teacherCode.trim().toUpperCase());
      } else {
        setError(authResult.message || 'Invalid teacher code');
      }
    } catch (err) {
      setError('Error authenticating teacher code');
      logger.error('Teacher auth error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newClass.name.trim() || !newClass.instructor.trim()) {
      setError('Please fill in all required fields');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const classWorkspace = ClassService.createClassWorkspace(
        newClass.name.trim(),
        newClass.instructor.trim(),
        newClass.semester,
        newClass.year
      );

      // Store teacher session
      localStorage.setItem('buffalo-teacher-session', JSON.stringify({
        teacherCode: classWorkspace.teacherCode,
        loginTime: new Date().toISOString(),
      }));

      onLogin(classWorkspace.teacherCode);
    } catch (err) {
      setError('Error creating class');
      logger.error('Create class error:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadDemoClass = () => {
    setLoading(true);
    try {
      const demoClass = ClassService.initializeDefaultTeacherClass();
      
      // Store teacher session
      localStorage.setItem('buffalo-teacher-session', JSON.stringify({
        teacherCode: demoClass.teacherCode,
        loginTime: new Date().toISOString(),
      }));

      onLogin(demoClass.teacherCode);
    } catch (err) {
      setError('Error loading demo class');
      logger.error('Demo class error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-6">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-white mb-2">Teacher Portal</h1>
          <p className="text-[#a3a3a3]">
            Access your class dashboard and monitor student progress
          </p>
        </div>

        {!showCreateClass ? (
          <>
            {/* Login Card */}
            <Card className="p-6 bg-[#111111] border-[#262626]">
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="teacherCode" className="block text-sm font-medium text-white mb-2">
                    Teacher Code
                  </label>
                  <input
                    type="text"
                    id="teacherCode"
                    value={teacherCode}
                    onChange={(e) => setTeacherCode(e.target.value)}
                    placeholder="BUF-TEACH-XXXXXX"
                    className="w-full px-3 py-2 bg-[#1a1a1a] border border-[#404040] text-white rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-[#0070f3] focus:border-transparent font-mono placeholder-[#737373]"
                    disabled={loading}
                  />
                  <p className="text-xs text-[#737373] mt-1">
                    Enter your teacher access code to view your class dashboard
                  </p>
                </div>

                {error && (
                  <div className="bg-[#2d1b1b] border border-[#5c2626] rounded-md p-3">
                    <p className="text-[#ee0a24] text-sm">{error}</p>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  disabled={loading || !teacherCode.trim()}
                >
                  {loading ? 'Authenticating...' : 'Access Dashboard'}
                </Button>
              </form>
            </Card>

            {/* Quick Actions */}
            <Card className="p-6 bg-[#111111] border-[#262626]">
              <h3 className="font-semibold text-white mb-4">Quick Actions</h3>
              <div className="space-y-3">
                <Button
                  onClick={() => setShowCreateClass(true)}
                  variant="outline"
                  className="w-full"
                  disabled={loading}
                >
                  Create New Class
                </Button>
                <Button
                  onClick={loadDemoClass}
                  variant="outline"
                  className="w-full"
                  disabled={loading}
                >
                  Try Demo Class
                </Button>
              </div>
            </Card>
          </>
        ) : (
          /* Create Class Card */
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Create New Class</h3>
              <button
                onClick={() => setShowCreateClass(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateClass} className="space-y-4">
              <div>
                <label htmlFor="className" className="block text-sm font-medium text-gray-700 mb-2">
                  Class Name *
                </label>
                <input
                  type="text"
                  id="className"
                  value={newClass.name}
                  onChange={(e) => setNewClass({...newClass, name: e.target.value})}
                  placeholder="e.g., Entrepreneurship 101"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  disabled={loading}
                  required
                />
              </div>

              <div>
                <label htmlFor="instructor" className="block text-sm font-medium text-gray-700 mb-2">
                  Instructor Name *
                </label>
                <input
                  type="text"
                  id="instructor"
                  value={newClass.instructor}
                  onChange={(e) => setNewClass({...newClass, instructor: e.target.value})}
                  placeholder="e.g., Dr. Smith"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  disabled={loading}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="semester" className="block text-sm font-medium text-gray-700 mb-2">
                    Semester
                  </label>
                  <select
                    id="semester"
                    value={newClass.semester}
                    onChange={(e) => setNewClass({...newClass, semester: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={loading}
                  >
                    <option value="Fall">Fall</option>
                    <option value="Spring">Spring</option>
                    <option value="Summer">Summer</option>
                    <option value="Winter">Winter</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="year" className="block text-sm font-medium text-gray-700 mb-2">
                    Year
                  </label>
                  <input
                    type="number"
                    id="year"
                    value={newClass.year}
                    onChange={(e) => setNewClass({...newClass, year: parseInt(e.target.value)})}
                    min="2024"
                    max="2030"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={loading}
                  />
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-md p-3">
                  <p className="text-red-700 text-sm">{error}</p>
                </div>
              )}

              <div className="flex space-x-3">
                <Button
                  type="button"
                  onClick={() => setShowCreateClass(false)}
                  variant="outline"
                  className="flex-1"
                  disabled={loading}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={loading}
                >
                  {loading ? 'Creating...' : 'Create Class'}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* Back to Home */}
        <div className="text-center">
          <button
            onClick={onBack}
            className="text-blue-600 hover:text-blue-700 text-sm font-medium"
            disabled={loading}
          >
            ← Back to Student Portal
          </button>
        </div>

        {/* Info */}
        <Card className="p-4 bg-blue-50 border-blue-200">
          <div className="flex items-start space-x-3">
            <div className="text-blue-600 text-xl">💡</div>
            <div>
              <h4 className="font-medium text-blue-900">Teacher Features</h4>
              <ul className="text-sm text-blue-700 mt-1 space-y-1">
                <li>• Monitor all student project progress</li>
                <li>• View real-time analytics and engagement</li>
                <li>• Track student pivots and iterations</li>
                <li>• Access all student workspace codes</li>
              </ul>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default TeacherLogin;