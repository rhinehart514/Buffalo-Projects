import { Workspace } from '../types';
import { ProjectService } from './projectService';
import ProjectImportService from './projectImportService';
import FreeAIService from './aiService';
import { logger } from '../utils/logger';

export interface ImportSource {
  type: 'github' | 'gitlab' | 'bitbucket' | 'website' | 'notion' | 'figma' | 'pitch' | 'video' | 'pdf' | 'linkedin' | 'devpost';
  url?: string;
  file?: File;
  content?: string;
}

export interface RichContext {
  // Project Identity
  name: string;
  tagline?: string;
  description: string;
  logo?: string;
  website?: string;
  
  // Technical Context
  techStack?: string[];
  architecture?: string;
  deploymentUrl?: string;
  apiDocs?: string;
  
  // Business Context
  problemStatement?: string;
  solution?: string;
  targetMarket?: string;
  competitors?: string[];
  uniqueValue?: string;
  businessModel?: string;
  
  // Team & Story
  founders?: Array<{
    name: string;
    role: string;
    linkedin?: string;
  }>;
  story?: string;
  milestones?: Array<{
    date: string;
    achievement: string;
  }>;
  
  // Traction
  users?: number;
  revenue?: string;
  growth?: string;
  testimonials?: string[];
  
  // Media
  screenshots?: string[];
  demoVideo?: string;
  pitchDeck?: string;
  pressLinks?: string[];
  
  // Validation
  customerInterviews?: number;
  pivotHistory?: string[];
  learnings?: string[];
}

class EnhancedImportService {
  /**
   * Import from various sources
   */
  static async importFromSource(source: ImportSource): Promise<RichContext | null> {
    switch (source.type) {
      case 'github':
      case 'gitlab':
      case 'bitbucket':
        return this.importFromGit(source.url!, source.type);
      
      case 'website':
        return this.importFromWebsite(source.url!);
      
      case 'notion':
        return this.importFromNotion(source.url!);
      
      case 'figma':
        return this.importFromFigma(source.url!);
      
      case 'pitch':
        return this.importFromPitchDeck(source.file || source.url!);
      
      case 'video':
        return this.importFromVideo(source.url!);
      
      case 'pdf':
        return this.importFromPDF(source.file!);
      
      case 'linkedin':
        return this.importFromLinkedIn(source.url!);
      
      case 'devpost':
        return this.importFromDevpost(source.url!);
      
      default:
        return null;
    }
  }
  
  /**
   * Import from Git repositories (GitHub, GitLab, Bitbucket)
   */
  private static async importFromGit(url: string, platform: string): Promise<RichContext | null> {
    try {
      // Extract repo info
      const urlParts = url.split('/');
      const repoName = urlParts[urlParts.length - 1].replace('.git', '');
      const owner = urlParts[urlParts.length - 2];
      
      // Get README, package.json, etc.
      const context: RichContext = {
        name: repoName.replace(/-/g, ' ').replace(/_/g, ' '),
        description: '',
        techStack: []
      };
      
      // Platform-specific API calls
      if (platform === 'github') {
        const response = await fetch(`https://api.github.com/repos/${owner}/${repoName}`);
        if (response.ok) {
          const data = await response.json();
          context.description = data.description || '';
          context.website = data.homepage || '';
          
          // Get languages
          const langResponse = await fetch(`https://api.github.com/repos/${owner}/${repoName}/languages`);
          if (langResponse.ok) {
            const languages = await langResponse.json();
            context.techStack = Object.keys(languages);
          }
          
          // Try to get README
          const readmeResponse = await fetch(`https://api.github.com/repos/${owner}/${repoName}/readme`);
          if (readmeResponse.ok) {
            const readmeData = await readmeResponse.json();
            const content = atob(readmeData.content);
            
            // Extract sections from README
            context.problemStatement = this.extractSection(content, ['problem', 'challenge', 'why']);
            context.solution = this.extractSection(content, ['solution', 'how', 'approach']);
            context.milestones = this.extractMilestones(content);
          }
        }
      }
      
      return context;
    } catch (error) {
      logger.error('Git import failed:', error);
      return null;
    }
  }
  
  /**
   * Import from live website
   */
  private static async importFromWebsite(url: string): Promise<RichContext | null> {
    try {
      // Use AI to analyze the website
      const prompt = `Analyze this website and extract:
        - Company/project name
        - Tagline
        - Description
        - Problem they solve
        - Target market
        - Unique value proposition
        URL: ${url}`;
      
      const analysis = await FreeAIService.generateWithContext(prompt, {});
      
      // Parse AI response
      const context: RichContext = {
        name: this.extractFromAI(analysis, 'name'),
        tagline: this.extractFromAI(analysis, 'tagline'),
        description: this.extractFromAI(analysis, 'description'),
        problemStatement: this.extractFromAI(analysis, 'problem'),
        targetMarket: this.extractFromAI(analysis, 'target market'),
        uniqueValue: this.extractFromAI(analysis, 'value proposition'),
        website: url
      };
      
      return context;
    } catch (error) {
      logger.error('Website import failed:', error);
      return null;
    }
  }
  
  /**
   * Import from Notion page
   */
  private static async importFromNotion(_url: string): Promise<RichContext | null> {
    // Notion API integration would go here
    // For now, return a structured prompt for manual entry
    return {
      name: 'Project from Notion',
      description: 'Paste your Notion content to import',
      story: 'Import your project documentation from Notion'
    };
  }
  
  /**
   * Import from Figma
   */
  private static async importFromFigma(url: string): Promise<RichContext | null> {
    // Extract design context
    return {
      name: 'Design Project',
      description: 'Figma design import',
      screenshots: [url],
      techStack: ['Figma', 'Design System']
    };
  }
  
  /**
   * Import from pitch deck (PDF/PPT)
   */
  private static async importFromPitchDeck(source: File | string): Promise<RichContext | null> {
    if (typeof source === 'string') {
      // URL to pitch deck
      return {
        name: 'Startup Pitch',
        description: 'Imported from pitch deck',
        pitchDeck: source
      };
    } else {
      // File upload - could use PDF.js to extract text
      return {
        name: 'Startup Pitch',
        description: 'Uploaded pitch deck',
        pitchDeck: 'uploaded'
      };
    }
  }
  
  /**
   * Import from video (YouTube, Loom, etc.)
   */
  private static async importFromVideo(url: string): Promise<RichContext | null> {
    // Extract video ID and metadata
    let videoId = '';
    let platform = '';
    
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
      platform = 'YouTube';
      const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/);
      videoId = match ? match[1] : '';
    } else if (url.includes('loom.com')) {
      platform = 'Loom';
      videoId = url.split('/').pop() || '';
    }
    
    return {
      name: `${platform} Demo`,
      description: 'Project demo video',
      demoVideo: url,
      screenshots: videoId ? [`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`] : []
    };
  }
  
  /**
   * Import from PDF
   */
  private static async importFromPDF(file: File): Promise<RichContext | null> {
    // Would use PDF.js or similar to extract text
    // For now, return basic structure
    return {
      name: file.name.replace('.pdf', ''),
      description: 'Imported from PDF document',
      pitchDeck: file.name
    };
  }
  
  /**
   * Import from LinkedIn profile/company
   */
  private static async importFromLinkedIn(url: string): Promise<RichContext | null> {
    // Would need LinkedIn API or scraping
    return {
      name: 'LinkedIn Project',
      description: 'Professional profile import',
      founders: [{
        name: 'Founder',
        role: 'CEO',
        linkedin: url
      }]
    };
  }
  
  /**
   * Import from Devpost (hackathon projects)
   */
  private static async importFromDevpost(url: string): Promise<RichContext | null> {
    // Scrape or API call to Devpost
    return {
      name: 'Hackathon Project',
      description: 'Imported from Devpost',
      website: url,
      milestones: [{
        date: new Date().toISOString(),
        achievement: 'Hackathon submission'
      }]
    };
  }
  
  /**
   * Create workspace with rich context
   */
  static async createWorkspaceFromRichContext(
    context: RichContext,
    classCode?: string
  ): Promise<Workspace> {
    const workspace = await ProjectService.createWorkspace(
      context.name,
      context.description,
      classCode
    );
    
    // Pre-populate BMC with context
    if (context.problemStatement) {
      workspace.bmcData.valuePropositions = context.problemStatement + '\n\n' + (context.solution || '');
    }
    
    if (context.targetMarket) {
      workspace.bmcData.customerSegments = context.targetMarket;
    }
    
    if (context.uniqueValue) {
      workspace.bmcData.valuePropositions = (workspace.bmcData.valuePropositions || '') + '\n\n' + context.uniqueValue;
    }
    
    if (context.businessModel) {
      workspace.bmcData.revenueStreams = context.businessModel;
    }
    
    // Add context notes
    if (context.techStack && context.techStack.length > 0) {
      workspace.contextNotes.push({
        id: 'tech_' + Date.now(),
        title: 'Technology Stack',
        content: context.techStack.join(', '),
        category: 'technical',
        createdAt: new Date().toISOString(),
        tags: ['tech-stack', 'imported']
      });
    }
    
    if (context.milestones && context.milestones.length > 0) {
      workspace.contextNotes.push({
        id: 'milestones_' + Date.now(),
        title: 'Project Milestones',
        content: context.milestones.map(m => `${m.date}: ${m.achievement}`).join('\n'),
        category: 'strategy',
        createdAt: new Date().toISOString(),
        tags: ['milestones', 'timeline']
      });
    }
    
    if (context.story) {
      workspace.journal.push({
        id: 'story_' + Date.now(),
        timestamp: new Date().toISOString(),
        content: `📖 Origin Story:\n\n${context.story}`
      });
    }
    
    // Set public link if available
    if (context.website || context.deploymentUrl) {
      workspace.publicLink = context.website || context.deploymentUrl;
    }
    
    // Save and return
    ProjectService.saveWorkspace(workspace);
    return workspace;
  }
  
  /**
   * Quick publish flow
   */
  static async quickPublish(
    projectInfo: {
      name: string;
      description: string;
      url?: string;
      screenshots?: string[];
      tags?: string[];
    }
  ): Promise<Workspace> {
    const workspace = await ProjectService.createWorkspace(
      projectInfo.name,
      projectInfo.description
    );

    // Make it public immediately
    workspace.isPublic = true;
    workspace.publicLink = projectInfo.url;

    // Fetch GitHub stats if it's a GitHub URL
    if (projectInfo.url && projectInfo.url.includes('github.com')) {
      try {
        const { default: GitHubService } = await import('./githubService');
        const stats = await GitHubService.fetchRepoStats(projectInfo.url);
        if (stats) {
          workspace.githubStats = stats;

          // Detect project maturity based on GitHub stats
          const classification = ProjectImportService.detectProjectMaturity(stats);

          // Store classification in workspace metadata
          workspace.contextNotes.push({
            id: 'classification_' + Date.now(),
            title: 'Project Classification',
            content: JSON.stringify(classification),
            category: 'technical',
            createdAt: new Date().toISOString(),
            tags: ['classification', classification.maturity, classification.recommendedView]
          });
        }
      } catch (error) {
        console.error('Failed to fetch GitHub stats:', error);
      }
    }

    // Add screenshots as context
    if (projectInfo.screenshots && projectInfo.screenshots.length > 0) {
      workspace.contextNotes.push({
        id: 'screens_' + Date.now(),
        title: 'Screenshots',
        content: projectInfo.screenshots.join('\n'),
        category: 'feature',
        createdAt: new Date().toISOString(),
        tags: ['screenshots', 'demo']
      });
    }

    // Add tags
    if (projectInfo.tags && projectInfo.tags.length > 0) {
      workspace.contextNotes.push({
        id: 'tags_' + Date.now(),
        title: 'Project Tags',
        content: projectInfo.tags.join(', '),
        category: 'strategy',
        createdAt: new Date().toISOString(),
        tags: projectInfo.tags
      });
    }

    ProjectService.saveWorkspace(workspace);
    return workspace;
  }
  
  // Helper methods
  private static extractSection(content: string, keywords: string[]): string | undefined {
    for (const keyword of keywords) {
      const regex = new RegExp(`#+\\s*${keyword}.*?\\n([\\s\\S]*?)(?:\\n#+|$)`, 'i');
      const match = content.match(regex);
      if (match) {
        return match[1].trim().substring(0, 500);
      }
    }
    return undefined;
  }
  
  private static extractMilestones(content: string): Array<{date: string; achievement: string}> | undefined {
    const milestones: Array<{date: string; achievement: string}> = [];
    const regex = /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\w+ \d{4})\s*[-:]\s*(.+)/g;
    let match;
    
    while ((match = regex.exec(content)) !== null) {
      milestones.push({
        date: match[1],
        achievement: match[2].trim()
      });
    }
    
    return milestones.length > 0 ? milestones : undefined;
  }
  
  private static extractFromAI(content: string, field: string): string {
    const regex = new RegExp(`${field}:?\\s*(.+)`, 'i');
    const match = content.match(regex);
    return match ? match[1].trim() : '';
  }
}

export default EnhancedImportService;