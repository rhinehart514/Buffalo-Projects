import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../stores/authStore';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

type SignInMode = 'student' | 'teacher' | 'mentor';

const SignIn = () => {
  const navigate = useNavigate();
  const { signIn, signInAsTeacher } = useAuthStore();
  
  const [mode, setMode] = useState<SignInMode>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [teacherCode, setTeacherCode] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleStudentSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const success = await signIn(email, password, 'student');
      if (success) {
        navigate('/dashboard');
      } else {
        setError('Invalid credentials. Please try again.');
      }
    } catch (err) {
      setError('An error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTeacherSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const success = await signInAsTeacher(teacherCode, password);
      if (success) {
        navigate('/teacher');
      } else {
        setError('Invalid teacher code or password.');
      }
    } catch (err) {
      setError('An error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMentorSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const success = await signIn(email, password, 'mentor');
      if (success) {
        navigate('/mentor');
      } else {
        setError('Invalid credentials. Please try again.');
      }
    } catch (err) {
      setError('An error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoAccess = (demoMode: SignInMode) => {
    setError('');
    
    if (demoMode === 'teacher') {
      setTeacherCode('TEACH-DEMO');
      setPassword('demo');
    } else {
      setEmail(`demo@${demoMode}.buffalo.edu`);
      setPassword('demo');
    }
  };

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">Sign In</h1>
          <p className="text-gray-400">Access your Buffalo Projects workspace</p>
        </div>

        {/* Mode Selection */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setMode('student')}
            className={`flex-1 py-2 px-4 rounded-lg transition-colors ${
              mode === 'student'
                ? 'bg-blue-500 text-white'
                : 'bg-zinc-800 text-gray-400 hover:bg-zinc-700'
            }`}
          >
            Student
          </button>
          <button
            onClick={() => setMode('teacher')}
            className={`flex-1 py-2 px-4 rounded-lg transition-colors ${
              mode === 'teacher'
                ? 'bg-purple-500 text-white'
                : 'bg-zinc-800 text-gray-400 hover:bg-zinc-700'
            }`}
          >
            Professor
          </button>
          <button
            onClick={() => setMode('mentor')}
            className={`flex-1 py-2 px-4 rounded-lg transition-colors ${
              mode === 'mentor'
                ? 'bg-green-500 text-white'
                : 'bg-zinc-800 text-gray-400 hover:bg-zinc-700'
            }`}
          >
            Mentor
          </button>
        </div>

        <Card className="p-8">
          {/* Student/Mentor Sign In */}
          {(mode === 'student' || mode === 'mentor') && (
            <form onSubmit={mode === 'student' ? handleStudentSignIn : handleMentorSignIn}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={mode === 'student' ? 'student@buffalo.edu' : 'mentor@company.com'}
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>

                {error && (
                  <div className="text-red-500 text-sm">{error}</div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  className="w-full"
                  disabled={isLoading}
                >
                  {isLoading ? 'Signing in...' : `Sign in as ${mode}`}
                </Button>
              </div>
            </form>
          )}

          {/* Teacher Sign In */}
          {mode === 'teacher' && (
            <form onSubmit={handleTeacherSignIn}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Teacher Code
                  </label>
                  <input
                    type="text"
                    value={teacherCode}
                    onChange={(e) => setTeacherCode(e.target.value.toUpperCase())}
                    placeholder="TEACH-XXXX"
                    pattern="TEACH-[A-Z0-9]{4}"
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-purple-500 focus:outline-none font-mono"
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Enter your unique teacher access code
                  </p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-purple-500 focus:outline-none"
                    required
                  />
                </div>

                {error && (
                  <div className="text-red-500 text-sm">{error}</div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  className="w-full bg-purple-500 hover:bg-purple-600"
                  disabled={isLoading}
                >
                  {isLoading ? 'Signing in...' : 'Sign in as Professor'}
                </Button>
              </div>
            </form>
          )}

          {/* Demo Access */}
          <div className="mt-6 pt-6 border-t border-zinc-700">
            <p className="text-sm text-gray-500 text-center mb-3">
              Want to try it out?
            </p>
            <Button
              onClick={() => handleDemoAccess(mode)}
              variant="secondary"
              className="w-full"
            >
              Use Demo {mode === 'teacher' ? 'Professor' : mode.charAt(0).toUpperCase() + mode.slice(1)} Account
            </Button>
          </div>

          {/* Alternative Actions */}
          <div className="mt-6 text-center space-y-2">
            <button
              onClick={() => navigate('/')}
              className="text-sm text-gray-500 hover:text-white transition-colors"
            >
              ← Back to Home
            </button>
            
            {mode === 'student' && (
              <div className="text-sm text-gray-500">
                Don't have an account?{' '}
                <button
                  onClick={() => navigate('/workspace/new')}
                  className="text-blue-500 hover:text-blue-400"
                >
                  Start without signing in
                </button>
              </div>
            )}
            
            {mode === 'teacher' && (
              <div className="text-sm text-gray-500">
                Need a teacher code?{' '}
                <a
                  href="mailto:admin@buffaloproject.com"
                  className="text-purple-500 hover:text-purple-400"
                >
                  Contact Admin
                </a>
              </div>
            )}
          </div>
        </Card>
      </motion.div>
    </div>
  );
};

export default SignIn;