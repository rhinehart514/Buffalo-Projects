import { IndexFilters } from "@/components/patterns/IndexFilters";

const BOARD = "/projects";
export const SOURCES_TAB = "/projects?view=sources";

/** Projects' two views in its bar: the board, and what each project reads. */
export function ProjectsTabs({ current }: { current: "board" | "sources" }) {
  return (
    // The page's purpose gives way in a full bar, never a tab.
    <div className="flex-none">
      <IndexFilters
        label="Projects"
        look="bar"
        current={current === "board" ? BOARD : SOURCES_TAB}
        filters={[
          { href: BOARD, label: "Board" },
          { href: SOURCES_TAB, label: "Sources" },
        ]}
      />
    </div>
  );
}
