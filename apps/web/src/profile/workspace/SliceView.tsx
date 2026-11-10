import type { SliceModel } from "./contracts";
import styles from "./Workspace.module.css";

import { Plate } from "@/components/composition/Plate";
import { StackChart } from "@/components/composition/RecordMarks";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/**
 * The slice one reader opens from a link. The answer to their question comes
 * first; each claim names what they asked for and where the evidence is; what
 * the record doesn't hold is said at the same size as what it does.
 */
export function SliceView({ model }: { model: SliceModel }) {
  return (
    <div className={styles["slice"]}>
      <Plate tone="raised" className={styles["who"]}>
        <p className={styles["label"]}>
          For {model.reader} · {model.role}
        </p>
        <div className={styles["stack"]}>
          <p className={cn(styles["meta"], styles["muted"])}>{model.person}</p>
          <h1 className={styles["headline"]}>{model.headline}</h1>
          <div className={styles["actions"]}>
            <Button size="lg">Reply to {model.person.split(" ")[0]}</Button>
          </div>
        </div>
        <div className={styles["stack"]}>
          <StackChart
            series={model.fourWeeks}
            width={600}
            cell={6}
            gap={2}
            columnsPerDay={2}
            weekGap={16}
            latestDays={7}
            label={model.chartSays}
          />
          <p className={cn(styles["meta"], styles["muted"])}>
            {model.chartSays}
          </p>
        </div>
      </Plate>

      <div className={styles["claims"]}>
        {model.claims.map((claim) => (
          <Plate key={claim.asked} aria-label={claim.asked}>
            <p className={cn(styles["meta"], styles["muted"])}>{claim.asked}</p>
            <p className={styles["statement"]}>{claim.evidence}</p>
            <a
              href={claim.href}
              className={cn(styles["meta"], styles["yours"])}
            >
              {claim.source}
            </a>
          </Plate>
        ))}
      </div>

      <Plate tone="ink" className={cn(styles["strip"], styles["wide"])}>
        <p className={styles["statement"]}>{model.missing}</p>
        <p className={cn(styles["meta"], styles["quiet"])}>{model.closes}</p>
      </Plate>
    </div>
  );
}
