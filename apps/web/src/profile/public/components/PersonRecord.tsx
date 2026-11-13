import type { PastRole } from "@/background/contracts";
import type { ProfileGridRow } from "@/projectImport/profileGrid";

/**
 * What a person has done and what they're making, as they let it out: past
 * roles in their own words, only when they turned that on, and the things
 * they made public that say what they are in a line. Server-rendered; rows,
 * not cards.
 */
export function PersonRecord({
  roles,
  making,
}: {
  roles: readonly PastRole[];
  making: readonly ProfileGridRow[];
}) {
  const said = making.filter((row) => row.line);
  if (roles.length === 0 && said.length === 0) {
    return null;
  }
  return (
    <div className="grid gap-10 md:grid-cols-2">
      {said.length > 0 ? (
        <section aria-labelledby="making-heading" className="space-y-3">
          <h2
            id="making-heading"
            className="text-sm font-medium text-foreground-secondary"
          >
            Making
          </h2>
          <ul className="space-y-4">
            {said.map((row) => (
              <li key={row.repo} className="space-y-1">
                {row.liveUrl ? (
                  <a
                    href={row.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-foreground underline-offset-2 hover:underline focus-blue"
                  >
                    {row.title}
                  </a>
                ) : (
                  <p className="font-medium text-foreground">{row.title}</p>
                )}
                <p className="text-sm text-foreground-secondary">{row.line}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {roles.length > 0 ? (
        <section aria-labelledby="done-heading" className="space-y-3">
          <h2
            id="done-heading"
            className="text-sm font-medium text-foreground-secondary"
          >
            Has done, in their own words
          </h2>
          <ol className="space-y-3">
            {roles.map((role) => (
              <li
                key={`${role.title}\n${role.when ?? ""}`}
                className="flex flex-wrap items-baseline justify-between gap-x-4"
              >
                <span className="font-medium text-foreground">
                  {role.title}
                  {role.at ? (
                    <span className="font-normal text-foreground-secondary">
                      {" "}
                      · {role.at}
                    </span>
                  ) : null}
                </span>
                {role.when ? (
                  <span className="font-mono text-xs text-foreground-secondary">
                    {role.when}
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
