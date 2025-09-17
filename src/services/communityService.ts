// Community validation and engagement service

export interface ProjectStats {
  projectCode: string;
  upvotes: number;
  upvoters: string[]; // User IDs or session IDs
  views: number;
  promoted: boolean;
  promotedDate?: string;
  endorsements: number;
  endorsers: string[]; // Mentor IDs
  comments: ProjectComment[];
}

export interface ProjectComment {
  id: string;
  projectCode: string;
  authorId: string;
  authorName: string;
  content: string;
  timestamp: string;
  isMentor?: boolean;
}

export interface UserActivity {
  sessionId: string;
  upvotedProjects: string[];
  viewedProjects: string[];
  endorsedProjects: string[]; // For mentors
}

const PROJECT_STATS_KEY = 'buffalo-project-stats';
const USER_ACTIVITY_KEY = 'buffalo-user-activity';
const FEATURED_PROJECTS_KEY = 'buffalo-featured-projects';

export class CommunityService {
  // Get or create user session
  static getUserSession(): string {
    let sessionId = localStorage.getItem('buffalo-session-id');
    if (!sessionId) {
      sessionId = `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem('buffalo-session-id', sessionId);
    }
    return sessionId;
  }

  // Get user activity
  static getUserActivity(): UserActivity {
    const sessionId = this.getUserSession();
    const stored = localStorage.getItem(USER_ACTIVITY_KEY);
    const activities = stored ? JSON.parse(stored) : {};
    
    if (!activities[sessionId]) {
      activities[sessionId] = {
        sessionId,
        upvotedProjects: [],
        viewedProjects: [],
        endorsedProjects: []
      };
    }
    
    return activities[sessionId];
  }

  // Save user activity
  static saveUserActivity(activity: UserActivity): void {
    const stored = localStorage.getItem(USER_ACTIVITY_KEY);
    const activities = stored ? JSON.parse(stored) : {};
    activities[activity.sessionId] = activity;
    localStorage.setItem(USER_ACTIVITY_KEY, JSON.stringify(activities));
  }

  // Get project stats
  static getProjectStats(projectCode: string): ProjectStats {
    const allStats = this.getAllProjectStats();
    let stats = allStats[projectCode];
    
    if (!stats) {
      stats = {
        projectCode,
        upvotes: 0,
        upvoters: [],
        views: 0,
        promoted: false,
        endorsements: 0,
        endorsers: [],
        comments: []
      };
      allStats[projectCode] = stats;
      this.saveAllProjectStats(allStats);
    }
    
    return stats;
  }

  // Get all project stats
  static getAllProjectStats(): Record<string, ProjectStats> {
    const stored = localStorage.getItem(PROJECT_STATS_KEY);
    return stored ? JSON.parse(stored) : {};
  }

  // Save all project stats
  static saveAllProjectStats(stats: Record<string, ProjectStats>): void {
    localStorage.setItem(PROJECT_STATS_KEY, JSON.stringify(stats));
  }

  // Toggle project upvote (wrapper for upvoteProject)
  static toggleProjectUpvote(projectCode: string): void {
    this.upvoteProject(projectCode);
  }

  // Upvote a project
  static upvoteProject(projectCode: string): { success: boolean; message: string; newCount: number } {
    const sessionId = this.getUserSession();
    const userActivity = this.getUserActivity();
    const stats = this.getProjectStats(projectCode);
    
    // Check if already upvoted
    if (stats.upvoters.includes(sessionId)) {
      // Remove upvote
      stats.upvoters = stats.upvoters.filter(id => id !== sessionId);
      stats.upvotes = Math.max(0, stats.upvotes - 1);
      userActivity.upvotedProjects = userActivity.upvotedProjects.filter(code => code !== projectCode);
      
      const allStats = this.getAllProjectStats();
      allStats[projectCode] = stats;
      this.saveAllProjectStats(allStats);
      this.saveUserActivity(userActivity);
      
      return {
        success: true,
        message: 'Upvote removed',
        newCount: stats.upvotes
      };
    } else {
      // Add upvote
      stats.upvoters.push(sessionId);
      stats.upvotes += 1;
      userActivity.upvotedProjects.push(projectCode);
      
      const allStats = this.getAllProjectStats();
      allStats[projectCode] = stats;
      this.saveAllProjectStats(allStats);
      this.saveUserActivity(userActivity);
      
      return {
        success: true,
        message: 'Project upvoted!',
        newCount: stats.upvotes
      };
    }
  }

  // Record project view
  static recordProjectView(projectCode: string): void {
    const sessionId = this.getUserSession();
    const userActivity = this.getUserActivity();
    const stats = this.getProjectStats(projectCode);
    
    // Only count unique views per session
    if (!userActivity.viewedProjects.includes(projectCode)) {
      stats.views += 1;
      userActivity.viewedProjects.push(projectCode);
      
      const allStats = this.getAllProjectStats();
      allStats[projectCode] = stats;
      this.saveAllProjectStats(allStats);
      this.saveUserActivity(userActivity);
    }
  }

  // Promote/feature a project (admin/mentor function)
  static promoteProject(projectCode: string, promote: boolean = true): boolean {
    const stats = this.getProjectStats(projectCode);
    stats.promoted = promote;
    stats.promotedDate = promote ? new Date().toISOString() : undefined;
    
    const allStats = this.getAllProjectStats();
    allStats[projectCode] = stats;
    this.saveAllProjectStats(allStats);
    
    // Update featured projects list
    const featured = this.getFeaturedProjects();
    if (promote) {
      if (!featured.includes(projectCode)) {
        featured.push(projectCode);
      }
    } else {
      const index = featured.indexOf(projectCode);
      if (index > -1) {
        featured.splice(index, 1);
      }
    }
    localStorage.setItem(FEATURED_PROJECTS_KEY, JSON.stringify(featured));
    
    return true;
  }

  // Get featured projects
  static getFeaturedProjects(): string[] {
    const stored = localStorage.getItem(FEATURED_PROJECTS_KEY);
    return stored ? JSON.parse(stored) : [];
  }

  // Endorse a project (mentor function)
  static endorseProject(projectCode: string, mentorId: string): boolean {
    const stats = this.getProjectStats(projectCode);
    
    if (!stats.endorsers.includes(mentorId)) {
      stats.endorsers.push(mentorId);
      stats.endorsements += 1;
      
      const allStats = this.getAllProjectStats();
      allStats[projectCode] = stats;
      this.saveAllProjectStats(allStats);
      
      return true;
    }
    
    return false;
  }

  // Add comment to project
  static addComment(
    projectCode: string, 
    content: string, 
    authorName: string, 
    isMentor: boolean = false
  ): ProjectComment {
    const comment: ProjectComment = {
      id: `comment-${Date.now()}`,
      projectCode,
      authorId: this.getUserSession(),
      authorName,
      content,
      timestamp: new Date().toISOString(),
      isMentor
    };
    
    const stats = this.getProjectStats(projectCode);
    stats.comments.push(comment);
    
    const allStats = this.getAllProjectStats();
    allStats[projectCode] = stats;
    this.saveAllProjectStats(allStats);
    
    return comment;
  }

  // Get trending projects (most upvoted in last 7 days)
  static getTrendingProjects(limit: number = 5): string[] {
    const allStats = this.getAllProjectStats();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    return Object.values(allStats)
      .filter(stats => stats.upvotes > 0)
      .sort((a, b) => b.upvotes - a.upvotes)
      .slice(0, limit)
      .map(stats => stats.projectCode);
  }

  // Get most viewed projects
  static getMostViewedProjects(limit: number = 5): string[] {
    const allStats = this.getAllProjectStats();
    
    return Object.values(allStats)
      .filter(stats => stats.views > 0)
      .sort((a, b) => b.views - a.views)
      .slice(0, limit)
      .map(stats => stats.projectCode);
  }

  // Check if user has upvoted a project
  static hasUserUpvoted(projectCode: string): boolean {
    const userActivity = this.getUserActivity();
    return userActivity.upvotedProjects.includes(projectCode);
  }

  // Calculate total community points for a user
  static getUserCommunityPoints(userProjectCodes: string[]): number {
    let totalPoints = 0;
    
    userProjectCodes.forEach(code => {
      const stats = this.getProjectStats(code);
      
      // 5 points per upvote
      totalPoints += stats.upvotes * 5;
      
      // 50 points if promoted
      if (stats.promoted) totalPoints += 50;
      
      // 25 points per endorsement
      totalPoints += stats.endorsements * 25;
      
      // 1 point per 10 views
      totalPoints += Math.floor(stats.views / 10);
    });
    
    return totalPoints;
  }
}