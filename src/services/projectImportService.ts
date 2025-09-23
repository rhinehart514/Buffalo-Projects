import { Workspace } from '../types';
import { ProjectService } from './projectService';
import { logger } from '../utils/logger';

interface GitHubRepo {
  name: string;
  description: string;
  language: string;
  topics: string[];
  homepage: string;
  html_url: string;
  created_at: string;
  updated_at: string;
  has_issues: boolean;
  open_issues_count: number;
  stargazers_count: number;
  forks_count: number;
  watchers_count: number;
  size: number;
  default_branch: string;
  license?: {
    key: string;
    name: string;
  };
}

interface ProjectImportData {
  source: 'github' | 'url' | 'manual';
  projectName: string;
  description: string;
  githubUrl?: string;
  liveUrl?: string;
  techStack?: string[];
  features?: string[];
  targetAudience?: string;
  problemSolved?: string;
}

type ProjectMaturity = 'student' | 'startup' | 'opensource' | 'enterprise';

interface ProjectClassification {
  maturity: ProjectMaturity;
  confidence: number;
  signals: string[];
  recommendedView: 'canvas' | 'showcase';
}

class ProjectImportService {
  /**
   * Detect project maturity level based on various signals
   */
  static detectProjectMaturity(data: {
    stars?: number;
    forks?: number;
    contributors?: number;
    hasLiveUrl?: boolean;
    repoAge?: number; // in days
    commits?: number;
    hasLicense?: boolean;
    hasDocumentation?: boolean;
    npmDownloads?: number;
  }): ProjectClassification {
    const signals: string[] = [];
    let score = 0;

    // GitHub popularity signals
    if (data.stars !== undefined) {
      if (data.stars > 1000) {
        score += 30;
        signals.push('1000+ GitHub stars');
      } else if (data.stars > 100) {
        score += 20;
        signals.push('100+ GitHub stars');
      } else if (data.stars > 10) {
        score += 10;
        signals.push('10+ GitHub stars');
      }
    }

    // Community signals
    if (data.contributors !== undefined) {
      if (data.contributors > 10) {
        score += 20;
        signals.push('Active contributor community');
      } else if (data.contributors > 3) {
        score += 10;
        signals.push('Multiple contributors');
      }
    }

    // Production signals
    if (data.hasLiveUrl) {
      score += 15;
      signals.push('Has live deployment');
    }

    if (data.npmDownloads && data.npmDownloads > 1000) {
      score += 25;
      signals.push('1000+ npm downloads');
    }

    if (data.hasLicense) {
      score += 10;
      signals.push('Open source license');
    }

    if (data.hasDocumentation) {
      score += 10;
      signals.push('Has documentation');
    }

    // Age and activity
    if (data.repoAge !== undefined && data.repoAge > 180) {
      score += 10;
      signals.push('Mature project (6+ months)');
    }

    // Determine classification
    let maturity: ProjectMaturity;
    let recommendedView: 'canvas' | 'showcase';

    if (score >= 60) {
      maturity = 'opensource';
      recommendedView = 'showcase';
    } else if (score >= 40) {
      maturity = 'startup';
      recommendedView = 'showcase';
    } else if (score >= 20) {
      maturity = 'startup';
      recommendedView = 'canvas';
    } else {
      maturity = 'student';
      recommendedView = 'canvas';
    }

    return {
      maturity,
      confidence: Math.min(score, 100),
      signals,
      recommendedView
    };
  }
  /**
   * Import project from GitHub repository
   */
  static async importFromGitHub(repoUrl: string): Promise<ProjectImportData | null> {
    try {
      // Extract owner and repo from URL
      const urlParts = repoUrl.replace('https://github.com/', '').split('/');
      if (urlParts.length < 2) {
        throw new Error('Invalid GitHub URL');
      }
      
      const [owner, repo] = urlParts;
      
      // Fetch repo data from GitHub API
      const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`);
      if (!response.ok) {
        throw new Error('Failed to fetch repository data');
      }
      
      const repoData: GitHubRepo = await response.json();
      
      // Extract README for more context
      let readmeContent = '';
      try {
        const readmeResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/readme`);
        if (readmeResponse.ok) {
          const readmeData = await readmeResponse.json();
          const decodedContent = atob(readmeData.content);
          readmeContent = decodedContent.substring(0, 2000); // First 2000 chars
        }
      } catch {
        // README fetch is optional
      }
      
      // Extract tech stack from languages
      const techStack: string[] = [];
      if (repoData.language) {
        techStack.push(repoData.language);
      }
      
      // Try to extract more languages
      try {
        const langResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/languages`);
        if (langResponse.ok) {
          const languages = await langResponse.json();
          Object.keys(languages).forEach(lang => {
            if (!techStack.includes(lang)) {
              techStack.push(lang);
            }
          });
        }
      } catch {
        // Language fetch is optional
      }
      
      // Parse features from README or topics
      const features = this.extractFeaturesFromContent(readmeContent, repoData.topics);
      
      // Try to identify target audience and problem
      const { targetAudience, problemSolved } = this.extractBusinessContext(
        readmeContent,
        repoData.description || ''
      );
      
      return {
        source: 'github',
        projectName: repoData.name.replace(/-/g, ' ').replace(/_/g, ' '),
        description: repoData.description || '',
        githubUrl: repoData.html_url,
        liveUrl: repoData.homepage || undefined,
        techStack,
        features,
        targetAudience,
        problemSolved
      };
      
    } catch (error) {
      logger.error('Failed to import from GitHub:', error);
      return null;
    }
  }
  
  /**
   * Import project from a live URL
   */
  static async importFromUrl(url: string): Promise<ProjectImportData | null> {
    try {
      // For now, just extract basic info
      // In production, you'd want to scrape meta tags, analyze content, etc.
      const urlObj = new URL(url);
      const projectName = urlObj.hostname.replace('www.', '').split('.')[0];
      
      return {
        source: 'url',
        projectName: projectName,
        description: `Project hosted at ${url}`,
        liveUrl: url,
        techStack: [],
        features: [],
        targetAudience: undefined,
        problemSolved: undefined
      };
    } catch (error) {
      logger.error('Failed to import from URL:', error);
      return null;
    }
  }
  
  /**
   * Create a new workspace from imported data
   */
  static async createWorkspaceFromImport(importData: ProjectImportData, classCode?: string): Promise<Workspace> {
    // Create base workspace
    const workspace = await ProjectService.createWorkspace(
      importData.projectName,
      importData.description,
      classCode
    );
    
    // Pre-populate with imported data
    if (importData.githubUrl || importData.liveUrl) {
      workspace.publicLink = importData.liveUrl || importData.githubUrl;
    }
    
    // Add initial context notes from import
    if (importData.techStack && importData.techStack.length > 0) {
      workspace.contextNotes.push({
        id: 'tech_' + Date.now(),
        title: 'Technology Stack',
        content: `Technologies used: ${importData.techStack.join(', ')}`,
        category: 'technical',
        createdAt: new Date().toISOString(),
        tags: ['tech-stack', 'imported']
      });
    }
    
    if (importData.features && importData.features.length > 0) {
      workspace.contextNotes.push({
        id: 'features_' + Date.now(),
        title: 'Existing Features',
        content: importData.features.join('\n'),
        category: 'feature',
        createdAt: new Date().toISOString(),
        tags: ['features', 'imported']
      });
    }
    
    if (importData.targetAudience) {
      workspace.bmcData.customerSegments = importData.targetAudience;
      workspace.contextNotes.push({
        id: 'audience_' + Date.now(),
        title: 'Target Audience',
        content: importData.targetAudience,
        category: 'customer',
        createdAt: new Date().toISOString(),
        tags: ['audience', 'imported']
      });
    }
    
    if (importData.problemSolved) {
      workspace.bmcData.valuePropositions = importData.problemSolved;
    }
    
    // Add import journal entry
    workspace.journal.push({
      id: 'import_' + Date.now(),
      timestamp: new Date().toISOString(),
      content: `🚀 Project imported from ${importData.source === 'github' ? 'GitHub' : importData.source}!\n\n` +
               `Source: ${importData.githubUrl || importData.liveUrl || 'Manual entry'}\n` +
               `Tech Stack: ${importData.techStack?.join(', ') || 'Not specified'}\n\n` +
               `Next steps:\n` +
               `1. Review and complete the Business Model Canvas\n` +
               `2. Document customer interviews and feedback\n` +
               `3. Plan future features and improvements`
    });
    
    // Save and return
    ProjectService.saveWorkspace(workspace);
    return workspace;
  }
  
  /**
   * Extract features from README content
   */
  private static extractFeaturesFromContent(content: string, topics: string[]): string[] {
    const features: string[] = [];
    
    // Look for features section in README
    const featurePatterns = [
      /## Features\n([\s\S]*?)(?:\n##|\n#|$)/i,
      /### Features\n([\s\S]*?)(?:\n###|\n##|\n#|$)/i,
      /\*\*Features\*\*\n([\s\S]*?)(?:\n\*\*|\n##|\n#|$)/i
    ];
    
    for (const pattern of featurePatterns) {
      const match = content.match(pattern);
      if (match) {
        const featureText = match[1];
        const lines = featureText.split('\n');
        lines.forEach(line => {
          const cleaned = line.replace(/^[-*+]\s*/, '').trim();
          if (cleaned && cleaned.length > 3 && cleaned.length < 100) {
            features.push(cleaned);
          }
        });
        break;
      }
    }
    
    // If no features found, use topics as features
    if (features.length === 0 && topics.length > 0) {
      topics.forEach(topic => {
        features.push(topic.replace(/-/g, ' '));
      });
    }
    
    return features.slice(0, 10); // Max 10 features
  }
  
  /**
   * Extract business context from content
   */
  private static extractBusinessContext(
    readmeContent: string,
    description: string
  ): { targetAudience?: string; problemSolved?: string } {
    let targetAudience: string | undefined;
    let problemSolved: string | undefined;
    
    // Look for problem/solution patterns
    const problemPatterns = [
      /problem[s]?[:]\s*(.*?)(?:\n|\.|$)/i,
      /solve[s]?[:]\s*(.*?)(?:\n|\.|$)/i,
      /why.*?[:]\s*(.*?)(?:\n|\.|$)/i
    ];
    
    for (const pattern of problemPatterns) {
      const match = (readmeContent + ' ' + description).match(pattern);
      if (match && match[1]) {
        problemSolved = match[1].trim();
        break;
      }
    }
    
    // Look for audience patterns
    const audiencePatterns = [
      /for\s+(developers|designers|students|businesses|users|teams|companies)/i,
      /target[s]?[:]\s*(.*?)(?:\n|\.|$)/i,
      /built for\s+(.*?)(?:\n|\.|$)/i
    ];
    
    for (const pattern of audiencePatterns) {
      const match = (readmeContent + ' ' + description).match(pattern);
      if (match && match[1]) {
        targetAudience = match[1].trim();
        break;
      }
    }
    
    // Fallback: use description if it's meaningful
    if (!problemSolved && description.length > 20) {
      problemSolved = description;
    }
    
    return { targetAudience, problemSolved };
  }
  
  /**
   * Analyze existing project and suggest business model elements
   */
  static analyzeProjectForBusinessModel(workspace: Workspace): {
    suggestions: Record<string, string>;
    insights: string[];
  } {
    const suggestions: Record<string, string> = {};
    const insights: string[] = [];
    
    // Analyze tech stack for revenue model suggestions
    const techNotes = workspace.contextNotes.filter(n => n.category === 'technical');
    if (techNotes.length > 0) {
      const techContent = techNotes.map(n => n.content).join(' ').toLowerCase();
      
      if (techContent.includes('react') || techContent.includes('vue') || techContent.includes('angular')) {
        suggestions.keyActivities = 'Frontend development, UI/UX optimization, Performance monitoring';
        insights.push('Web-based project detected - consider SaaS or freemium model');
      }
      
      if (techContent.includes('node') || techContent.includes('python') || techContent.includes('java')) {
        suggestions.keyResources = 'Backend infrastructure, API services, Database systems';
        insights.push('Backend detected - ensure scalability planning');
      }
      
      if (techContent.includes('ai') || techContent.includes('ml') || techContent.includes('machine learning')) {
        suggestions.valuePropositions = 'AI-powered automation, Intelligent insights, Predictive capabilities';
        suggestions.revenueStreams = 'Usage-based pricing, API access fees, Premium AI features';
        insights.push('AI/ML components found - highlight unique algorithms as competitive advantage');
      }
    }
    
    // Analyze features for value prop
    const featureNotes = workspace.contextNotes.filter(n => n.category === 'feature');
    if (featureNotes.length > 0) {
      const features = featureNotes.map(n => n.content).join(' ');
      if (features.length > 50) {
        suggestions.keyActivities = (suggestions.keyActivities || '') + ', Feature development, User testing';
        insights.push('Multiple features documented - prioritize MVP features');
      }
    }
    
    // Check if there's a live URL
    if (workspace.publicLink) {
      suggestions.channels = 'Web platform, Direct URL access, SEO/Content marketing';
      insights.push('Live project detected - gather user analytics for validation');
    }
    
    // Default suggestions if none exist
    if (Object.keys(suggestions).length === 0) {
      suggestions.customerSegments = 'Define your primary user group';
      suggestions.valuePropositions = 'What unique value does your project provide?';
      suggestions.channels = 'How will users discover and access your project?';
      insights.push('Start by defining your target customer and their main problem');
    }
    
    return { suggestions, insights };
  }
}

export default ProjectImportService;