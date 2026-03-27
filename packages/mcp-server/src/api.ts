/**
 * Buffalo Projects API client.
 * Thin wrapper over fetch that adds auth and error handling.
 */

interface BuilderProfile {
  uid: string;
  name: string;
  handle: string;
  email?: string;
  oneLiner?: string;
  bio?: string;
  tags: string[];
  avatarUrl?: string;
  githubUsername?: string;
  projectTitle?: string;
  socialLinks?: {
    twitter?: string;
    linkedin?: string;
    github?: string;
    website?: string;
  };
}

interface Project {
  id: string;
  title: string;
  description: string;
  projectUrl?: string;
  githubRepoUrl?: string;
  privacy: string;
}

interface WorkEntry {
  id: string;
  title: string;
  source: string;
  dateKey: string;
  projectId?: string;
  annotation?: string;
  visibility: string;
}

export class BuffaloProjectsClient {
  constructor(
    private apiKey: string,
    private baseUrl: string,
  ) {}

  private async request<T>(path: string, options?: RequestInit): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const res = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        ...options?.headers,
      },
    });

    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(
        body?.error ?? `API error: ${res.status} ${res.statusText}`,
      );
    }

    return res.json() as Promise<T>;
  }

  async getProfile(): Promise<BuilderProfile | null> {
    const data = await this.request<{ builder: BuilderProfile | null }>(
      "/api/builder",
    );
    return data.builder;
  }

  async getProjects(): Promise<Project[]> {
    const data = await this.request<{ projects: Project[] }>(
      "/api/builder/projects",
    );
    return data.projects ?? [];
  }

  async getActivity(limit: number = 20): Promise<WorkEntry[]> {
    const data = await this.request<{ entries: WorkEntry[] }>(
      `/api/builder/work-entries?limit=${Math.min(limit, 100)}`,
    );
    return data.entries ?? [];
  }

  async logWork(title: string, projectId?: string): Promise<WorkEntry> {
    const data = await this.request<{ entry: WorkEntry }>(
      "/api/builder/work-entries",
      {
        method: "POST",
        body: JSON.stringify({ title, projectId }),
      },
    );
    return data.entry;
  }
}
