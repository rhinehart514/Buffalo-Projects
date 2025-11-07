"use client";

import { Mail, MapPin, Calendar } from "lucide-react";

import { Button } from "@/components/unified";

interface ProfileHeaderProps {
  displayName: string;
  initials: string;
  email?: string | null;
  photoURL?: string | null;
  buffaloConnection?: string;
  memberSince: string;
  bio?: string;
  isEditing: boolean;
  onEditClick: () => void;
}

export function ProfileHeader({
  displayName,
  initials,
  email,
  photoURL,
  buffaloConnection,
  memberSince,
  bio,
  isEditing,
  onEditClick,
}: ProfileHeaderProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-4">
          {/* Avatar - YC/SF Style: Sharp, monochrome */}
          <div className="relative">
            <div className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-border bg-black text-xl font-bold text-white">
              {photoURL ? (
                <img
                  src={photoURL}
                  alt={displayName}
                  className="h-full w-full rounded-lg object-cover"
                />
              ) : (
                initials
              )}
            </div>
          </div>

          {/* Name and info - Tighter spacing */}
          <div className="flex flex-col justify-center space-y-1">
            <h1 className="font-display text-2xl font-bold leading-tight text-foreground">
              {displayName}
            </h1>
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              {email && (
                <div className="flex items-center gap-1">
                  <Mail className="h-3 w-3" />
                  {email}
                </div>
              )}
              {buffaloConnection && (
                <div className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {buffaloConnection}
                </div>
              )}
              <div className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Member since {memberSince}
              </div>
            </div>
          </div>
        </div>

        {/* Edit Button */}
        {!isEditing && (
          <Button
            variant="outline"
            size="sm"
            onClick={onEditClick}
            className="w-full sm:w-auto"
          >
            Edit Profile
          </Button>
        )}
      </div>

      {/* Bio - Tighter leading */}
      {!isEditing && bio && (
        <p className="text-sm text-muted-foreground leading-snug max-w-2xl">
          {bio}
        </p>
      )}
    </div>
  );
}
