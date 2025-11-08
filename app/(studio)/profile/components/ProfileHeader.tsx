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
        <div className="flex gap-3 sm:gap-4">
          {/* Avatar - Larger on desktop */}
          <div className="relative shrink-0">
            <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-lg border-2 border-border bg-black text-lg sm:text-xl font-bold text-white transition-transform hover:scale-105">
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

          {/* Name and info - Better wrapping on mobile */}
          <div className="flex min-w-0 flex-1 flex-col justify-center space-y-1.5">
            <h1 className="font-display text-xl sm:text-2xl font-bold leading-tight text-foreground truncate">
              {displayName}
            </h1>
            <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:gap-3 text-xs text-muted-foreground">
              {email && (
                <div className="flex items-center gap-1 min-w-0">
                  <Mail className="h-3 w-3 shrink-0" />
                  <span className="truncate">{email}</span>
                </div>
              )}
              {buffaloConnection && (
                <div className="flex items-center gap-1">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span>{buffaloConnection}</span>
                </div>
              )}
              <div className="flex items-center gap-1">
                <Calendar className="h-3 w-3 shrink-0" />
                <span>Member since {memberSince}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Edit Button - Better mobile placement */}
        {!isEditing && (
          <Button
            variant="outline"
            size="sm"
            onClick={onEditClick}
            className="w-full sm:w-auto sm:shrink-0"
          >
            Edit Profile
          </Button>
        )}
      </div>

      {/* Bio - Better line height and max width */}
      {!isEditing && bio && (
        <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
          {bio}
        </p>
      )}
    </div>
  );
}
