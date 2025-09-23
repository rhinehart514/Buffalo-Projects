import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PublicProfile } from '../../types';
import { isEmbedUrlSafe /* , detectEmbedType */ } from '../../utils/embedUtils';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface ProfileEditorProps {
  profile: PublicProfile;
  onSave: (profile: PublicProfile) => void;
  onCancel: () => void;
}

export const ProfileEditor: React.FC<ProfileEditorProps> = ({
  profile,
  onSave,
  onCancel
}) => {
  const [editedProfile, setEditedProfile] = useState<PublicProfile>(profile);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [testingUrl, setTestingUrl] = useState<string | null>(null);

  const handleEmbedUrlChange = (embedType: string, field: string, value: string) => {
    setEditedProfile(prev => ({
      ...prev,
      embeds: {
        ...prev.embeds,
        [embedType]: {
          ...(prev.embeds[embedType as keyof typeof prev.embeds] as any || {}),
          [field]: value
        }
      }
    }));

    // Clear error when user types
    setErrors(prev => ({
      ...prev,
      [`${embedType}_${field}`]: ''
    }));
  };

  const handleSimpleUrlChange = (embedType: string, value: string) => {
    setEditedProfile(prev => ({
      ...prev,
      embeds: {
        ...prev.embeds,
        [embedType]: value
      }
    }));
  };

  const validateUrl = (url: string, fieldName: string): boolean => {
    if (!url) { return true; } // Empty is okay

    if (!isEmbedUrlSafe(url)) {
      setErrors(prev => ({
        ...prev,
        [fieldName]: 'URL must be HTTPS and from a trusted domain'
      }));
      return false;
    }

    return true;
  };

  const handleTestEmbed = (url: string, fieldName: string) => {
    if (isEmbedUrlSafe(url)) {
      setTestingUrl(url);
    } else {
      setErrors(prev => ({
        ...prev,
        [fieldName]: 'This URL is not safe to embed'
      }));
    }
  };

  const handleSave = () => {
    // Validate all URLs
    const validations = [
      validateUrl(editedProfile.embeds.framer?.url || '', 'framer_url'),
      validateUrl(editedProfile.embeds.figma?.url || '', 'figma_url'),
      validateUrl(editedProfile.embeds.codepen?.url || '', 'codepen_url'),
      validateUrl(editedProfile.embeds.youtube?.url || '', 'youtube_url'),
      validateUrl(editedProfile.embeds.website || '', 'website'),
      validateUrl(editedProfile.embeds.demo || '', 'demo'),
    ];

    if (validations.every(v => v)) {
      onSave(editedProfile);
    }
  };

  const handleAddTeamMember = () => {
    const newMember = { name: '', role: '', linkedin: '' };
    setEditedProfile(prev => ({
      ...prev,
      projectData: {
        ...prev.projectData,
        teamMembers: [...(prev.projectData.teamMembers || []), newMember]
      }
    }));
  };

  const handleTeamMemberChange = (index: number, field: string, value: string) => {
    const updatedMembers = [...(editedProfile.projectData.teamMembers || [])];
    updatedMembers[index] = {
      ...updatedMembers[index],
      [field]: value
    };

    setEditedProfile(prev => ({
      ...prev,
      projectData: {
        ...prev.projectData,
        teamMembers: updatedMembers
      }
    }));
  };

  return (
    <div className="space-y-6">
      {/* Basic Info */}
      <Card className="p-6 bg-zinc-900 border-zinc-800">
        <h2 className="text-lg font-semibold text-white mb-4">Basic Information</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-zinc-400 mb-1">Project Name</label>
            <input
              type="text"
              value={editedProfile.projectName}
              onChange={(e) => setEditedProfile(prev => ({ ...prev, projectName: e.target.value }))}
              className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
            />
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-1">Description</label>
            <textarea
              value={editedProfile.description}
              onChange={(e) => setEditedProfile(prev => ({ ...prev, description: e.target.value }))}
              rows={4}
              className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3] resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-1">Category</label>
              <select
                value={editedProfile.category}
                onChange={(e) => setEditedProfile(prev => ({ ...prev, category: e.target.value as any }))}
                className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
              >
                <option value="startup">Startup</option>
                <option value="sideproject">Side Project</option>
                <option value="opensource">Open Source</option>
                <option value="student">Student Project</option>
                <option value="research">Research</option>
                <option value="tool">Tool/Component</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-1">Visibility</label>
              <select
                value={editedProfile.visibility}
                onChange={(e) => setEditedProfile(prev => ({ ...prev, visibility: e.target.value as any }))}
                className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
              >
                <option value="public">Public</option>
                <option value="unlisted">Unlisted</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-1">Tags (comma-separated)</label>
            <input
              type="text"
              value={editedProfile.tags.join(', ')}
              onChange={(e) => setEditedProfile(prev => ({
                ...prev,
                tags: e.target.value.split(',').map(t => t.trim()).filter(t => t)
              }))}
              placeholder="react, framer, startup, buffalo"
              className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
            />
          </div>
        </div>
      </Card>

      {/* Framer Embeds */}
      <Card className="p-6 bg-zinc-900 border-zinc-800">
        <h2 className="text-lg font-semibold text-white mb-1">Framer Components</h2>
        <p className="text-sm text-zinc-400 mb-4">Add your Framer components that others can embed</p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-zinc-400 mb-1">Framer URL</label>
            <div className="flex space-x-2">
              <input
                type="url"
                value={editedProfile.embeds.framer?.url || ''}
                onChange={(e) => handleEmbedUrlChange('framer', 'url', e.target.value)}
                placeholder="https://framer.com/embed/your-component"
                className="flex-1 px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => editedProfile.embeds.framer?.url && handleTestEmbed(editedProfile.embeds.framer.url, 'framer_url')}
              >
                Test
              </Button>
            </div>
            {errors.framer_url && (
              <p className="text-xs text-red-500 mt-1">{errors.framer_url}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-1">Component Title</label>
              <input
                type="text"
                value={editedProfile.embeds.framer?.title || ''}
                onChange={(e) => handleEmbedUrlChange('framer', 'title', e.target.value)}
                placeholder="Hero Section Component"
                className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
              />
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-1">Custom Embed Code (optional)</label>
              <input
                type="text"
                value={editedProfile.embeds.framer?.embedCode || ''}
                onChange={(e) => handleEmbedUrlChange('framer', 'embedCode', e.target.value)}
                placeholder="<iframe src='...'></iframe>"
                className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-1">Description</label>
            <input
              type="text"
              value={editedProfile.embeds.framer?.description || ''}
              onChange={(e) => handleEmbedUrlChange('framer', 'description', e.target.value)}
              placeholder="A responsive hero section with animated background"
              className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
            />
          </div>
        </div>
      </Card>

      {/* Other Embeds */}
      <Card className="p-6 bg-zinc-900 border-zinc-800">
        <h2 className="text-lg font-semibold text-white mb-4">Other Embeds & Links</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-zinc-400 mb-1">Figma Design</label>
            <input
              type="url"
              value={editedProfile.embeds.figma?.url || ''}
              onChange={(e) => handleEmbedUrlChange('figma', 'url', e.target.value)}
              placeholder="https://www.figma.com/file/..."
              className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
            />
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-1">YouTube Demo</label>
            <input
              type="url"
              value={editedProfile.embeds.youtube?.url || ''}
              onChange={(e) => handleEmbedUrlChange('youtube', 'url', e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
            />
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-1">CodePen</label>
            <input
              type="url"
              value={editedProfile.embeds.codepen?.url || ''}
              onChange={(e) => handleEmbedUrlChange('codepen', 'url', e.target.value)}
              placeholder="https://codepen.io/username/pen/..."
              className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-1">Website</label>
              <input
                type="url"
                value={editedProfile.embeds.website || ''}
                onChange={(e) => handleSimpleUrlChange('website', e.target.value)}
                placeholder="https://yourproject.com"
                className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
              />
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-1">Live Demo</label>
              <input
                type="url"
                value={editedProfile.embeds.demo || ''}
                onChange={(e) => handleSimpleUrlChange('demo', e.target.value)}
                placeholder="https://demo.yourproject.com"
                className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Team Members */}
      <Card className="p-6 bg-zinc-900 border-zinc-800">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Team Members</h2>
          <Button size="sm" variant="outline" onClick={handleAddTeamMember}>
            + Add Member
          </Button>
        </div>

        <div className="space-y-3">
          {editedProfile.projectData.teamMembers?.map((member, idx) => (
            <div key={idx} className="grid grid-cols-3 gap-3">
              <input
                type="text"
                value={member.name}
                onChange={(e) => handleTeamMemberChange(idx, 'name', e.target.value)}
                placeholder="Name"
                className="px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
              />
              <input
                type="text"
                value={member.role}
                onChange={(e) => handleTeamMemberChange(idx, 'role', e.target.value)}
                placeholder="Role"
                className="px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
              />
              <input
                type="url"
                value={member.linkedin || ''}
                onChange={(e) => handleTeamMemberChange(idx, 'linkedin', e.target.value)}
                placeholder="LinkedIn URL"
                className="px-3 py-2 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3]"
              />
            </div>
          ))}
        </div>
      </Card>

      {/* Test Embed Preview */}
      <AnimatePresence>
        {testingUrl && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <Card className="p-6 bg-zinc-900 border-zinc-800">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">Embed Preview</h3>
                <Button size="sm" variant="outline" onClick={() => setTestingUrl(null)}>
                  Close Preview
                </Button>
              </div>
              <iframe
                src={testingUrl}
                className="w-full h-96 rounded-lg border border-zinc-700"
                sandbox="allow-scripts allow-same-origin"
              />
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Actions */}
      <div className="flex items-center justify-end space-x-3">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" onClick={handleSave}>
          Save Profile
        </Button>
      </div>
    </div>
  );
};