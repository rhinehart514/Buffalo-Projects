"use client";

import { useRouter } from "next/navigation";

import { alertsRequest } from "./client";
import { MANAGE_ALERTS_PATH } from "./contracts";
import {
  saveSearchLabel,
  type SaveSearchDependencies,
} from "./saveSearchState";
import { sendVerificationEmail } from "./sendVerificationEmail";

import { say } from "@/components/patterns/Say/say";
import AnalyticsService from "@/services/analyticsService";
import { useAuthStore } from "@/stores/authStore";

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
      if (outcome.status === "saved") {
        AnalyticsService.track("alert_subscribed", {
          verified: outcome.verified,
        });
      }
      if (outcome.status === "error") {
        say({
          look: "toast",
          tone: "failed",
          text: saveSearchLabel(outcome),
          action: outcome.full ? manage : undefined,
          irreversible: true,
        });
      } else if (outcome.status === "saved" && outcome.verified) {
        say({
          look: "toast",
          tone: "done",
          text: "Search saved",
          detail: "New matches arrive by email.",
          action: manage,
          irreversible: true,
        });
      } else if (outcome.status === "saved") {
        say({
          look: "toast",
          tone: "done",
          text: "Search saved",
          detail:
            "Alert emails only go to a verified address. Verify yours to receive them.",
          action: {
            label: "Send verification email",
            onClick: () =>
              void sendVerificationEmail().then(
                () =>
                  say({
                    look: "toast",
                    tone: "done",
                    text: "Verification email sent.",
                    irreversible: true,
                  }),
                () =>
                  say({
                    look: "toast",
                    tone: "failed",
                    text: "Could not send the verification email.",
                    irreversible: true,
                  }),
              ),
          },
          irreversible: true,
        });
      }
    },
  };
}
