"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button, Input, Label } from "@/components/unified";
import { AlertCircle, Loader2, Users, LogOut } from "@/icons";
import { groupService } from "@/services/groupService";
import { useWorkspaceStore } from "@/stores/workspaceStore";

interface JoinGroupDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function JoinGroupDialog({ isOpen, onClose }: JoinGroupDialogProps) {
  const [groupCode, setGroupCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace);
  const joinGroupCode = useWorkspaceStore((state) => state.joinGroupCode);
  const leaveGroupCode = useWorkspaceStore((state) => state.leaveGroupCode);

  const currentGroupCode = currentWorkspace?.classCode;
  const isInGroup = Boolean(currentGroupCode);

  const handleJoin = async () => {
    if (!groupCode.trim()) {
      setError("Please enter a group code");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Validate group exists
      const group = await groupService.getGroup(groupCode.trim().toUpperCase());
      if (!group) {
        setError("Group not found. Please check the code and try again.");
        setLoading(false);
        return;
      }

      // Join the group
      await joinGroupCode(groupCode.trim().toUpperCase());

      toast.success(`Joined group "${group.name}"`);
      setGroupCode("");
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to join group";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleLeave = async () => {
    setLoading(true);
    setError(null);

    try {
      await leaveGroupCode();
      toast.success("Left group successfully");
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to leave group";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setGroupCode("");
    setError(null);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            {isInGroup ? "Group Membership" : "Join a Group"}
          </DialogTitle>
          <DialogDescription>
            {isInGroup
              ? "This project is currently shared with a group. The group leader can view your project."
              : "Enter a group code to share this project with a group leader. They'll be able to view your progress."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {isInGroup ? (
            // Currently in a group
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/50 p-4">
                <p className="text-sm font-medium">Current Group</p>
                <p className="text-lg font-mono mt-1">{currentGroupCode}</p>
              </div>

              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Leaving the group will make this project private again. The group leader will no longer be able to view it.
                </AlertDescription>
              </Alert>
            </div>
          ) : (
            // Not in a group - show join form
            <div className="space-y-2">
              <Label htmlFor="groupCode">Group Code</Label>
              <Input
                id="groupCode"
                placeholder="Enter 6-character code"
                value={groupCode}
                onChange={(e) => setGroupCode(e.target.value.toUpperCase())}
                disabled={loading}
                maxLength={6}
                className="font-mono text-center text-lg tracking-widest"
              />
              <p className="text-xs text-muted-foreground">
                Get this code from your group leader
              </p>
            </div>
          )}

          {/* Error Display */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Privacy Notice for joining */}
          {!isInGroup && (
            <div className="rounded-lg border bg-amber-50 dark:bg-amber-950/20 p-3">
              <p className="text-xs text-amber-800 dark:text-amber-200">
                <strong>Note:</strong> Joining a group will allow the group leader to view your full project including canvas and documents. Encryption will be disabled for this project.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={loading}>
            Cancel
          </Button>
          {isInGroup ? (
            <Button
              variant="destructive"
              onClick={() => void handleLeave()}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Leaving...
                </>
              ) : (
                <>
                  <LogOut className="mr-2 h-4 w-4" />
                  Leave Group
                </>
              )}
            </Button>
          ) : (
            <Button
              onClick={() => void handleJoin()}
              disabled={loading || !groupCode.trim()}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Joining...
                </>
              ) : (
                "Join Group"
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
