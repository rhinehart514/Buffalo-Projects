import { format } from "date-fns";
import { motion } from "framer-motion";
import { Plus, Calendar, Link as LinkIcon, BookOpen } from "lucide-react";
import { nanoid } from "nanoid";
import { useState } from "react";

import { Button } from "@/components/ui-next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui-next";
import { Textarea } from "@/components/ui-next";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { JournalEntry } from "@/types";

export function ProjectJournal() {
  const { currentWorkspace, updateWorkspace } = useWorkspaceStore();
  const [newEntry, setNewEntry] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const journal = currentWorkspace?.journal || [];
  const versions = currentWorkspace?.versions || [];
  const latestVersion = versions[versions.length - 1];

  const handleAddEntry = () => {
    if (!newEntry.trim()) {
      return;
    }

    const entry: JournalEntry = {
      id: nanoid(),
      timestamp: new Date().toISOString(),
      content: newEntry,
      ...(latestVersion?.id ? { linkedVersion: latestVersion.id } : {}),
    };

    updateWorkspace({
      journal: [...journal, entry],
    });

    setNewEntry("");
    setIsAdding(false);
  };

  const getVersionSnapshot = (versionId?: string) => {
    if (!versionId) {
      return null;
    }
    return versions.find((version) => version.id === versionId);
  };

  return (
    <div className="space-y-6">
      {!isAdding ? (
        <Button
          onClick={() => setIsAdding(true)}
          className="w-full rounded-2xl bg-primary/20 text-primary-foreground hover:bg-primary/30"
        >
          <Plus className="mr-2 h-4 w-4" />
          New journal entry
        </Button>
      ) : (
        <Card variant="light" className="border-white/10 bg-white/5">
          <CardHeader>
            <CardTitle className="text-lg text-foreground">
              Capture a moment
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              value={newEntry}
              onChange={(e) => setNewEntry(e.target.value)}
              placeholder="What are you thinking about right now? Document your insights, questions, or decisions..."
              rows={5}
              autoFocus
            />
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                {latestVersion && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-1 text-[11px] uppercase tracking-[0.2em] text-primary-foreground">
                    <LinkIcon className="h-3 w-3" />
                    Link {latestVersion.snapshot}
                  </span>
                )}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  className="rounded-full px-4 text-sm"
                  onClick={() => {
                    setIsAdding(false);
                    setNewEntry("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleAddEntry}
                  className="rounded-full px-4 text-sm font-semibold"
                >
                  Add entry
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {journal.length === 0 ? (
          <Card
            variant="light"
            className="border-dashed border-white/10 bg-white/5"
          >
            <CardContent className="py-12 text-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, ease: [0.34, 1.56, 0.64, 1] }}
                className="mb-4"
              >
                <BookOpen className="mx-auto h-10 w-10 text-primary/70" />
              </motion.div>
              <p className="font-display text-lg text-foreground">
                Your journey starts here
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Capture pivots, customer insights, and breakthrough moments as
                they happen
              </p>
            </CardContent>
          </Card>
        ) : (
          journal
            .slice()
            .reverse()
            .map((entry) => {
              const linkedVersion = getVersionSnapshot(entry.linkedVersion);
              return (
                <Card
                  key={entry.id}
                  variant="light"
                  className="border-white/10 bg-white/5 transition hover:border-white/20"
                >
                  <CardContent className="space-y-4 pt-6">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.24em] text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        {format(
                          new Date(entry.timestamp),
                          "MMM d, yyyy h:mm a",
                        )}
                      </div>
                      {linkedVersion && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-3 py-1 text-[11px] uppercase tracking-[0.28em] text-primary-foreground">
                          <LinkIcon className="h-3 w-3" />
                          {linkedVersion.snapshot}
                        </span>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-foreground">
                      {entry.content}
                    </p>
                  </CardContent>
                </Card>
              );
            })
        )}
      </div>
    </div>
  );
}
