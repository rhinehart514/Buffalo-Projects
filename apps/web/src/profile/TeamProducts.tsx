"use client";

import { Link } from "next-view-transitions";

import styles from "./Instrument.module.css";
import { Face, Thumb } from "./parts";
import { projectPath } from "./paths";
import {
  teamProducts,
  type ProductGroup,
  type ProductLine,
} from "./productsModel";
import stage from "./Stage.module.css";
import { StageCell } from "./StageParts";
import { useProfile } from "./useProfile";

function Line({ line }: { line: ProductLine }) {
  const { row, owner } = line;
  const product = row.product;
  if (!product) {
    return null;
  }
  const name = (
    <span className={stage["productName"]} title={row.name}>
      {row.name}
    </span>
  );
  return (
    <div className={stage["productRow"]} role="row">
      <Thumb name={row.name} picture={row.picture} mark={row.icon} />
      <span className={stage["productWho"]}>
        {row.projectId && !owner ? (
          <Link href={projectPath(row)} className={stage["productLink"]}>
            {name}
          </Link>
        ) : (
          name
        )}
        {owner ? <Face person={owner} size={18} /> : null}
      </span>
      <StageCell product={product} />
      <span className={stage["productLast"]} title="When it last moved">
        {product.last}
      </span>
      <span
        className={stage["productMove"]}
        data-tone={line.tone}
        title={[line.who, line.text].filter(Boolean).join(" ")}
      >
        {line.who ? <b>{line.who}</b> : null}
        {line.text ? <span>{line.text}</span> : null}
      </span>
    </div>
  );
}

function Group({
  group,
  named,
}: {
  group: ProductGroup;
  /** A lone group is already what the section's heading counts. */
  named: boolean;
}) {
  return (
    <div
      className={stage["productGroup"]}
      role="rowgroup"
      aria-label={named ? undefined : group.word}
    >
      {named ? (
        <h3 className={stage["productGroupLabel"]}>
          {group.word} · {group.lines.length}
        </h3>
      ) : null}
      {group.lines.map((line) => (
        <Line key={line.row.id} line={line} />
      ))}
    </div>
  );
}

/**
 * Where the team's products stand: every project the team can see, grouped by
 * state, with what proves it, when it last moved and whose move it is.
 */
export function TeamProducts() {
  const profile = useProfile();
  if (profile.status !== "ready") {
    return null;
  }
  const groups = teamProducts(profile.model.rows);
  if (groups.length === 0) {
    return null;
  }
  return (
    <section className={styles["teamGroup"]} aria-labelledby="team-products">
      <h2 id="team-products" className={styles["groupLabel"]}>
        Products{" "}
        <span className={styles["mono"]}>
          {groups.reduce((sum, group) => sum + group.lines.length, 0)}
        </span>
      </h2>
      <div
        className={`${stage["products"]} ${styles["teamProducts"]}`}
        role="table"
        aria-labelledby="team-products"
      >
        {groups.map((group) => (
          <Group key={group.stage} group={group} named={groups.length > 1} />
        ))}
      </div>
    </section>
  );
}
