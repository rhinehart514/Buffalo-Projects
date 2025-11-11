import { doc, getDoc, setDoc, updateDoc, increment } from "firebase/firestore";

import { requireFirestore } from "./firebase";

import { logger } from "@/utils/logger";

export interface GalleryMetadata {
  publicProjectCount: number;
  openThreshold: number;
  isManuallyOpened: boolean;
  lastUpdated: string;
}

export interface GalleryAccessStatus {
  hasAccess: boolean;
  reason: "authenticated" | "owner" | "threshold_met" | "manual_open" | "locked";
  projectCount: number;
  threshold: number;
  percentComplete: number;
}

class GalleryAccessService {
  private static instance: GalleryAccessService;
  private metadataCache: GalleryMetadata | null = null;
  private cacheTimestamp = 0;
  private readonly CACHE_TTL = 30000; // 30 seconds

  private constructor() {
    // Private constructor for singleton
  }

  static getInstance(): GalleryAccessService {
    if (!GalleryAccessService.instance) {
      GalleryAccessService.instance = new GalleryAccessService();
    }
    return GalleryAccessService.instance;
  }

  /**
   * Get gallery metadata with caching
   */
  async getMetadata(): Promise<GalleryMetadata> {
    // Return cached metadata if still fresh
    if (
      this.metadataCache &&
      Date.now() - this.cacheTimestamp < this.CACHE_TTL
    ) {
      return this.metadataCache;
    }

    try {
      const firestore = requireFirestore();
      const metadataRef = doc(firestore, "gallery_metadata", "settings");
      const metadataSnap = await getDoc(metadataRef);

      if (metadataSnap.exists()) {
        this.metadataCache = metadataSnap.data() as GalleryMetadata;
        this.cacheTimestamp = Date.now();
        return this.metadataCache;
      }

      // Initialize metadata if it doesn't exist
      const defaultMetadata: GalleryMetadata = {
        publicProjectCount: 0,
        openThreshold: 20,
        isManuallyOpened: false,
        lastUpdated: new Date().toISOString(),
      };

      await setDoc(metadataRef, defaultMetadata);
      this.metadataCache = defaultMetadata;
      this.cacheTimestamp = Date.now();
      return defaultMetadata;
    } catch (error) {
      logger.error("Failed to get gallery metadata", error);

      // Return cached data if available, otherwise return defaults
      if (this.metadataCache) {
        return this.metadataCache;
      }

      return {
        publicProjectCount: 0,
        openThreshold: 20,
        isManuallyOpened: false,
        lastUpdated: new Date().toISOString(),
      };
    }
  }

  /**
   * Check if a user has gallery access
   */
  async checkAccess(
    isAuthenticated: boolean,
    isProjectOwner = false,
  ): Promise<GalleryAccessStatus> {
    const metadata = await this.getMetadata();
    const { publicProjectCount, openThreshold, isManuallyOpened } = metadata;

    const percentComplete = Math.min(
      Math.round((publicProjectCount / openThreshold) * 100),
      100,
    );

    // Authenticated users always have access
    if (isAuthenticated) {
      return {
        hasAccess: true,
        reason: "authenticated",
        projectCount: publicProjectCount,
        threshold: openThreshold,
        percentComplete,
      };
    }

    // Project owners can see their own published projects
    if (isProjectOwner) {
      return {
        hasAccess: true,
        reason: "owner",
        projectCount: publicProjectCount,
        threshold: openThreshold,
        percentComplete,
      };
    }

    // Gallery auto-opens when threshold is reached
    if (publicProjectCount >= openThreshold) {
      return {
        hasAccess: true,
        reason: "threshold_met",
        projectCount: publicProjectCount,
        threshold: openThreshold,
        percentComplete,
      };
    }

    // Manual admin override
    if (isManuallyOpened) {
      return {
        hasAccess: true,
        reason: "manual_open",
        projectCount: publicProjectCount,
        threshold: openThreshold,
        percentComplete,
      };
    }

    // Gallery is locked
    return {
      hasAccess: false,
      reason: "locked",
      projectCount: publicProjectCount,
      threshold: openThreshold,
      percentComplete,
    };
  }

  /**
   * Get current project count
   */
  async getProjectCount(): Promise<number> {
    const metadata = await this.getMetadata();
    return metadata.publicProjectCount;
  }

  /**
   * Get open threshold
   */
  async getOpenThreshold(): Promise<number> {
    const metadata = await this.getMetadata();
    return metadata.openThreshold;
  }

  /**
   * Check if gallery is currently open
   */
  async isOpen(): Promise<boolean> {
    const metadata = await this.getMetadata();
    return (
      metadata.publicProjectCount >= metadata.openThreshold ||
      metadata.isManuallyOpened
    );
  }

  /**
   * Increment project count (called on publish)
   * NOTE: This should only be called from server-side code
   * Client calls will fail due to Firestore rules
   */
  async incrementProjectCount(): Promise<void> {
    try {
      const firestore = requireFirestore();
      const metadataRef = doc(firestore, "gallery_metadata", "settings");

      await updateDoc(metadataRef, {
        publicProjectCount: increment(1),
        lastUpdated: new Date().toISOString(),
      });

      // Invalidate cache
      this.metadataCache = null;

      logger.info("Gallery project count incremented");
    } catch (error) {
      logger.error("Failed to increment gallery project count", error);
      throw error;
    }
  }

  /**
   * Decrement project count (called on unpublish)
   * NOTE: This should only be called from server-side code
   */
  async decrementProjectCount(): Promise<void> {
    try {
      const firestore = requireFirestore();
      const metadataRef = doc(firestore, "gallery_metadata", "settings");

      await updateDoc(metadataRef, {
        publicProjectCount: increment(-1),
        lastUpdated: new Date().toISOString(),
      });

      // Invalidate cache
      this.metadataCache = null;

      logger.info("Gallery project count decremented");
    } catch (error) {
      logger.error("Failed to decrement gallery project count", error);
      throw error;
    }
  }

  /**
   * Clear cache (useful for testing or forcing refresh)
   */
  clearCache(): void {
    this.metadataCache = null;
    this.cacheTimestamp = 0;
  }

  /**
   * Manually open gallery (admin only)
   * NOTE: This should only be called from server-side code
   */
  async manuallyOpenGallery(): Promise<void> {
    try {
      const firestore = requireFirestore();
      const metadataRef = doc(firestore, "gallery_metadata", "settings");

      await updateDoc(metadataRef, {
        isManuallyOpened: true,
        lastUpdated: new Date().toISOString(),
      });

      // Invalidate cache
      this.metadataCache = null;

      logger.info("Gallery manually opened by admin");
    } catch (error) {
      logger.error("Failed to manually open gallery", error);
      throw error;
    }
  }

  /**
   * Manually close gallery (admin only)
   * NOTE: This should only be called from server-side code
   */
  async manuallyCloseGallery(): Promise<void> {
    try {
      const firestore = requireFirestore();
      const metadataRef = doc(firestore, "gallery_metadata", "settings");

      await updateDoc(metadataRef, {
        isManuallyOpened: false,
        lastUpdated: new Date().toISOString(),
      });

      // Invalidate cache
      this.metadataCache = null;

      logger.info("Gallery manually closed by admin");
    } catch (error) {
      logger.error("Failed to manually close gallery", error);
      throw error;
    }
  }
}

// Export singleton instance
export const galleryAccessService = GalleryAccessService.getInstance();
