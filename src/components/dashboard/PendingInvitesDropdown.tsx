"use client";

import { IconBell, IconCheck, IconX } from "@tabler/icons-react";
import { m, AnimatePresence } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  usePendingInvites,
  type PendingInvite,
} from "@/hooks/usePendingInvites";
import { ANIMATIONS } from "@/lib/animations";

const ROLE_LABELS: Record<string, string> = {
  lead: "Lead",
  developer: "Developer",
  designer: "Designer",
  business: "Business",
  other: "Contributor",
};

function InviteRow({
  invite,
  onRespond,
}: {
  invite: PendingInvite;
  onRespond: (token: string, action: "accept" | "decline") => Promise<void>;
}) {
  const [responding, setResponding] = useState<"accept" | "decline" | null>(
    null,
  );

  const handleRespond = (action: "accept" | "decline") => {
    if (!invite.inviteToken) {
      return;
    }
    setResponding(action);
    void onRespond(invite.inviteToken, action).finally(() => {
      setResponding(null);
    });
  };

  const roleLabel = ROLE_LABELS[invite.role] ?? "Contributor";

  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="flex flex-col gap-3 rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] p-4"
    >
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium text-[#EAEDF3] line-clamp-1">
          {invite.projectTitle}
        </span>
        <span className="text-xs text-[#8B8FA5]">
          {invite.inviterName} invited you as {roleLabel}
        </span>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            handleRespond("accept");
          }}
          disabled={responding !== null}
          className="inline-flex flex-1 h-8 items-center justify-center gap-1.5 rounded-lg bg-[#3B82F6] text-xs font-medium text-white transition-colors hover:bg-[#60A5FA] disabled:opacity-50"
        >
          {responding === "accept" ? (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          ) : (
            <IconCheck size={14} />
          )}
          Accept
        </button>
        <button
          type="button"
          onClick={() => {
            handleRespond("decline");
          }}
          disabled={responding !== null}
          className="inline-flex flex-1 h-8 items-center justify-center gap-1.5 rounded-lg border border-[#FFFFFF14] bg-[#FFFFFF06] text-xs font-medium text-[#8B8FA5] transition-colors hover:bg-[#FFFFFF0A] hover:text-[#EAEDF3] disabled:opacity-50"
        >
          {responding === "decline" ? (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#8B8FA5]/30 border-t-[#8B8FA5]" />
          ) : (
            <IconX size={14} />
          )}
          Decline
        </button>
      </div>
    </m.div>
  );
}

export function PendingInvitesDropdown() {
  const { invites, loading, respondToInvite } = usePendingInvites();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const count = invites.length;

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  const handleRespond = async (
    inviteToken: string,
    action: "accept" | "decline",
  ) => {
    const success = await respondToInvite(inviteToken, action);
    if (success) {
      toast.success(
        action === "accept"
          ? "Invite accepted! You can now access this project."
          : "Invite declined.",
      );
    } else {
      toast.error("Failed to respond to invite. Please try again.");
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen(!open)}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] transition-colors hover:bg-[#FFFFFF0A]"
        aria-label="Notifications"
      >
        <IconBell size={18} className="text-[#8B8FA5]" />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#3B82F6] px-1 text-[10px] font-semibold text-white shadow-[0_0_8px_rgba(59,130,246,0.5)]">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <m.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={ANIMATIONS.transition.quick}
            className="absolute right-0 top-full mt-2 w-80 rounded-2xl border border-[#FFFFFF14] bg-[#0D1120]/95 p-4 shadow-[0_8px_40px_rgba(0,0,0,0.4)] backdrop-blur-[56px]"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#EAEDF3]">
                Project Invites
              </h3>
              {count > 0 && (
                <span className="text-xs text-[#8B8FA5]">{count} pending</span>
              )}
            </div>

            {loading ? (
              <div className="flex h-24 items-center justify-center">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#3B82F6]/30 border-t-[#3B82F6]" />
              </div>
            ) : count === 0 ? (
              <div className="flex h-24 flex-col items-center justify-center gap-2">
                <IconBell size={24} className="text-[#5C6078]" />
                <span className="text-sm text-[#5C6078]">
                  No pending invites
                </span>
              </div>
            ) : (
              <div className="flex max-h-80 flex-col gap-3 overflow-y-auto">
                <AnimatePresence mode="popLayout">
                  {invites.map((invite) => (
                    <InviteRow
                      key={invite.id}
                      invite={invite}
                      onRespond={handleRespond}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
