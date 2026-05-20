import { toast } from "sonner";

import { fireConfetti } from "./confetti";

interface CelebrationOptions {
  handle: string;
}

/**
 * Fire confetti + show a rich toast with share links after milestone submission.
 */
export function celebrateMilestone({ handle }: CelebrationOptions) {
  fireConfetti();

  const proofUrl = `https://buffaloprojects.com/b/${handle}`;
  const tweetText = encodeURIComponent(
    `Just shipped a new milestone with @BuffaloProjects. Check out my project-backed profile: ${proofUrl}`,
  );
  const linkedInUrl = encodeURIComponent(proofUrl);

  toast("Milestone shipped!", {
    description: `Your profile project has been updated.`,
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
