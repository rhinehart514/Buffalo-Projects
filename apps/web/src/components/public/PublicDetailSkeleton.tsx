import { DetailTransition } from "./PublicDetail";
import styles from "./PublicDetail.module.css";

import {
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
} from "@/components/patterns/Detail";
import { Skeleton } from "@/components/ui/Skeleton";

const FACT_ROWS = 6;

/**
 * The shape of a role or event page while it loads, on the same Detail
 * layout as PublicDetail: the bar, the title and summary, and the facts down
 * the side, so nothing moves when the page lands.
 */
export function PublicDetailSkeleton({
  kind,
  label,
}: {
  kind: "job" | "event";
  label: string;
}) {
  return (
    <DetailTransition>
      <div className={styles["page"]} data-kind={kind} aria-busy="true">
        <p className="sr-only" role="status">
          {label}
        </p>
        <DetailPage
          trail={[{ label: kind === "job" ? "Jobs" : "Events" }]}
          side={
            <DetailProperties>
              {Array.from({ length: FACT_ROWS }, (_, index) => (
                <DetailProperty
                  key={index}
                  label={kind === "job" ? "Role" : "Event"}
                >
                  <Skeleton
                    className="h-[1.45em]"
                    style={{ width: `${40 + ((index * 17) % 45)}%` }}
                  />
                </DetailProperty>
              ))}
            </DetailProperties>
          }
        >
          <DetailHead
            title={<Skeleton className="h-[1.2em] w-[min(100%,16ch)]" />}
            lede={<Skeleton className="h-[1.45em] w-[min(100%,48ch)]" />}
          />
        </DetailPage>
      </div>
    </DetailTransition>
  );
}
