"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { AuthHeader } from "@/components/auth/FocusShell";
import { FormPage } from "@/components/patterns/FormPage";
import {
  completeDoor,
  recallDoorEmail,
  rememberDoorEmail,
  stashDoorSaid,
} from "@/emailDoor/client";
import {
  DoorAddressForm,
  DoorMove,
  EmailDoorField,
} from "@/emailDoor/EmailDoorField";
import { setSessionCookie } from "@/lib/http/sessionCookie";
import AnalyticsService from "@/services/analyticsService";
import { requireFirebaseAuth } from "@/services/firebaseAuthClient";
import { pagePerson } from "@/services/http/pagePerson";

type Stage = "signing" | "ask" | "expired" | "failed";

const EXPIRED_CODES = new Set([
  "auth/invalid-action-code",
  "auth/expired-action-code",
]);

/** One step of opening the link, in the Form column. */
function Moment({
  title,
  lead,
  role,
  children,
}: {
  title: string;
  lead?: string;
  role?: "status";
  children?: ReactNode;
}) {
  return (
    <FormPage width="narrow">
      <div role={role}>
        <AuthHeader title={title} description={lead} />
        {children}
      </div>
    </FormPage>
  );
}

/** Opening the emailed link: sign in, create the account if new, finish, go. */
export function LinkScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const door = params.get("door");
  const [stage, setStage] = useState<Stage>("signing");
  const [askError, setAskError] = useState<string | null>(null);
  const started = useRef(false);
  const address = useRef("");

  const finish = useCallback(
    async (email: string) => {
      address.current = email;
      const { isSignInWithEmailLink, signInWithEmailLink } =
        await import("firebase/auth");
      const auth = requireFirebaseAuth();
      const href = window.location.href;
      if (!door || !isSignInWithEmailLink(auth, href)) {
        setStage("expired");
        return;
      }
      setStage("signing");
      try {
        // A link's code works once. After a failed finish the person is already
        // in, so a retry goes straight to the second half.
        await auth.authStateReady();
        const current = auth.currentUser;
        const user =
          current?.email?.toLowerCase() === email
            ? current
            : (await signInWithEmailLink(auth, email, href)).user;
        rememberDoorEmail(email);
        if (user !== current) {
          AnalyticsService.signedIn("email", user);
        }
        if (!pagePerson.isFor(user)) {
          // Someone else was signed in here. The page is loading again as
          // this person, and finishes the link then.
          return;
        }
        await setSessionCookie(true);
        const idToken = await user.getIdToken();
        const result = await completeDoor(idToken, door);
        if (result.status === "done") {
          if (result.said) {
            stashDoorSaid(result.said);
          }
          router.replace(result.returnTo);
        } else if (result.status === "expired") {
          setStage("expired");
        } else {
          setStage("failed");
        }
      } catch (error) {
        const code =
          error instanceof Error && "code" in error ? String(error.code) : "";
        if (code === "auth/invalid-email") {
          setAskError("That isn't the address this link was sent to.");
          setStage("ask");
        } else if (EXPIRED_CODES.has(code)) {
          setStage("expired");
        } else {
          setStage("failed");
        }
      }
    },
    [door, router],
  );

  useEffect(() => {
    if (started.current) {
      return;
    }
    started.current = true;
    const remembered = recallDoorEmail().trim().toLowerCase();
    if (remembered) {
      void finish(remembered);
    } else {
      setStage("ask");
    }
  }, [finish]);

  const onAsk = (typed: string) => {
    setAskError(null);
    void finish(typed);
  };

  if (stage === "signing") {
    return <Moment role="status" title="Signing you in…" />;
  }

  if (stage === "ask") {
    return (
      <Moment
        title="Which email did you use?"
        lead="This link was opened somewhere new, so we need it once."
      >
        <DoorAddressForm onSubmit={onAsk} error={askError} />
      </Moment>
    );
  }

  if (stage === "expired") {
    return (
      <Moment
        title="That link has run out."
        lead="A link works once, for an hour. Get a fresh one."
      >
        <EmailDoorField startOpen showLabel defaultEmail={recallDoorEmail()} />
      </Moment>
    );
  }

  return (
    <Moment
      title="That didn't go through."
      lead="Your link is still good. Try it again."
    >
      <DoorMove onClick={() => void finish(address.current)}>
        Try again
      </DoorMove>
    </Moment>
  );
}
