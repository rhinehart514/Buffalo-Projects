"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { EmailVerificationPrompt } from "@/components/auth/EmailVerificationPrompt";
import { FormPage } from "@/components/patterns/FormPage";
import { DoorMoment } from "@/emailDoor/DoorMoment";
import { DoorTextAction, EmailDoorField } from "@/emailDoor/EmailDoorField";
import { authContext } from "@/lib/authContext";
import { useAuthStore } from "@/stores/authStore";

/**
 * Resource access (claiming an organization) needs a verified login and no
 * Builder record. The emailed link verifies the address, so it is the way in.
 */
export function ManagementSignUpScreen({
  destination,
}: {
  destination: string;
}) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const context = authContext(destination);

  useEffect(() => {
    if (user?.emailVerified) {
      router.push(destination);
    }
  }, [user, router, destination]);

  // A password account that never verified its address finishes verifying.
  if (user && !user.emailVerified) {
    return (
      <FormPage width="narrow">
        <EmailVerificationPrompt
          email={user.email}
          onVerified={() => router.push(destination)}
        />
      </FormPage>
    );
  }

  return (
    <DoorMoment
      title="Continue with your email."
      lead={context.signupDescription}
      aside={
        <DoorTextAction
          href={`/signin?redirect=${encodeURIComponent(destination)}`}
        >
          Have a password? Sign in
        </DoorTextAction>
      }
    >
      <EmailDoorField
        startOpen
        showLabel
        returnTo={destination}
        actionLabel="Continue with email"
      />
    </DoorMoment>
  );
}
