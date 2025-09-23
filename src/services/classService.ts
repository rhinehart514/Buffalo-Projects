import {
  ClassInfo,
  ClassStudent,
  Workspace,
  ClassWorkspace,
  TeacherPermissions,
  ClassAnalytics,
  ProjectStage
} from '../types';
import { MockDataService } from './mockDataService';
import { logger } from '../utils/logger';

// Local Storage keys
const CLASS_STORAGE_KEY = 'buffalo-projects-classes';
const CLASS_WORKSPACES_KEY = 'buffalo-projects-class-workspaces';
const CLASS_STUDENTS_KEY = 'buffalo-projects-class-students';

export class ClassService {
  // Initialize with demo class data for testing
  static initializeDemoClasses(): void {
    const classes = this.getClasses();
    if (classes.length === 0) {
      const demoClass: ClassInfo = {
        id: 'class_demo_1',
        code: 'ENT101-2024',
        name: 'Entrepreneurship 101',
        instructor: 'Dr. Sarah Johnson',
        institution: 'University at Buffalo',
        semester: 'Fall 2024',
        students: [],
        createdAt: new Date().toISOString(),
        currentAssignment: {
          id: 'assign_1',
          title: 'Business Model Canvas Development',
          description: 'Complete your initial BMC with at least 5 sections filled out based on customer discovery interviews.',
          dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 1 week from now
          requirements: [
            'Complete value proposition',
            'Identify customer segments',
            'Document at least 3 key activities'
          ]
        }
      };
      localStorage.setItem(CLASS_STORAGE_KEY, JSON.stringify([demoClass]));
    }
  }
  // Get all classes
  static getClasses(): ClassInfo[] {
    try {
      const stored = localStorage.getItem(CLASS_STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      logger.error('Error loading classes:', error);
      return [];
    }
  }

  // Get class by code
  static getClassByCode(classCode: string): ClassInfo | null {
    const classes = this.getClasses();
    return classes.find(cls => cls.code === classCode) || null;
  }

  // Create new class (for instructors/admins - future feature)
  static createClass(classInfo: Omit<ClassInfo, 'id' | 'createdAt'>): ClassInfo {
    const newClass: ClassInfo = {
      ...classInfo,
      id: this.generateClassId(),
      createdAt: new Date().toISOString(),
    };

    const classes = this.getClasses();
    classes.push(newClass);
    localStorage.setItem(CLASS_STORAGE_KEY, JSON.stringify(classes));

    return newClass;
  }

  // Associate project with class
  static associateProjectWithClass(projectCode: string, classCode: string): boolean {
    try {
      // Check if class exists
      const classInfo = this.getClassByCode(classCode);
      if (!classInfo || !classInfo.isActive) {
        return false;
      }

      // Get current class students
      const students = this.getClassStudents(classCode);
      
      // Check if project already associated
      const existingStudent = students.find(s => s.projectCode === projectCode);
      
      if (existingStudent) {
        // Update last active
        existingStudent.lastActive = new Date().toISOString();
      } else {
        // Add new student
        const newStudent: ClassStudent = {
          projectCode,
          joinedAt: new Date().toISOString(),
          lastActive: new Date().toISOString(),
          projectCount: 1,
          completedAssignments: [],
          isActive: true,
        };
        students.push(newStudent);
      }

      // Save updated students list
      this.saveClassStudents(classCode, students);
      return true;
    } catch (error) {
      logger.error('Error associating project with class:', error);
      return false;
    }
  }

  // Get students in a class
  static getClassStudents(classCode: string): ClassStudent[] {
    try {
      const stored = localStorage.getItem(`${CLASS_STUDENTS_KEY}-${classCode}`);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      logger.error('Error loading class students:', error);
      return [];
    }
  }

  // Save class students
  private static saveClassStudents(classCode: string, students: ClassStudent[]): void {
    localStorage.setItem(`${CLASS_STUDENTS_KEY}-${classCode}`, JSON.stringify(students));
  }

  // Get projects for a class (public ones only)
  static getClassProjects(classCode: string): Workspace[] {
    try {
      const students = this.getClassStudents(classCode);
      const allProjects = this.getAllProjects();
      
      return allProjects.filter(project => 
        project.classCode === classCode && 
        project.isPublic &&
        students.some(s => s.projectCode === project.code)
      );
    } catch (error) {
      logger.error('Error loading class projects:', error);
      return [];
    }
  }

  // Validate class code format and existence
  static validateClassCode(classCode: string): { isValid: boolean; message?: string } {
    if (!classCode || classCode.trim() === '') {
      return { isValid: false, message: 'Class code is required' };
    }

    // Basic format validation (can be customized)
    if (classCode.length < 3) {
      return { isValid: false, message: 'Class code too short' };
    }

    const classInfo = this.getClassByCode(classCode);
    if (!classInfo) {
      return { isValid: false, message: 'Class not found' };
    }

    if (!classInfo.isActive) {
      return { isValid: false, message: 'Class is not active' };
    }

    return { isValid: true };
  }

  // Helper: Generate unique class ID
  private static generateClassId(): string {
    return 'class_' + Date.now() + '_' + Math.random().toString(36).substring(2, 11);
  }

  // Helper: Get all projects (would typically come from project service)
  private static getAllProjects(): Workspace[] {
    try {
      const stored = localStorage.getItem('buffalo-projects-workspaces');
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      logger.error('Error loading projects:', error);
      return [];
    }
  }

  // Initialize with Celine's class (temporary - remove when real admin interface exists)
  static initializeDefaultClasses(): void {
    const existingClasses = this.getClasses();
    
    // Check if Celine's class already exists
    if (!existingClasses.find(cls => cls.code === 'CELINE-ENT-2024')) {
      this.createClass({
        code: 'CELINE-ENT-2024',
        name: "Celine's Entrepreneurship Class",
        instructor: 'Celine',
        semester: 'Fall',
        year: 2024,
        isActive: true,
        allowPublicProjects: true,
        requireProjectSubmission: false,
        maxProjectsPerStudent: 5,
        startDate: '2024-08-01',
        endDate: '2024-12-15',
      });
    }
  }

  // Get class statistics
  static getClassStats(classCode: string): {
    totalStudents: number;
    totalProjects: number;
    publicProjects: number;
    activeStudents: number; // Active in last 7 days
  } {
    const students = this.getClassStudents(classCode);
    const projects = this.getClassProjects(classCode);
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    
    return {
      totalStudents: students.length,
      totalProjects: students.reduce((sum, s) => sum + s.projectCount, 0),
      publicProjects: projects.length,
      activeStudents: students.filter(s => s.lastActive > weekAgo).length,
    };
  }

  // ============ TEACHER ADMIN FEATURES ============

  // Create new class workspace (Teacher Admin)
  static createClassWorkspace(
    name: string, 
    instructor: string, 
    semester: string, 
    year: number
  ): ClassWorkspace {
    const classCode = this.generateClassCode(name, semester, year);
    const teacherCode = this.generateTeacherCode();
    
    const newClassWorkspace: ClassWorkspace = {
      id: this.generateClassId(),
      classCode,
      teacherCode,
      name,
      instructor,
      semester,
      year,
      isActive: true,
      allowPublicProjects: true,
      requireProjectSubmission: false,
      startDate: new Date().toISOString(),
      endDate: new Date(Date.now() + 120 * 24 * 60 * 60 * 1000).toISOString(), // 4 months
      createdAt: new Date().toISOString(),
      permissions: this.getDefaultTeacherPermissions(),
      studentWorkspaces: [],
      assignments: [],
    };

    const classWorkspaces = this.getClassWorkspaces();
    classWorkspaces.push(newClassWorkspace);
    localStorage.setItem(CLASS_WORKSPACES_KEY, JSON.stringify(classWorkspaces));

    return newClassWorkspace;
  }

  // Get all class workspaces
  static getClassWorkspaces(): ClassWorkspace[] {
    try {
      const stored = localStorage.getItem(CLASS_WORKSPACES_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      logger.error('Error loading class workspaces:', error);
      return [];
    }
  }

  // Get class workspace by teacher code
  static getClassWorkspaceByTeacherCode(teacherCode: string): ClassWorkspace | null {
    const classWorkspaces = this.getClassWorkspaces();
    return classWorkspaces.find(cls => cls.teacherCode === teacherCode) || null;
  }

  // Get class workspace by class code
  static getClassWorkspaceByClassCode(classCode: string): ClassWorkspace | null {
    const classWorkspaces = this.getClassWorkspaces();
    return classWorkspaces.find(cls => cls.classCode === classCode) || null;
  }

  // Authenticate teacher with teacher code
  static authenticateTeacher(teacherCode: string): { 
    isValid: boolean; 
    classWorkspace?: ClassWorkspace; 
    message?: string 
  } {
    if (!teacherCode || teacherCode.trim() === '') {
      return { isValid: false, message: 'Teacher code is required' };
    }

    if (!teacherCode.startsWith('BUF-TEACH-')) {
      return { isValid: false, message: 'Invalid teacher code format' };
    }

    const classWorkspace = this.getClassWorkspaceByTeacherCode(teacherCode);
    if (!classWorkspace) {
      return { isValid: false, message: 'Teacher code not found' };
    }

    if (!classWorkspace.isActive) {
      return { isValid: false, message: 'Class is not active' };
    }

    return { isValid: true, classWorkspace };
  }

  // Add student workspace to class
  static addStudentToClass(classCode: string, studentCode: string): boolean {
    try {
      const classWorkspace = this.getClassWorkspaceByClassCode(classCode);
      if (!classWorkspace || !classWorkspace.isActive) {
        return false;
      }

      // Check if student already in class
      if (classWorkspace.studentWorkspaces.includes(studentCode)) {
        return true; // Already added
      }

      // Add student to class
      classWorkspace.studentWorkspaces.push(studentCode);
      
      // Update class workspace
      this.updateClassWorkspace(classWorkspace);

      // Update student record
      const students = this.getClassStudents(classCode);
      const existingStudent = students.find(s => s.projectCode === studentCode);
      
      if (!existingStudent) {
        const newStudent: ClassStudent = {
          projectCode: studentCode,
          joinedAt: new Date().toISOString(),
          lastActive: new Date().toISOString(),
          projectCount: 1,
          completedAssignments: [],
          isActive: true,
        };
        students.push(newStudent);
        this.saveClassStudents(classCode, students);
      }

      return true;
    } catch (error) {
      logger.error('Error adding student to class:', error);
      return false;
    }
  }

  // Get all student workspaces for a class (Teacher view with full access)
  static getStudentWorkspacesForTeacher(classCode: string): Workspace[] {
    try {
      const classWorkspace = this.getClassWorkspaceByClassCode(classCode);
      if (!classWorkspace) {
        return [];
      }

      const allProjects = this.getAllProjects();
      return allProjects.filter(project => 
        classWorkspace.studentWorkspaces.includes(project.code)
      );
    } catch (error) {
      logger.error('Error loading student workspaces for teacher:', error);
      return [];
    }
  }

  // Generate class analytics
  static generateClassAnalytics(classCode: string): ClassAnalytics {
    const classWorkspace = this.getClassWorkspaceByClassCode(classCode);
    const students = this.getClassStudents(classCode);
    const studentWorkspaces = this.getStudentWorkspacesForTeacher(classCode);
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const stageDistribution: Record<ProjectStage, number> = {
      idea: 0,
      research: 0,
      planning: 0,
      building: 0,
      testing: 0,
      launching: 0,
      scaling: 0,
    };

    // Analyze student stages (simplified - in real implementation, would detect from project data)
    students.forEach(student => {
      const stage = student.currentStage || 'idea';
      stageDistribution[stage]++;
    });

    const analytics: ClassAnalytics = {
      totalStudents: students.length,
      activeStudents: students.filter(s => s.lastActive > weekAgo).length,
      totalProjects: studentWorkspaces.length,
      activeProjects: studentWorkspaces.filter(w => w.lastModified > weekAgo).length,
      averagePivots: studentWorkspaces.reduce((sum, w) => sum + w.pivots.length, 0) / Math.max(studentWorkspaces.length, 1),
      averageVersions: studentWorkspaces.reduce((sum, w) => sum + w.versions.length, 0) / Math.max(studentWorkspaces.length, 1),
      engagementScore: Math.min(100, (students.filter(s => s.lastActive > weekAgo).length / Math.max(students.length, 1)) * 100),
      completionRates: {},
      stageDistribution,
      lastWeekActivity: studentWorkspaces.filter(w => w.lastModified > weekAgo).length,
      commonChallenges: [], // Would be populated with AI analysis
    };

    // Cache analytics
    if (classWorkspace) {
      classWorkspace.analytics = analytics;
      classWorkspace.lastAnalyticsUpdate = new Date().toISOString();
      this.updateClassWorkspace(classWorkspace);
    }

    return analytics;
  }

  // Helper: Update class workspace
  private static updateClassWorkspace(classWorkspace: ClassWorkspace): void {
    const classWorkspaces = this.getClassWorkspaces();
    const index = classWorkspaces.findIndex(cls => cls.id === classWorkspace.id);
    if (index !== -1) {
      classWorkspaces[index] = classWorkspace;
      localStorage.setItem(CLASS_WORKSPACES_KEY, JSON.stringify(classWorkspaces));
    }
  }

  // Helper: Generate class code
  private static generateClassCode(name: string, semester: string, year: number): string {
    const namePrefix = name.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase();
    const semesterPrefix = semester.slice(0, 3).toUpperCase();
    return `BUF-CLASS-${semesterPrefix}${year}-${namePrefix}`;
  }

  // Helper: Generate teacher code
  private static generateTeacherCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = 'BUF-TEACH-';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  // Helper: Default teacher permissions
  private static getDefaultTeacherPermissions(): TeacherPermissions {
    return {
      canViewAllStudentWork: true,
      canEditStudentProjects: false,
      canCreateAssignments: true,
      canExportClassData: true,
      canManageStudentAccess: true,
      canViewPrivateNotes: true,
    };
  }

  // Initialize default teacher class (for demo)
  static initializeDefaultTeacherClass(): ClassWorkspace {
    const existingClasses = this.getClassWorkspaces();

    // Check if rich demo class already exists
    const existingDemo = existingClasses.find(cls => cls.teacherCode === 'BUF-TEACH-DEMO01');
    if (existingDemo) {
      return existingDemo;
    }

    // Initialize rich mock data
    return MockDataService.initializeMockData();
  }

  // ============ PROJECT SUBMISSION FEATURES ============

  // Add project submission
  static addProjectSubmission(classCode: string, submission: ProjectSubmission): boolean {
    try {
      const submissionsKey = `buffalo-class-submissions-${classCode}`;
      const existingSubmissions = this.getProjectSubmissions(classCode);

      // Remove any existing submission for this project
      const filteredSubmissions = existingSubmissions.filter(
        s => s.projectCode !== submission.projectCode
      );

      // Add new submission
      filteredSubmissions.push(submission);

      localStorage.setItem(submissionsKey, JSON.stringify(filteredSubmissions));

      logger.info('Project submission added:', submission);
      return true;
    } catch (error) {
      logger.error('Error adding project submission:', error);
      return false;
    }
  }

  // Get project submissions for a class
  static getProjectSubmissions(classCode: string): ProjectSubmission[] {
    try {
      const submissionsKey = `buffalo-class-submissions-${classCode}`;
      const stored = localStorage.getItem(submissionsKey);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      logger.error('Error loading project submissions:', error);
      return [];
    }
  }

  // Get specific project submission
  static getProjectSubmission(classCode: string, projectCode: string): ProjectSubmission | null {
    const submissions = this.getProjectSubmissions(classCode);
    return submissions.find(s => s.projectCode === projectCode) || null;
  }

  // Get class by code (for new simplified classes)
  static getClass(classCode: string): ClassInfo | null {
    // First check new class workspaces
    const classWorkspace = this.getClassWorkspaceByClassCode(classCode);
    if (classWorkspace) {
      return {
        id: classWorkspace.id,
        code: classWorkspace.classCode,
        name: classWorkspace.name,
        instructor: classWorkspace.instructor,
        institution: '', // Not stored in class workspace
        semester: classWorkspace.semester,
        year: classWorkspace.year,
        students: [],
        createdAt: classWorkspace.createdAt,
        isActive: classWorkspace.isActive,
        allowPublicProjects: classWorkspace.allowPublicProjects,
        requireProjectSubmission: classWorkspace.requireProjectSubmission,
        maxProjectsPerStudent: 5, // Default
        startDate: classWorkspace.startDate,
        endDate: classWorkspace.endDate
      };
    }

    // Fallback to old class system
    return this.getClassByCode(classCode);
  }
}

// Type for project submissions
interface ProjectSubmission {
  id: string;
  projectCode: string;
  studentName: string;
  classCode: string;
  submittedAt: string;
  status: 'submitted' | 'reviewed' | 'needs_revision';
  tools: {
    businessModelCanvas?: {
      completeness: number;
      lastModified: string;
    };
    leanCanvas?: {
      completeness: number;
      lastModified: string;
    };
    journal: {
      entryCount: number;
      lastEntry?: string;
    };
    mvpPlan?: {
      featureCount: number;
      lastModified: string;
    };
    interviews?: {
      interviewCount: number;
      lastInterview?: string;
    };
  };
  snapshot: {
    projectName: string;
    description: string;
    lastModified: string;
    version: number;
  };
  professorFeedback?: {
    comment: string;
    rating?: number;
    providedAt: string;
  };
}