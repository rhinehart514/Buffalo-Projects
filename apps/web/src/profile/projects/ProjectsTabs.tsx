import { IndexFilters } from "@/components/patterns/IndexFilters";
import { PROJECTS_PATH } from "@/lib/pagePaths";

export const SOURCES_TAB = `${PROJECTS_PATH}?view=sources`;

/** Projects' two views in its bar: the board, and what each project reads. */
export function ProjectsTabs({ current }: { current: "board" | "sources" }) {
  return (
    // The page's purpose gives way in a full bar, never a tab.
    <div className="flex-none">
      <IndexFilters
        label="Projects"
        look="bar"
        current={current === "board" ? PROJECTS_PATH : SOURCES_TAB}
        filters={[
          { href: PROJECTS_PATH, label: "Board" },
          { href: SOURCES_TAB, label: "Sources" },
        ]}
      />
    </div>
  );
}
