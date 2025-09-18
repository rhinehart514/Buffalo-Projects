import { Workspace } from '../../types';
import { Card } from '../ui/Card';


interface ResourcesListProps {
  workspace: Workspace;
}

const ResourcesList = ({ workspace }: ResourcesListProps) => {
  const documents = workspace.documents || [];
  const contextNotes = workspace.contextNotes || [];
  const iframeEmbeds = workspace.iframeEmbeds || [];

  const hasResources = documents.length > 0 || contextNotes.length > 0 || iframeEmbeds.length > 0;

  const getFileIcon = (type: string) => {
    switch (type) {
      case 'pdf': return '📄';
      case 'doc': return '📝';
      case 'txt': return '📋';
      case 'md': return '📑';
      case 'iframe_embed': return '🌐';
      default: return '📎';
    }
  };

  const getCategoryIcon = (category?: string) => {
    switch (category) {
      case 'research': return '🔬';
      case 'insight': return '💡';
      case 'competitor': return '🏆';
      case 'customer': return '👥';
      case 'strategy': return '🎯';
      case 'technical': return '⚙️';
      case 'feature': return '✨';
      default: return '📝';
    }
  };

  const getEmbedIcon = (type?: string) => {
    switch (type) {
      case 'framer': return '🎨';
      case 'figma': return '🖼️';
      case 'codepen': return '💻';
      case 'youtube': return '📺';
      case 'vimeo': return '🎬';
      case 'github_pages': return '🐙';
      case 'vercel': return '▲';
      case 'netlify': return '🔷';
      default: return '🔗';
    }
  };

  if (!hasResources) {
    return (
      <Card className="p-8 text-center">
        <div className="text-4xl mb-4">📚</div>
        <h3 className="text-lg font-semibold text-white mb-2">No Resources Yet</h3>
        <p className="text-gray-400">
          Add documents, notes, and links to build your resource library
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Documents */}
      {documents.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <span>📁</span> Documents ({documents.length})
          </h3>
          <div className="grid gap-3">
            {documents.map(doc => (
              <Card key={doc.id} className="p-4">
                <div className="flex items-start gap-4">
                  <span className="text-2xl">{getFileIcon(doc.type)}</span>
                  <div className="flex-1">
                    <h4 className="font-medium text-white mb-1">{doc.name}</h4>
                    {doc.summary && (
                      <p className="text-sm text-gray-400 mb-2">{doc.summary}</p>
                    )}
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      <span>{doc.type.toUpperCase()}</span>
                      <span>{(doc.size / 1024).toFixed(1)} KB</span>
                      <span>{new Date(doc.uploadedAt).toLocaleDateString()}</span>
                    </div>
                    {doc.tags && doc.tags.length > 0 && (
                      <div className="flex gap-2 mt-2">
                        {doc.tags.map(tag => (
                          <span
                            key={tag}
                            className="px-2 py-1 text-xs bg-zinc-800 text-zinc-400 rounded"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Context Notes */}
      {contextNotes.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <span>💭</span> Context Notes ({contextNotes.length})
          </h3>
          <div className="grid gap-3">
            {contextNotes.map(note => (
              <Card key={note.id} className="p-4">
                <div className="flex items-start gap-4">
                  <span className="text-2xl">{getCategoryIcon(note.category)}</span>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h4 className="font-medium text-white">{note.title}</h4>
                      {note.category && (
                        <span className="px-2 py-0.5 text-xs bg-blue-500/20 text-blue-400 rounded capitalize">
                          {note.category}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-400 line-clamp-3">{note.content}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                      <span>{new Date(note.createdAt).toLocaleDateString()}</span>
                      {note.tags && note.tags.length > 0 && (
                        <div className="flex gap-1">
                          {note.tags.slice(0, 3).map(tag => (
                            <span key={tag} className="text-zinc-400">#{tag}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Iframe Embeds / External Links */}
      {iframeEmbeds.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <span>🔗</span> External Resources ({iframeEmbeds.length})
          </h3>
          <div className="grid gap-3">
            {iframeEmbeds.map(embed => (
              <Card key={embed.id} className="p-4">
                <div className="flex items-start gap-4">
                  <span className="text-2xl">{getEmbedIcon(embed.type)}</span>
                  <div className="flex-1">
                    <h4 className="font-medium text-white mb-1">{embed.title}</h4>
                    {embed.description && (
                      <p className="text-sm text-gray-400 mb-2">{embed.description}</p>
                    )}
                    <div className="flex items-center gap-2">
                      <a
                        href={embed.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
                      >
                        {embed.url}
                      </a>
                      {embed.isVerified && (
                        <span className="text-xs text-green-400">✓ Verified</span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      Added {new Date(embed.addedAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Summary Stats */}
      <Card className="p-6 bg-zinc-900/50">
        <h3 className="text-lg font-semibold text-white mb-4">Resource Summary</h3>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-blue-400">{documents.length}</div>
            <div className="text-xs text-gray-500">Documents</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-purple-400">{contextNotes.length}</div>
            <div className="text-xs text-gray-500">Notes</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-green-400">{iframeEmbeds.length}</div>
            <div className="text-xs text-gray-500">Links</div>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default ResourcesList;