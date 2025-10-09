import { Upload, FileText, Trash2, ExternalLink, Loader2 } from 'lucide-react';
import { nanoid } from 'nanoid';
import type { ChangeEvent} from 'react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { isFirebaseConfigured } from '@/services/firebase';
import { authService } from '@/services/firebaseAuth';
import { firebaseDatabase } from '@/services/firebaseDatabase';
import type { ProjectDocument } from '@/types';

interface DocumentManagerProps {
  documents: ProjectDocument[];
  onDocumentsChange: (documents: ProjectDocument[]) => void;
  workspaceCode: string;
}

const readableSize = (size: number) => {
  const units = ['B', 'KB', 'MB', 'GB'];
  let index = 0;
  let value = size;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index++;
  }
  return `${value.toFixed(1)} ${units[index]}`;
};

export function DocumentManager({ documents, onDocumentsChange, workspaceCode }: DocumentManagerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const triggerFileDialog = () => {
    fileInputRef.current?.click();
  };

  const getDocumentType = (filename: string): ProjectDocument['type'] => {
    const extension = filename.split('.').pop()?.toLowerCase();
    switch (extension) {
      case 'pdf':
        return 'pdf';
      case 'md':
        return 'md';
      case 'txt':
        return 'txt';
      case 'doc':
      case 'docx':
        return 'doc';
      default:
        return 'txt';
    }
  };

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error ?? new Error('File read error'));
      reader.readAsDataURL(file);
    });

  const handleFileSelection = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) {
      return;
    }

    setUploading(true);
    const newDocuments: ProjectDocument[] = [];

    try {
      for (const file of Array.from(files)) {
        if (isFirebaseConfigured && authService.isAuthenticated()) {
          try {
            const uploaded = await firebaseDatabase.uploadDocument(workspaceCode, file);
            newDocuments.push({
              ...uploaded,
              name: uploaded.name || file.name,
            });
          } catch (error) {
            console.error('Failed to upload to Firebase, falling back to local storage', error);
            const fallback = await readFileAsBase64(file);
            newDocuments.push({
              id: nanoid(),
              name: file.name,
              type: getDocumentType(file.name),
              size: file.size,
              uploadedAt: new Date().toISOString(),
              content: fallback,
            });
          }
        } else {
          const base64 = await readFileAsBase64(file);
          newDocuments.push({
            id: nanoid(),
            name: file.name,
            type: getDocumentType(file.name),
            size: file.size,
            uploadedAt: new Date().toISOString(),
            content: base64,
          });
        }
      }

      onDocumentsChange([...documents, ...newDocuments]);
      toast.success(`${newDocuments.length} document${newDocuments.length === 1 ? '' : 's'} added to workspace.`);
    } catch (error) {
      console.error(error);
      toast.error('Unable to process that file right now.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handlePreview = (document: ProjectDocument) => {
    if (document.storagePath) {
      window.open(document.storagePath, '_blank');
      return;
    }

    if (document.content) {
      const newTab = window.open();
      if (newTab) {
        newTab.document.write(`<iframe src="${document.content}" title="${document.name}" style="width:100%;height:100%;border:none;"></iframe>`);
      }
    } else {
      toast.info('Upload complete. Sync to cloud to generate previews.');
    }
  };

  const handleDelete = (documentId: string) => {
    onDocumentsChange(documents.filter((doc) => doc.id !== documentId));
  };

  return (
    <Card variant="light" className="border-white/10 bg-white/5">
      <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <CardTitle className="text-lg text-foreground">Project documents</CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="rounded-full border-white/20 text-xs text-muted-foreground">
            {documents.length} file{documents.length === 1 ? '' : 's'}
          </Badge>
          <Button
            size="sm"
            onClick={triggerFileDialog}
            disabled={uploading}
            className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
          >
            {uploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Uploading…
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Upload
              </>
            )}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            hidden
            multiple
            onChange={(e) => { void handleFileSelection(e); }}
            accept=".pdf,.txt,.md,.doc,.docx,.rtf,.html,.htm"
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {documents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-muted-foreground">
            Attach research, interview notes, or decks. Files stay local until you sign in.
          </div>
        ) : (
          <div className="space-y-3">
            {documents.map((document) => (
              <div
                key={document.id}
                className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-1 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                    <FileText className="h-5 w-5 text-primary" />
                  </span>
                  <div>
                    <p className="font-medium text-foreground">{document.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {readableSize(document.size)} · Uploaded{' '}
                      {new Date(document.uploadedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-full px-3 text-xs"
                    onClick={() => handlePreview(document)}
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Preview
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-full px-3 text-xs text-red-400 hover:text-red-300"
                    onClick={() => handleDelete(document.id)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default DocumentManager;
