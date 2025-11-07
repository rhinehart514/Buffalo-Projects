"use client";

import { useState, useEffect } from "react";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui-next";
import { Textarea } from "@/components/ui-next";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/unified";
import { Button } from "@/components/unified";
import type { User } from "@/types";

interface ProfileEditDialogProps {
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updates: {
    firstName?: string;
    lastName?: string;
    bio?: string;
    buffaloConnection?: string;
    displayName?: string;
  }) => Promise<void>;
  saving?: boolean;
}

export function ProfileEditDialog({
  user,
  isOpen,
  onClose,
  onSave,
  saving = false,
}: ProfileEditDialogProps) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [bio, setBio] = useState("");
  const [buffaloConnection, setBuffaloConnection] = useState("");

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || "");
      setLastName(user.lastName || "");
      setBio(user.bio || "");
      setBuffaloConnection(user.buffaloConnection || "");
    }
  }, [user]);

  const handleSave = async () => {
    const updates: Parameters<typeof onSave>[0] = {
      firstName: firstName.trim() || undefined,
      lastName: lastName.trim() || undefined,
      bio: bio.trim() || undefined,
      buffaloConnection: buffaloConnection.trim() || undefined,
    };

    // Update displayName if first/last name changed
    if (updates.firstName || updates.lastName) {
      updates.displayName = [updates.firstName, updates.lastName]
        .filter(Boolean)
        .join(" ");
    }

    await onSave(updates);
  };

  const handleCancel = () => {
    // Reset form to current user values
    setFirstName(user.firstName || "");
    setLastName(user.lastName || "");
    setBio(user.bio || "");
    setBuffaloConnection(user.buffaloConnection || "");
    onClose();
  };

  if (!isOpen) {
    return null;
  }

  return (
    <Card className="rounded-lg border border-border bg-card">
      <CardHeader>
        <CardTitle className="text-lg text-foreground">Edit Profile</CardTitle>
        <CardDescription className="text-xs text-muted-foreground">
          Update your personal information and Buffalo connection
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="firstName" className="text-xs">
              First Name
            </Label>
            <Input
              id="firstName"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Enter first name"
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lastName" className="text-xs">
              Last Name
            </Label>
            <Input
              id="lastName"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Enter last name"
              className="h-9"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bio" className="text-xs">
            Bio
          </Label>
          <Textarea
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell us about yourself..."
            rows={3}
            className="resize-none text-sm"
          />
          <p className="text-xs text-muted-foreground">
            Brief description about yourself and your entrepreneurial journey
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="buffaloConnection" className="text-xs">
            Buffalo Connection
          </Label>
          <Input
            id="buffaloConnection"
            value={buffaloConnection}
            onChange={(e) => setBuffaloConnection(e.target.value)}
            placeholder="e.g., UB Student, Local Founder, Canisius Alumni"
            className="h-9"
          />
          <p className="text-xs text-muted-foreground">
            Your connection to the Buffalo entrepreneurship community
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            onClick={() => {
              void handleSave();
            }}
            disabled={saving}
            size="sm"
          >
            {saving ? "Saving..." : "Save Changes"}
          </Button>
          <Button
            variant="ghost"
            onClick={handleCancel}
            disabled={saving}
            size="sm"
          >
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
