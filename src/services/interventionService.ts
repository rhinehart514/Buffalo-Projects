import { Workspace } from '../types';
import { logger } from '../utils/logger';

export interface StudentRisk {
  workspaceCode: string;
  studentName: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  riskFactors: string[];
  recommendations: string[];
  lastActivity: string;
  daysInactive: number;
  completionPercentage: number;
  interventionHistory: Intervention[];
}

export interface Intervention {
  id: string;
  type: 'EMAIL' | 'MEETING' | 'FEEDBACK' | 'OFFICE_HOURS';
  message: string;
  createdAt: string;
  professorNotes: string;
  studentResponse?: string;
  isResolved: boolean;
}

export class InterventionService {

  static analyzeStudentRisk(workspace: Workspace): StudentRisk {
    const now = new Date();
    const lastModified = new Date(workspace.lastModified);
    const daysInactive = Math.floor((now.getTime() - lastModified.getTime()) / (1000 * 60 * 60 * 24));

    // Calculate completion percentage
    const bmcFields = Object.values(workspace.bmcData || {});
    const completedFields = bmcFields.filter(field => field && field.toString().trim().length > 0).length;
    const completionPercentage = Math.round((completedFields / 9) * 100);

    // Risk factors analysis
    const riskFactors: string[] = [];
    let riskLevel: StudentRisk['riskLevel'] = 'LOW';

    // Inactivity risk
    if (daysInactive > 14) {
      riskFactors.push(`No activity for ${daysInactive} days`);
      riskLevel = 'CRITICAL';
    } else if (daysInactive > 7) {
      riskFactors.push(`Inactive for ${daysInactive} days`);
      riskLevel = daysInactive > 10 ? 'HIGH' : 'MEDIUM';
    }

    // Completion risk
    if (completionPercentage < 20 && daysInactive > 3) {
      riskFactors.push('Very low completion rate');
      riskLevel = riskLevel === 'CRITICAL' ? 'CRITICAL' : 'HIGH';
    } else if (completionPercentage < 50 && daysInactive > 5) {
      riskFactors.push('Below average progress');
      riskLevel = riskLevel === 'CRITICAL' ? 'CRITICAL' : 'MEDIUM';
    }

    // Engagement risk
    const journalEntries = workspace.journal?.length || 0;
    if (journalEntries === 0 && daysInactive > 2) {
      riskFactors.push('No reflection entries');
      riskLevel = riskLevel === 'LOW' ? 'MEDIUM' : riskLevel;
    }

    // Pivot risk (lack of iteration)
    const pivots = workspace.pivots?.length || 0;
    const daysSinceCreation = Math.floor((now.getTime() - new Date(workspace.createdAt).getTime()) / (1000 * 60 * 60 * 24));
    if (pivots === 0 && daysSinceCreation > 14) {
      riskFactors.push('No pivots or iterations');
      riskLevel = riskLevel === 'LOW' ? 'MEDIUM' : riskLevel;
    }

    // Generate recommendations
    const recommendations = this.generateRecommendations(riskFactors, workspace);

    return {
      workspaceCode: workspace.code,
      studentName: workspace.projectName || 'Unknown Student',
      riskLevel,
      riskFactors,
      recommendations,
      lastActivity: workspace.lastModified,
      daysInactive,
      completionPercentage,
      interventionHistory: this.getInterventionHistory(workspace.code)
    };
  }

  static generateRecommendations(riskFactors: string[], _workspace: Workspace): string[] {
    const recommendations: string[] = [];

    if (riskFactors.some(f => f.includes('No activity'))) {
      recommendations.push('Send check-in email immediately');
      recommendations.push('Schedule mandatory office hours');
    }

    if (riskFactors.some(f => f.includes('low completion'))) {
      recommendations.push('Provide canvas completion workshop');
      recommendations.push('Pair with successful peer mentor');
    }

    if (riskFactors.some(f => f.includes('No reflection'))) {
      recommendations.push('Require weekly journal entries');
      recommendations.push('Provide reflection prompts');
    }

    if (riskFactors.some(f => f.includes('No pivots'))) {
      recommendations.push('Challenge core assumptions');
      recommendations.push('Assign customer interview homework');
    }

    if (recommendations.length === 0) {
      recommendations.push('Continue monitoring progress');
    }

    return recommendations;
  }

  static getInterventionHistory(workspaceCode: string): Intervention[] {
    const stored = localStorage.getItem(`interventions_${workspaceCode}`);
    return stored ? JSON.parse(stored) : [];
  }

  static saveIntervention(workspaceCode: string, intervention: Omit<Intervention, 'id' | 'createdAt'>): Intervention {
    const newIntervention: Intervention = {
      ...intervention,
      id: `int_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString()
    };

    const history = this.getInterventionHistory(workspaceCode);
    history.push(newIntervention);

    localStorage.setItem(`interventions_${workspaceCode}`, JSON.stringify(history));
    logger.debug(`Intervention saved for ${workspaceCode}`, newIntervention);

    return newIntervention;
  }

  static getCriticalStudents(workspaces: Workspace[]): StudentRisk[] {
    return workspaces
      .map(ws => this.analyzeStudentRisk(ws))
      .filter(risk => risk.riskLevel === 'CRITICAL' || risk.riskLevel === 'HIGH')
      .sort((a, b) => {
        const riskOrder = { 'CRITICAL': 4, 'HIGH': 3, 'MEDIUM': 2, 'LOW': 1 };
        return riskOrder[b.riskLevel] - riskOrder[a.riskLevel];
      });
  }

  static generateEmailTemplate(risk: StudentRisk): string {
    const templates = {
      CRITICAL: `Hi ${risk.studentName},

I noticed you haven't updated your entrepreneurship project in ${risk.daysInactive} days. This puts you at risk of falling behind in the course.

Let's schedule a quick check-in this week to get you back on track. I'm here to help!

Your current progress: ${risk.completionPercentage}% complete
Project: ${risk.workspaceCode}

Please reply with your availability for office hours.

Best,
Professor`,

      HIGH: `Hi ${risk.studentName},

I wanted to check in on your entrepreneurship project progress. I see some areas where we could help you accelerate your learning.

Current status: ${risk.completionPercentage}% complete
Last update: ${Math.floor((Date.now() - new Date(risk.lastActivity).getTime()) / (1000 * 60 * 60 * 24))} days ago

Would you like to discuss your project during office hours this week?

Best,
Professor`,

      MEDIUM: `Hi ${risk.studentName},

Your project is progressing, but I have some suggestions that could help you get even more value from the experience.

Let me know if you'd like to chat about your entrepreneurial journey!

Best,
Professor`,

      LOW: `Hi ${risk.studentName},

Great work on your project! Keep up the momentum.

Best,
Professor`
    };

    return templates[risk.riskLevel] || templates.MEDIUM;
  }

  static scheduleOfficeHours(studentRisk: StudentRisk, timeSlot: string, notes: string): Intervention {
    return this.saveIntervention(studentRisk.workspaceCode, {
      type: 'OFFICE_HOURS',
      message: `Office hours scheduled for ${timeSlot}`,
      professorNotes: notes,
      isResolved: false
    });
  }
}