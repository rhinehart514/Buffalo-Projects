import { DetailTransition } from "./PublicDetail";
import styles from "./PublicDetail.module.css";

import { DetailPage } from "@/components/patterns/Detail";
import { Skeleton } from "@/components/ui/Skeleton";

const FACT_ROWS = 6;

const BACK = {
  job: { label: "Jobs", href: "/jobs" },
  event: { label: "Events", href: "/events" },
} as const;

/**
 * The shape of a role or event page while it loads: the same trail, head,
 * facts and side as PublicDetail, so nothing moves when the page lands.
 * Heights are set in the real element's own type sizes.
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
      <DetailPage
        trail={[BACK[kind], { label }]}
        side={
          <div className={styles["aside"]} aria-hidden="true">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        }
      >
        <div aria-busy="true">
          <p className="sr-only" role="status">
            {label}
          </p>
          <div className={styles["top"]} aria-hidden="true">
            <Skeleton className="h-[1.3em] w-32" />
          </div>
          <div aria-hidden="true">
            <div className="mb-8 grid gap-2.5">
              <Skeleton className="h-6 w-[min(100%,16ch)]" />
              <Skeleton className="h-[1.5em] w-56" />
              <Skeleton className="h-[1.5em] w-[min(100%,48ch)]" />
            </div>
            <Skeleton className="h-8 w-full" />
            <dl className={styles["facts"]}>
              {Array.from({ length: FACT_ROWS }, (_, index) => (
                <div key={index} className={styles["fact"]}>
                  <dt>
                    <Skeleton className="h-[1.5em] w-20" />
                  </dt>
                  <dd>
                    <Skeleton
                      className="h-[1.5em]"
                      style={{ width: `${40 + ((index * 17) % 45)}%` }}
                    />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </DetailPage>
    </DetailTransition>
  );
}
