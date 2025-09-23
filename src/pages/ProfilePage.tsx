import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ProfileEditor } from "../components/public/ProfileEditor";
import { PublicProfile } from "../components/public/PublicProfile";
import { ProjectService } from "../services/projectService";
import { PublicProfile as PublicProfileType } from "../types";
import { logger } from "../utils/logger";

const ProfilePage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<PublicProfileType | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [_error, _setError] = useState<string>("");

  useEffect(() => {
    if (code) {
      loadProfile(code);
    }
  }, [code]);

  const loadProfile = async (projectCode: string) => {
    try {
      setLoading(true);

      // Try to load from workspace first - use sync version for immediate loading
      const workspace = ProjectService.getWorkspaceSync(projectCode);

      if (workspace) {
        // Check if user owns this workspace
        const recentProjects = ProjectService.getRecentProjects();
        setIsOwner(recentProjects.includes(projectCode));

        // Convert workspace to public profile format
        const publicProfile: PublicProfileType = {
          code: workspace.code,
          projectName: workspace.projectName || "Untitled Project",
          description: workspace.description || "",
          creator: workspace.creator,

          projectData: {
            bmcData: workspace.bmcData,
            leanCanvasData: workspace.leanCanvasData,
            pivotHistory: workspace.pivots,
            milestones: workspace.milestones || [],
            teamMembers: workspace.teamMembers || [],
          },

          embeds: workspace.embeds || {
            framer: undefined,
            figma: undefined,
            codepen: undefined,
            youtube: undefined,
            github: undefined,
            website: workspace.publicLink,
            demo: undefined,
            pitch: undefined,
          },

          assets: workspace.assets || {
            logo: undefined,
            screenshots: [],
            coverImage: undefined,
          },

          visibility: workspace.isPublic ? "public" : "private",
          tags: workspace.tags || [],
          category: (workspace.category as any) || "startup",
          stage: workspace.stage || "idea",
          location: workspace.location as any,

          views: workspace.views || 0,
          likes: workspace.likes || 0,

          createdAt: workspace.createdAt,
          lastModified: workspace.lastModified,
          publishedAt: workspace.publishedAt,
        };

        setProfile(publicProfile);

        // Track view (only if not owner)
        // TODO: Implement view tracking when backend is ready
        // if (!isOwner) {
        //   ProjectService.incrementViews(projectCode);
        // }
      } else {
        // Profile not found
        logger.error("Profile not found:", projectCode);
        navigate("/projects");
      }
    } catch (error) {
      logger.error("Error loading profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (updatedProfile: PublicProfileType) => {
    try {
      // Update workspace with new profile data
      const workspace = ProjectService.getWorkspaceSync(updatedProfile.code);

      if (workspace) {
        const updatedWorkspace = {
          ...workspace,
          projectName: updatedProfile.projectName,
          description: updatedProfile.description,
          creator: updatedProfile.creator,
          embeds: updatedProfile.embeds,
          assets: updatedProfile.assets,
          tags: updatedProfile.tags,
          category: updatedProfile.category,
          stage: updatedProfile.stage,
          location: updatedProfile.location,
          isPublic: updatedProfile.visibility === "public",
          milestones: updatedProfile.projectData.milestones,
          teamMembers: updatedProfile.projectData.teamMembers,
          lastModified: new Date().toISOString(),
        };

        await ProjectService.updateWorkspace(
          updatedWorkspace.code,
          updatedWorkspace
        );
        setProfile(updatedProfile);
        setEditing(false);

        logger.info("Profile updated successfully");
      }
    } catch (error) {
      logger.error("Error saving profile:", error);
      _setError("Failed to save profile. Please try again.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0070f3] mx-auto mb-4"></div>
          <p className="text-zinc-400">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-2">
            Profile Not Found
          </h1>
          <p className="text-zinc-400 mb-4">
            This profile doesn&apos;t exist or is private.
          </p>
          <button
            onClick={() => navigate("/projects")}
            className="text-[#0070f3] hover:underline"
          >
            Browse Public Projects →
          </button>
        </div>
      </div>
    );
  }

  if (editing) {
    return (
      <div className="min-h-screen bg-black">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <h1 className="text-2xl font-bold text-white mb-6">Edit Profile</h1>
          <ProfileEditor
            profile={profile}
            onSave={handleSaveProfile}
            onCancel={() => setEditing(false)}
          />
        </div>
      </div>
    );
  }

  return (
    <PublicProfile
      profile={profile}
      onEdit={() => setEditing(true)}
      isOwner={isOwner}
    />
  );
};

export default ProfilePage;
