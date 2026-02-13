"use client";

import type { Builder, Stage } from "@/types/accelerator";
import { STAGE_META } from "@/types/accelerator";

interface MemberCardProps {
  member: Builder;
  isLead?: boolean;
}

export default function MemberCard({ member, isLead }: MemberCardProps) {
  const stageMeta = STAGE_META[member.currentStage as Stage];
  const lastActive = member.lastActiveAt
    ? new Date(member.lastActiveAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    : "—";

  return (
    <div className="flex items-center gap-4 border-b border-white/5 px-4 py-3">
      {/* Avatar */}
      <div className="relative h-9 w-9 shrink-0">
        {member.avatarUrl ? (
          <img
            src={member.avatarUrl}
            alt={member.name}
            className="h-9 w-9 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 font-mono text-sm text-white/60">
            {member.name.charAt(0).toUpperCase()}
          </div>
        )}
        {isLead && (
          <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#3B82F6] text-[8px] font-bold">
            ★
          </span>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-white">
            {member.name}
          </span>
          {isLead && (
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#3B82F6]">
              lead
            </span>
          )}
        </div>
        <div className="font-mono text-xs text-white/40">
          {stageMeta?.label ?? member.currentStage}
        </div>
      </div>

      {/* Last active */}
      <span className="font-mono text-[10px] text-white/30">{lastActive}</span>
    </div>
  );
}
