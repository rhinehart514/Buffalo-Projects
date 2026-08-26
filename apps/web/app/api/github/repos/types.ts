export interface GitHubRepoSummary {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  default_branch: string;
  language: string | null;
  private: boolean;
  pushed_at: string;
  topics: string[];
  alreadyImported: boolean;
}

export interface GitHubRepoApi {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  default_branch: string;
  language: string | null;
  private: boolean;
  pushed_at: string;
  topics?: string[];
}
