import type { Workspace, Version, Pivot, PublicProject, CanvasState } from '../types/index';
import { nanoid } from 'nanoid';
import { format } from 'date-fns';
import { INITIAL_CANVAS_STATE } from '../constants';

const WORKSPACE_PREFIX = 'buffalo-workspace-';
const PUBLIC_PROJECTS_KEY = 'buffalo-public-projects';

export const createWorkspace = (code: string, projectName: string = ''): Workspace => {
  const now = new Date().toISOString();
  return {
    code,
    projectName: projectName || 'Untitled Project',
    description: '',
    createdAt: now,
    lastModified: now,
    isPublic: false,
    bmcData: INITIAL_CANVAS_STATE,
    projectDescription: '',
    journal: [],
    versions: [],
    pivots: [],
    chatMessages: [
      { sender: 'ai', text: "Welcome to your project workspace! I'm here to help you develop your business idea. What are you working on?" }
    ],
  };
};

export const saveWorkspace = (workspace: Workspace): void => {
  workspace.lastModified = new Date().toISOString();
  localStorage.setItem(`${WORKSPACE_PREFIX}${workspace.code}`, JSON.stringify(workspace));
  
  // Update public projects if this workspace is public
  if (workspace.isPublic) {
    updatePublicProject(workspace);
  }
};

export const loadWorkspace = (code: string): Workspace | null => {
  const data = localStorage.getItem(`${WORKSPACE_PREFIX}${code}`);
  if (!data) return null;
  
  try {
    return JSON.parse(data) as Workspace;
  } catch (error) {
    console.error('Failed to parse workspace:', error);
    return null;
  }
};

export const workspaceExists = (code: string): boolean => {
  return localStorage.getItem(`${WORKSPACE_PREFIX}${code}`) !== null;
};

export const createVersion = (
  workspace: Workspace,
  snapshot?: string
): Version => {
  return {
    id: nanoid(),
    timestamp: new Date().toISOString(),
    bmcData: { ...workspace.bmcData },
    projectDescription: workspace.projectDescription,
    snapshot,
  };
};

export const detectPivot = (
  oldVersion: Version,
  newVersion: Version
): Pivot | null => {
  const changedFields: string[] = [];
  
  // Check which BMC fields changed
  Object.keys(oldVersion.bmcData).forEach(key => {
    const oldValue = oldVersion.bmcData[key as keyof CanvasState];
    const newValue = newVersion.bmcData[key as keyof CanvasState];
    
    if (oldValue !== newValue && (oldValue || newValue)) {
      changedFields.push(key);
    }
  });
  
  // Check if project description changed significantly
  if (oldVersion.projectDescription !== newVersion.projectDescription) {
    const oldLength = oldVersion.projectDescription.length;
    const newLength = newVersion.projectDescription.length;
    if (Math.abs(oldLength - newLength) > 50) {
      changedFields.push('projectDescription');
    }
  }
  
  if (changedFields.length === 0) return null;
  
  // Determine magnitude
  let magnitude: 'minor' | 'major' | 'complete';
  if (changedFields.length >= 5) {
    magnitude = 'complete';
  } else if (changedFields.length >= 3 || changedFields.includes('valuePropositions')) {
    magnitude = 'major';
  } else {
    magnitude = 'minor';
  }
  
  return {
    id: nanoid(),
    date: new Date().toISOString(),
    fromVersion: oldVersion.id,
    toVersion: newVersion.id,
    fields: changedFields,
    magnitude,
  };
};

export const saveVersion = (workspace: Workspace, snapshot?: string): void => {
  const newVersion = createVersion(workspace, snapshot);
  
  // Check for pivots if there are existing versions
  if (workspace.versions.length > 0) {
    const lastVersion = workspace.versions[workspace.versions.length - 1];
    const pivot = detectPivot(lastVersion, newVersion);
    
    if (pivot) {
      workspace.pivots.push(pivot);
    }
  }
  
  workspace.versions.push(newVersion);
  saveWorkspace(workspace);
};

// Public Projects Management
export const getPublicProjects = (): PublicProject[] => {
  const data = localStorage.getItem(PUBLIC_PROJECTS_KEY);
  if (!data) return [];
  
  try {
    return JSON.parse(data) as PublicProject[];
  } catch (error) {
    console.error('Failed to parse public projects:', error);
    return [];
  }
};

export const updatePublicProject = (workspace: Workspace): void => {
  const projects = getPublicProjects();
  const projectIndex = projects.findIndex(p => p.code === workspace.code);
  
  const publicProject: PublicProject = {
    code: workspace.code,
    name: workspace.projectName,
    description: workspace.description,
    link: workspace.publicLink,
    category: workspace.category || 'other',
    pivotCount: workspace.pivots.length,
    createdAt: workspace.createdAt,
    lastModified: workspace.lastModified,
  };
  
  if (projectIndex >= 0) {
    projects[projectIndex] = publicProject;
  } else {
    projects.push(publicProject);
  }
  
  localStorage.setItem(PUBLIC_PROJECTS_KEY, JSON.stringify(projects));
};

export const removePublicProject = (code: string): void => {
  const projects = getPublicProjects();
  const filtered = projects.filter(p => p.code !== code);
  localStorage.setItem(PUBLIC_PROJECTS_KEY, JSON.stringify(filtered));
};

// Get all workspaces (for debugging/admin)
export const getAllWorkspaces = (): Workspace[] => {
  const workspaces: Workspace[] = [];
  
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(WORKSPACE_PREFIX)) {
      const data = localStorage.getItem(key);
      if (data) {
        try {
          workspaces.push(JSON.parse(data) as Workspace);
        } catch (error) {
          console.error('Failed to parse workspace:', key, error);
        }
      }
    }
  }
  
  return workspaces;
};