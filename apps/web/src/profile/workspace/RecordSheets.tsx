import type { Fit, FitsModel, RecordModel, RecordSource } from "./contracts";
import styles from "./Workspace.module.css";

import { Plate } from "@/components/composition/Plate";
import { UnitGrid } from "@/components/composition/RecordMarks";
import { cn } from "@/lib/utils";

const FIT_SQUARE = 16;
const FIT_GAP = 5;

function SourceRow({ source }: { source: RecordSource }) {
  const missing = source.visibility === "missing";
  return (
    <div className={cn(styles["row"], styles["sourceRow"])}>
      <span className={styles["rowName"]}>{source.name}</span>
      <span className={missing ? styles["muted"] : undefined}>
        {source.says}
      </span>
      <span className={cn(styles["meta"], styles["muted"])}>
        {source.amount}
      </span>
      <span
        className={cn(
          styles["meta"],
          source.visibility === "slice" ? styles["yours"] : styles["muted"],
        )}
      >
        {source.visibilityWord}
      </span>
    </div>
  );
}

/** Your record: every source it is built from and who can see each one. */
export function RecordSheet({ model }: { model: RecordModel }) {
  return (
    <div className={styles["sheet"]}>
      <header className={styles["sheetHead"]}>
        <p className={cn(styles["label"], styles["muted"])}>Your record</p>
        <h1 className={styles["title"]}>{model.statement}</h1>
      </header>
      <div className={styles["list"]}>
        {model.sources.map((source) => (
          <SourceRow key={source.id} source={source} />
        ))}
      </div>
      <Plate tone="ink" className={styles["strip"]}>
        <p className={styles["statement"]}>{model.closedNote}</p>
      </Plate>
    </div>
  );
}

function FitRow({ fit, lead }: { fit: Fit; lead: boolean }) {
  const skip = fit.verdict === "skip";
  return (
    <div
      className={cn(
        styles["row"],
        styles["fitRow"],
        lead && styles["fitLead"],
        skip && styles["muted"],
      )}
    >
      <UnitGrid
        total={fit.asked}
        filled={fit.inRecord}
        width={fit.asked * (FIT_SQUARE + FIT_GAP) - FIT_GAP}
        columns={fit.asked}
        gap={FIT_GAP}
        label={`${fit.inRecord} of the ${fit.asked} things asked for are in your record`}
      />
      <span>
        <span className={styles["rowName"]}>{fit.employer}</span>
        <span className={cn(styles["meta"], styles["muted"])}> {fit.role}</span>
        <span className={cn(styles["meta"], styles["muted"])}>
          <br />
          {fit.note}
        </span>
      </span>
      <span className={styles["meta"]}>{fit.pay}</span>
      <span className={cn(styles["meta"], styles["muted"])}>{fit.posted}</span>
      <span
        className={cn(
          styles["meta"],
          fit.verdict === "draft-ready" ? styles["yours"] : styles["muted"],
        )}
      >
        {fit.verdictWord}
      </span>
    </div>
  );
}

/** What fits: every open role worth reading, best first, with the reason. */
export function FitsSheet({ model }: { model: FitsModel }) {
  return (
    <div className={styles["sheet"]}>
      <header className={styles["sheetHead"]}>
        <p className={cn(styles["label"], styles["muted"])}>What fits</p>
        <h1 className={styles["title"]}>
          The squares are what each posting asks for. The dark ones are in your
          record.
        </h1>
      </header>
      <div className={styles["list"]}>
        {model.fits.map((fit, index) => (
          <FitRow key={fit.id} fit={fit} lead={index === 0} />
        ))}
      </div>
      <Plate tone="ink" className={styles["strip"]}>
        <p className={styles["statement"]}>{model.coverage}</p>
      </Plate>
    </div>
  );
}
