import { toast } from "sonner";

import { fireConfetti } from "./confetti";

interface CelebrationOptions {
  week: number;
  handle: string;
  isCompletion?: boolean;
}

/**
 * Fire confetti + show a rich toast with share links after milestone submission.
 */
export function celebrateMilestone({
  week,
  handle,
  isCompletion,
}: CelebrationOptions) {
  fireConfetti();

  const proofUrl = `https://buffaloprojects.com/b/${handle}`;
  const tweetText = encodeURIComponent(
    `Just shipped my Week ${week} milestone with @BuffaloProjects. Check out my project-backed profile: ${proofUrl}`,
  );
  const linkedInUrl = encodeURIComponent(proofUrl);

  const title = isCompletion ? "Program complete!" : "Milestone shipped!";
  const description = isCompletion
    ? `You shipped all 5 milestones. Your profile project is live.`
    : `Week ${week} milestone submitted. Your profile project has been updated.`;

  toast(title, {
    description,
    duration: 8000,
    action: {
      label: "Share on X",
      onClick: () => {
        window.open(
          `https://twitter.com/intent/tweet?text=${tweetText}`,
          "_blank",
          "noopener,noreferrer",
        );
      },
    },
    cancel: {
      label: "Share on LinkedIn",
      onClick: () => {
        window.open(
          `https://www.linkedin.com/sharing/share-offsite/?url=${linkedInUrl}`,
          "_blank",
          "noopener,noreferrer",
        );
      },
    },
  });
}
