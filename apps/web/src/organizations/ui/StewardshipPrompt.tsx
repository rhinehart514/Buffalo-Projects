import { Link } from "@/components/common/Link";
import { organizationPath } from "@/lib/pagePaths";

type Stewardship = "unclaimed" | "pending" | "stewarded" | "disputed";

/**
 * Who keeps an Organization's page, and the one move that fits a visitor.
 * The people who answer for it never see this: their own controls take its
 * place on the page (`profile/OrganizationTeam`).
 */
export function StewardshipPrompt({
  slug,
  name,
  stewardship,
  classNames,
}: {
  slug: string;
  name: string;
  stewardship: Stewardship;
  classNames: { link: string };
}) {
  const page = organizationPath(slug);
  const prompt =
    stewardship === "stewarded"
      ? {
          heading: "Kept by its team",
          body: `${name} keeps this page and its listings up to date. Something wrong?`,
          href: `${page}/corrections`,
          label: "Report a correction",
        }
      : stewardship !== "unclaimed"
        ? {
            heading: "Being confirmed",
            body: "Someone from here asked to keep this page. It goes live once they’re confirmed.",
            href: `${page}/corrections`,
            label: "Report a correction",
          }
        : {
            heading: `Work at ${name}?`,
            body: "Confirm this page, then post roles and events and correct what listings get wrong.",
            href: `${page}/claim`,
            label: "Confirm this page",
          };

  return (
    <>
      <h2>{prompt.heading}</h2>
      <p>{prompt.body}</p>
      <Link className={classNames.link} href={prompt.href}>
        {prompt.label} <span aria-hidden="true">→</span>
      </Link>
    </>
  );
}
