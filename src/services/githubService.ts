import { logger } from '../utils/logger';

interface GitHubRepoData {
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  language: string;
  topics: string[];
  homepage: string;
  description: string;
  license?: {
    key: string;
    name: string;
  };
  updated_at: string;
  created_at: string;
  size: number;
  default_branch: string;
  watchers_count: number;
  has_issues: boolean;
  has_projects: boolean;
  has_downloads: boolean;
  has_wiki: boolean;
  has_pages: boolean;
  archived: boolean;
  disabled: boolean;
}

// interface _GitHubContributors {
//   login: string;
//   avatar_url: string;
//   contributions: number;
// }

export interface GitHubStats {
  stars: number;
  forks: number;
  contributors: number;
  issues: number;
  language: string;
  topics: string[];
  license?: string;
  lastCommit: string;
  size: number;
  description?: string;
  homepage?: string;
  watchers: number;
  isArchived: boolean;
}

class GitHubService {
  private static CACHE_KEY = 'github_stats_cache';
  private static CACHE_DURATION = 15 * 60 * 1000; // 15 minutes

  /**
   * Extract owner and repo from GitHub URL
   */
  private static parseGitHubUrl(url: string): { owner: string; repo: string } | null {
    try {
      // Handle various GitHub URL formats
      const patterns = [
        /github\.com\/([^/]+)\/([^/]+)/,
        /github\.com:([^/]+)\/([^/]+)/,
      ];

      for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) {
          return {
            owner: match[1],
            repo: match[2].replace('.git', '').replace(/\/$/, '')
          };
        }
      }
      return null;
    } catch (error) {
      logger.error('Failed to parse GitHub URL:', error);
      return null;
    }
  }

  /**
   * Get cached stats if available and not expired
   */
  private static getCachedStats(key: string): GitHubStats | null {
    try {
      const cached = localStorage.getItem(`${this.CACHE_KEY}_${key}`);
      if (cached) {
        const data = JSON.parse(cached);
        if (Date.now() - data.timestamp < this.CACHE_DURATION) {
          return data.stats;
        }
      }
    } catch (error) {
      logger.error('Cache read error:', error);
    }
    return null;
  }

  /**
   * Save stats to cache
   */
  private static setCachedStats(key: string, stats: GitHubStats): void {
    try {
      localStorage.setItem(`${this.CACHE_KEY}_${key}`, JSON.stringify({
        stats,
        timestamp: Date.now()
      }));
    } catch (error) {
      logger.error('Cache write error:', error);
    }
  }

  /**
   * Fetch repository stats from GitHub API
   */
  static async fetchRepoStats(githubUrl: string): Promise<GitHubStats | null> {
    const parsed = this.parseGitHubUrl(githubUrl);
    if (!parsed) {
      logger.error('Invalid GitHub URL:', githubUrl);
      return null;
    }

    const cacheKey = `${parsed.owner}/${parsed.repo}`;

    // Check cache first
    const cached = this.getCachedStats(cacheKey);
    if (cached) {
      logger.debug('Using cached GitHub stats for:', cacheKey);
      return cached;
    }

    try {
      // Fetch repo data
      const repoResponse = await fetch(
        `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`,
        {
          headers: {
            'Accept': 'application/vnd.github.v3+json'
          }
        }
      );

      if (!repoResponse.ok) {
        if (repoResponse.status === 404) {
          logger.warn('GitHub repository not found:', cacheKey);
        } else if (repoResponse.status === 403) {
          logger.warn('GitHub API rate limit exceeded');
        }
        return null;
      }

      const repoData: GitHubRepoData = await repoResponse.json();

      // Fetch contributors count
      let contributorsCount = 0;
      try {
        const contributorsResponse = await fetch(
          `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contributors?per_page=1`,
          {
            headers: {
              'Accept': 'application/vnd.github.v3+json'
            }
          }
        );

        if (contributorsResponse.ok) {
          // Get total count from Link header
          const linkHeader = contributorsResponse.headers.get('Link');
          if (linkHeader) {
            const lastPageMatch = linkHeader.match(/page=(\d+)>; rel="last"/);
            if (lastPageMatch) {
              contributorsCount = parseInt(lastPageMatch[1], 10);
            }
          }

          // If no pagination, count the returned items
          if (!contributorsCount) {
            const contributors = await contributorsResponse.json();
            contributorsCount = Array.isArray(contributors) ? contributors.length : 0;
          }
        }
      } catch (error) {
        logger.error('Failed to fetch contributors:', error);
      }

      const stats: GitHubStats = {
        stars: repoData.stargazers_count,
        forks: repoData.forks_count,
        contributors: contributorsCount,
        issues: repoData.open_issues_count,
        language: repoData.language,
        topics: repoData.topics || [],
        license: repoData.license?.name,
        lastCommit: repoData.updated_at,
        size: repoData.size,
        description: repoData.description,
        homepage: repoData.homepage,
        watchers: repoData.watchers_count,
        isArchived: repoData.archived
      };

      // Cache the results
      this.setCachedStats(cacheKey, stats);

      logger.debug('Fetched GitHub stats for:', cacheKey, stats);
      return stats;

    } catch (error) {
      logger.error('Failed to fetch GitHub stats:', error);
      return null;
    }
  }

  /**
   * Fetch NPM package stats
   */
  static async fetchNpmStats(packageName: string): Promise<{ downloads: number; version: string } | null> {
    try {
      const response = await fetch(
        `https://api.npmjs.org/downloads/point/last-month/${packageName}`
      );

      if (!response.ok) {
        return null;
      }

      const data = await response.json();

      // Also fetch package info for version
      const packageResponse = await fetch(
        `https://registry.npmjs.org/${packageName}/latest`
      );

      const packageData = packageResponse.ok ? await packageResponse.json() : { version: 'unknown' };

      return {
        downloads: data.downloads || 0,
        version: packageData.version || 'unknown'
      };
    } catch (error) {
      logger.error('Failed to fetch NPM stats:', error);
      return null;
    }
  }

  /**
   * Enrich workspace with GitHub stats
   */
  static async enrichWorkspaceWithGitHubStats(workspace: any): Promise<any> {
    if (!workspace.githubUrl && !workspace.publicLink?.includes('github.com')) {
      return workspace;
    }

    const githubUrl = workspace.githubUrl || workspace.publicLink;
    const stats = await this.fetchRepoStats(githubUrl);

    if (stats) {
      return {
        ...workspace,
        githubStats: stats
      };
    }

    return workspace;
  }

  /**
   * Clear all cached GitHub stats
   */
  static clearCache(): void {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith(this.CACHE_KEY)) {
        localStorage.removeItem(key);
      }
    });
    logger.debug('Cleared GitHub stats cache');
  }
}

export default GitHubService;