import { PostJob } from "./PostJob";

import { publicPageMetadata } from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";

const TITLE = "Post a job in Buffalo and WNY, free | Buffalo Projects";
const DESCRIPTION =
  "Paste your job posting, or a link to it. It goes on Buffalo Projects free, and people apply straight to you.";

export const metadata = publicPageMetadata({
  path: "/employers",
  title: { absolute: TITLE },
  description: DESCRIPTION,
  share: { title: TITLE, description: DESCRIPTION, image: SITE_SHARE_IMAGE },
});

export default async function EmployersPage({
  searchParams,
}: {
  searchParams: Promise<{
    sent?: string | string[];
    employer?: string | string[];
  }>;
}) {
  const { sent, employer } = await searchParams;
  const [named = ""] = [employer].flat();
  return (
    <PostJob
      waiting={sent === "review"}
      // An employer's own page sends people here by name.
      employer={named.slice(0, 240)}
    />
  );
}
