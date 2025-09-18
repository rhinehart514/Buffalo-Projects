import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import TeacherLogin from '../pages/TeacherLogin';
import TeacherDashboard from '../pages/TeacherDashboard';
import { logger } from '../utils/logger';

export const TeacherPortal: React.FC = () => {
  const [teacherCode, setTeacherCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Check for existing teacher session
    try {
      const stored = localStorage.getItem('buffalo-teacher-session');
      if (stored) {
        const session = JSON.parse(stored);
        const loginTime = new Date(session.loginTime);
        const now = new Date();
        const hoursSinceLogin = (now.getTime() - loginTime.getTime()) / (1000 * 60 * 60);
        
        // Session expires after 8 hours
        if (hoursSinceLogin < 8 && session.teacherCode) {
          setTeacherCode(session.teacherCode);
        } else {
          // Clear expired session
          localStorage.removeItem('buffalo-teacher-session');
        }
      }
    } catch (error) {
      logger.error('Error checking teacher session:', error);
      localStorage.removeItem('buffalo-teacher-session');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleLogin = (code: string) => {
    setTeacherCode(code);
  };

  const handleLogout = () => {
    localStorage.removeItem('buffalo-teacher-session');
    setTeacherCode(null);
  };

  const handleBackToStudent = () => {
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0070f3] mx-auto mb-4"></div>
          <p className="text-[#a3a3a3]">Loading teacher portal...</p>
        </div>
      </div>
    );
  }

  if (!teacherCode) {
    return <TeacherLogin onLogin={handleLogin} onBack={handleBackToStudent} />;
  }

  return <TeacherDashboard teacherCode={teacherCode} onLogout={handleLogout} />;
};

export default TeacherPortal;