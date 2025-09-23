import { logger } from '../utils/logger';

export interface ProfessorSession {
  classCode: string;
  professorName: string;
  courseName: string;
  createdAt: string;
  lastActive: string;
}

export class ProfessorSessionService {
  private static STORAGE_KEY = 'buffalo_active_professor_sessions';
  private static CURRENT_SESSION_KEY = 'buffalo_current_professor_session';
  private static SESSION_TIMEOUT_HOURS = 24;

  static setActiveProfessorSession(session: Omit<ProfessorSession, 'createdAt' | 'lastActive'>): void {
    const now = new Date().toISOString();
    const fullSession: ProfessorSession = {
      ...session,
      createdAt: now,
      lastActive: now
    };

    // Set as current active session
    localStorage.setItem(this.CURRENT_SESSION_KEY, JSON.stringify(fullSession));

    // Add to all sessions
    const sessions = this.getAllSessions();
    const existingIndex = sessions.findIndex(s => s.classCode === session.classCode);

    if (existingIndex >= 0) {
      sessions[existingIndex] = fullSession;
    } else {
      sessions.push(fullSession);
    }

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(sessions));
    logger.info('Professor session activated:', fullSession);
  }

  static getCurrentProfessorSession(): ProfessorSession | null {
    const stored = localStorage.getItem(this.CURRENT_SESSION_KEY);
    if (!stored) {return null;}

    try {
      const session: ProfessorSession = JSON.parse(stored);

      // Check if session is still valid (within timeout)
      const lastActive = new Date(session.lastActive);
      const now = new Date();
      const hoursDiff = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60);

      if (hoursDiff > this.SESSION_TIMEOUT_HOURS) {
        this.clearCurrentSession();
        return null;
      }

      return session;
    } catch (error) {
      logger.error('Error parsing professor session:', error);
      return null;
    }
  }

  static updateSessionActivity(): void {
    const current = this.getCurrentProfessorSession();
    if (current) {
      current.lastActive = new Date().toISOString();
      localStorage.setItem(this.CURRENT_SESSION_KEY, JSON.stringify(current));
    }
  }

  static clearCurrentSession(): void {
    localStorage.removeItem(this.CURRENT_SESSION_KEY);
    logger.info('Professor session cleared');
  }

  static getAllSessions(): ProfessorSession[] {
    const stored = localStorage.getItem(this.STORAGE_KEY);
    if (!stored) {return [];}

    try {
      return JSON.parse(stored);
    } catch (error) {
      logger.error('Error parsing professor sessions:', error);
      return [];
    }
  }

  static getDefaultClassCode(): string {
    const current = this.getCurrentProfessorSession();
    return current?.classCode || 'ENT-101'; // Fallback to ENT-101
  }

  static isActiveProfessorSession(): boolean {
    return this.getCurrentProfessorSession() !== null;
  }

  static getProfessorInviteLink(classCode?: string): string {
    const code = classCode || this.getDefaultClassCode();
    const baseUrl = window.location.origin;
    return `${baseUrl}/create?classCode=${code}&type=class`;
  }

  static generateQRCodeData(classCode?: string): string {
    return this.getProfessorInviteLink(classCode);
  }

  // Clean up old sessions (run periodically)
  static cleanupOldSessions(): void {
    const sessions = this.getAllSessions();
    const now = new Date();
    const validSessions = sessions.filter(session => {
      const lastActive = new Date(session.lastActive);
      const hoursDiff = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60);
      return hoursDiff <= this.SESSION_TIMEOUT_HOURS;
    });

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(validSessions));
  }
}