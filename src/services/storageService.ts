
import type { CanvasState, SavedVersion } from '../types/index';

const STORAGE_KEY_PREFIX = 'bmc-version-';

export const saveCanvasVersion = (projectDescription: string, canvasState: CanvasState): SavedVersion => {
  const timestamp = new Date();
  const versionId = `${STORAGE_KEY_PREFIX}${timestamp.getTime()}`;
  const versionData: SavedVersion = {
    id: versionId,
    timestamp: timestamp.toLocaleString(),
    data: {
      projectDescription,
      canvasState,
    },
  };

  localStorage.setItem(versionId, JSON.stringify(versionData));
  return versionData;
};

export const listSavedVersions = (): SavedVersion[] => {
  const versions: SavedVersion[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(STORAGE_KEY_PREFIX)) {
      try {
        const version = JSON.parse(localStorage.getItem(key) as string);
        versions.push(version);
      } catch (error) {
        console.error('Failed to parse version from localStorage:', key, error);
      }
    }
  }
  return versions.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
};

export const loadCanvasVersion = (versionId: string): SavedVersion | null => {
  const versionString = localStorage.getItem(versionId);
  if (versionString) {
    try {
      return JSON.parse(versionString);
    } catch (error) {
      console.error('Failed to parse version from localStorage:', versionId, error);
      return null;
    }
  }
  return null;
};

export const deleteCanvasVersion = (versionId: string) => {
    localStorage.removeItem(versionId);
}
