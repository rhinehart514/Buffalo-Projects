import { Button, ButtonLink } from "@/components/ui/Button";
import type { LeaveView } from "@/waitlist/emailsLeave";

/**
 * What the leave link in the waitlist email opens. It says whose address the
 * link is for (partly hidden) and takes one press to leave. A link that is
 * not valid says only that, so nobody learns whether an address is in line.
 */
export function LeaveScreen({
  token,
  view,
  failed = false,
}: {
  token: string;
  view: LeaveView;
  /** The last press did not go through. */
  failed?: boolean;
}) {
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-6 py-16">
      <p className="text-sm font-semibold text-foreground">Buffalo Projects</p>
      {view.kind === "invalid" ? (
        <>
          <h1 className="text-3xl font-semibold text-foreground">
            This link doesn&rsquo;t work.
          </h1>
          <p className="text-foreground-secondary">
            Nothing was changed. Open the link from your most recent Buffalo
            Projects email, or sign in to leave the list from your profile.
          </p>
        </>
      ) : null}

      {view.kind === "waiting" ? (
        <>
          <h1 className="text-3xl font-semibold text-foreground">
            Take {view.email} off the list?
          </h1>
          <p className="text-foreground-secondary">
            You&rsquo;ll lose your place in line and what you told us
            you&rsquo;re making. You can join again later, at the end of the
            line.
          </p>
          {failed ? (
            <p role="alert" className="text-foreground">
              That didn&rsquo;t go through, and nothing was changed. Try again
              in a minute.
            </p>
          ) : null}
          <form
            method="post"
            action={`/api/waitlist/leave/${encodeURIComponent(token)}`}
          >
            <Button type="submit">Take me off the list</Button>
          </form>
        </>
      ) : null}

      {view.kind === "admitted" ? (
        <>
          <h1 className="text-3xl font-semibold text-foreground">
            {view.email} is already in.
          </h1>
          <p className="text-foreground-secondary">
            You were let in, so there is no line to leave. To close your
            account, go to your account settings.
          </p>
          <div>
            <ButtonLink href="/app/settings" variant="secondary">
              Open account settings
            </ButtonLink>
          </div>
        </>
      ) : null}

      {view.kind === "gone" ? (
        <>
          <h1 className="text-3xl font-semibold text-foreground">
            {view.email
              ? `${view.email} is not on the list.`
              : "This address is not on the list."}
          </h1>
          <p className="text-foreground-secondary">
            You won&rsquo;t get any more emails about the list. If you change
            your mind, you can join again.
          </p>
          <div>
            <ButtonLink href="/beta" variant="secondary">
              Join again
            </ButtonLink>
          </div>
        </>
      ) : null}
    </div>
  );
}
