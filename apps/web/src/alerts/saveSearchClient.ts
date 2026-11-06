"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { alertsRequest } from "./client";
import { MANAGE_ALERTS_PATH } from "./contracts";
import {
  saveSearchLabel,
  type SaveSearchDependencies,
} from "./saveSearchState";
import { sendVerificationEmail } from "./sendVerificationEmail";

import { useAuthStore } from "@/stores/authStore";

/** The signed-in person, the router, and toasts for the live map. */
export function useSaveSearchDependencies(): SaveSearchDependencies {
  const viewer = useAuthStore((state) =>
    state.initialized && !state.loading ? state.user : null,
  );
  const signedOut = useAuthStore(
    (state) => state.initialized && !state.loading && !state.user,
  );
  const router = useRouter();
  const manage = {
    label: "Manage",
    onClick: () => router.push(MANAGE_ALERTS_PATH),
  };
  return {
    viewer,
    signedOut,
    returnPath: () => `${window.location.pathname}${window.location.search}`,
    navigate: (path) => router.push(path),
    request: alertsRequest,
    announce: (outcome) => {
      if (outcome.status === "error") {
        toast.error(
          saveSearchLabel(outcome),
          outcome.full ? { action: manage } : {},
        );
      } else if (outcome.status === "saved" && outcome.verified) {
        toast.success("Search saved", {
          description: "New matches arrive by email.",
          action: manage,
        });
      } else if (outcome.status === "saved") {
        toast.success("Search saved", {
          description:
            "Alert emails only go to a verified address. Verify yours to receive them.",
          action: {
            label: "Send verification email",
            onClick: () =>
              void sendVerificationEmail().then(
                () => toast.success("Verification email sent."),
                () => toast.error("Could not send the verification email."),
              ),
          },
        });
      }
    },
  };
}
